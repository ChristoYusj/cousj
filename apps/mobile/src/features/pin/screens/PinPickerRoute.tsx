// M17 wired (05 M17; B27 part 2a): `app/(app)/pin.tsx?purpose&direction&campus`. The point under the fixed centre pin
// is checked (pin-check.ts); Confirm puts the snapped point (the pin's own when the router gave none, 04 §3.7) in
// lib/pin-result and goes back, and the point stays in memory. A link that is not whole, or a campus that is not
// an active one, is `invalid_input`. Left for part 2b: "Use my location" (08 L-2; off here) and the tip's count.
// The map opens on Beirut: the campuses read keeps no location.
import { quotePin } from '@cousj/api-client';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorText, type AppError } from '../../../lib/errors';
import { putPinResult, type PinPurpose } from '../../../lib/pin-result';
import { getSupabase } from '../../../lib/supabase';
import type { LatLng } from '../../../map';
import { useActiveCampuses } from '../../campuses';
import { usePinCheck, type PinCheckRequest, type PinQuoter } from '../pin-check';
import { PinPickerScreen, type PinCheck } from './PinPickerScreen';

const REF = 'M17';
const INVALID: AppError = { code: 'invalid_input', params: {} };
const PURPOSES: readonly PinPurpose[] = ['departure', 'destination', 'pickup', 'dropoff'];
const DIRECTIONS = ['to_campus', 'from_campus'] as const;
/** Where the map opens: Beirut (the area the app serves); the member moves it from there. */
const START: LatLng = { lat: 33.8938, lng: 35.5018 };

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
  }>();
  const { query: campuses } = useActiveCampuses();
  const [pin, setPin] = useState<LatLng>(START);
  const [tip, setTip] = useState<'open' | 'row'>('open');

  const purpose = PURPOSES.find((p) => p === one(params.purpose));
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
  const state = usePinCheck(quoter, request);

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
  const check: PinCheck =
    failure !== null
      ? { status: 'error', message: t(key, values) }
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
    router.back();
  };

  return (
    <PinPickerScreen
      purpose={purpose ?? 'departure'}
      direction={direction ?? 'to_campus'}
      campusName={campus?.short_name ?? ''}
      center={START}
      check={check}
      tip={tip}
      onDismissTip={() => setTip('row')}
      onOpenTip={() => setTip('open')}
      locating
      onUseMyLocation={() => undefined}
      onCenterChange={setPin}
      onConfirm={onConfirm}
      onBack={() => router.back()}
    />
  );
}
