// M17 wired (05 M17; B27 part 2a): `app/(app)/pin.tsx?purpose&direction&campus`. The point under the fixed centre pin
// is checked (pin-check.ts); Confirm puts the snapped point (the pin's own when the router gave none, 04 §3.7) in
// lib/pin-result and goes back, and the point stays in memory. A link that is not whole, or a campus that is not
// an active one, is `invalid_input`.
// Part 2b-1: "Use my location" (05 §10.1, 08 L-2): the map asks for the position once, after its explainer; the
// button reads one foreground fix and the map centres on it. The route only hears how it went: the notice, and the
// `location_pin` consent on the first grant. The position is never stored, logged or sent: only the point the member
// then confirms is checked, as for any tap.
// Part 2b-2: the tip opens in full the first 3 times (pin-tip.ts); a failed check (network, limit) offers Try again;
// `returnTo`, when it is one of the app's own paths, is where Confirm goes (return-to.ts). The map opens on the
// confirmed point a caller held (pin-start.ts), else on Beirut: the campuses read keeps no location, and the newest
// recent pin comes with M17's lists (W2c-2).
import { quotePin, recordConsent } from '@cousj/api-client';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';
import { errorText, type AppError } from '../../../lib/errors';
import { putPinResult, type PinPurpose } from '../../../lib/pin-result';
import { getSupabase } from '../../../lib/supabase';
import type { LatLng, LocateOutcome } from '../../../map';
import { useActiveCampuses } from '../../campuses';
import { isRetryable, usePinCheck, type PinCheckRequest, type PinQuoter } from '../pin-check';
import { takePinStart } from '../pin-start';
import { usePinTip } from '../pin-tip';
import { safeReturnTo } from '../return-to';
import { PinPickerScreen, type PinCheck } from './PinPickerScreen';

const REF = 'M17';
const INVALID: AppError = { code: 'invalid_input', params: {} };
const PURPOSES: readonly PinPurpose[] = ['departure', 'destination', 'pickup', 'dropoff'];
const DIRECTIONS = ['to_campus', 'from_campus'] as const;
/** Where the map opens: Beirut (the area the app serves); the member moves it from there. */
const START: LatLng = { lat: 33.8938, lng: 35.5018 };
/** The consent text for the pin location: a constant of the database (`private.consent_version`). */
const LOCATION_PIN_TEXT = 'location_pin@v1';

const quoter: PinQuoter = (request, signal) => quotePin(getSupabase(), request, signal);

function one(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function PinPickerRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{
    purpose?: string | string[];
    direction?: string | string[];
    campus?: string | string[];
    returnTo?: string | string[];
  }>();
  const { query: campuses, retry: retryCampuses } = useActiveCampuses();
  const purpose = PURPOSES.find((p) => p === one(params.purpose));
  // The held point is taken once, when the picker first draws.
  const [start] = useState<LatLng>(
    () => (purpose === undefined ? null : takePinStart(purpose)) ?? START,
  );
  const [pin, setPin] = useState<LatLng>(start);
  const { tip, dismiss, reopen } = usePinTip(purpose ?? 'departure');
  const [attempt, setAttempt] = useState(0);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<'approximate' | 'off' | 'servicesOff' | null>(null);

  const direction = DIRECTIONS.find((d) => d === one(params.direction));
  const campusId = one(params.campus);
  const linked = purpose !== undefined && direction !== undefined && campusId !== undefined;
  const campus =
    campuses.status === 'ready' ? campuses.campuses.find(({ id }) => id === campusId) : undefined;

  const request = useMemo<PinCheckRequest | null>(
    () =>
      purpose === undefined || direction === undefined || campus === undefined
        ? null
        : { campusId: campus.id, direction, purpose, point: pin },
    [campus, direction, purpose, pin],
  );
  const state = usePinCheck(quoter, request, attempt);

  const failure: AppError | null = !linked
    ? INVALID
    : campuses.status === 'error'
      ? campuses.error
      : campuses.status === 'ready' && campus === undefined
        ? INVALID
        : state.status === 'error'
          ? state.error
          : null;
  const { key, params: values } = errorText(failure ?? INVALID, REF);
  const retryable = failure !== null && isRetryable(failure);
  const check: PinCheck =
    failure !== null
      ? { status: 'error', message: t(key, values), retryable }
      : state.status !== 'ready'
        ? { status: 'checking' }
        : {
            status: 'ready',
            label: state.quote.label,
            driveS: state.quote.driveS,
            snapM: state.quote.snapM ?? 0,
          };

  const onConfirm = () => {
    if (purpose === undefined || failure !== null || state.status !== 'ready') return;
    const at = state.quote.snapped ?? state.point;
    putPinResult(purpose, {
      lat: at.lat,
      lng: at.lng,
      label: state.quote.label,
      driveToCampusS: state.quote.driveS,
    });
    const to = safeReturnTo(one(params.returnTo));
    if (to === null) router.back();
    else router.dismissTo(to);
  };

  // The consent (05 §10.1: granted, then record_consent) is recorded once the member has a grant and has not
  // yet been recorded on this screen: at the grant, and at any later use when that call failed (offline, rate
  // limit) or when the permission was given in the OS settings. The server ignores a repeated grant.
  const recording = useRef<'no' | 'busy' | 'done'>('no');
  const recordConsentOnce = () => {
    if (recording.current !== 'no') return;
    recording.current = 'busy';
    recordConsent(getSupabase(), 'location_pin', LOCATION_PIN_TEXT, new AbortController().signal)
      .then((result) => {
        recording.current = result.error === null ? 'done' : 'no';
      })
      .catch(() => {
        recording.current = 'no';
      });
  };
  const onLocated = (outcome: LocateOutcome) => {
    setLocating(false);
    if (outcome.kind === 'declined') return;
    if (outcome.kind === 'found') recordConsentOnce();
    setNotice(
      outcome.kind === 'found' ? (outcome.approximate ? 'approximate' : null) : outcome.kind,
    );
  };

  return (
    <PinPickerScreen
      purpose={purpose ?? 'departure'}
      direction={direction ?? 'to_campus'}
      campusName={campus?.short_name ?? ''}
      center={start}
      check={check}
      tip={tip}
      onDismissTip={dismiss}
      onOpenTip={reopen}
      askLocation
      onLocationGranted={recordConsentOnce}
      locating={locating}
      locationNotice={notice}
      onUseMyLocation={() => {
        setLocating(true);
        setNotice(null);
      }}
      onLocated={onLocated}
      onRetry={campuses.status === 'error' ? retryCampuses : () => setAttempt((n) => n + 1)}
      onOpenSettings={() => void Linking.openSettings()}
      onCloseNotice={() => setNotice(null)}
      onCenterChange={setPin}
      onConfirm={onConfirm}
      onBack={() => router.back()}
    />
  );
}
