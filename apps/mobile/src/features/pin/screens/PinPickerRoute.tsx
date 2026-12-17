// M17 wired (05 M17; B27 part 2a): what `app/(app)/pin.tsx?purpose=…&direction=…&campus=<campus_id>` shows. The
// link names the purpose, the direction and the campus (05 M17 Route); the campus's short name comes from the
// active campuses (never hard-coded). The point under the fixed centre pin is checked through trip-quote's `pin`
// mode once the camera rests (features/pin/pin-check.ts), and the sheet shows the place and the drive time, the
// nearest-road line, or the refusal's words. Confirm puts the snapped point (the pin's own point when the router
// gave none, 04 §3.7) in lib/pin-result for the caller and goes back; the point stays in memory (never stored,
// never logged). A link that is not whole, or a campus that is not an active one, is `invalid_input`.
// Left for B27 part 2b: "Use my location" (the foreground location flow and its consent, 08 L-2), which is
// off here, and the privacy tip's count (here the tip is open until Got it, once per visit).
// The map opens on Beirut at street level, as the member has no area saved yet.
import { quotePin } from '@cousj/api-client';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorText, type AppError } from '../../../lib/errors';
import { putPinResult, type PinPurpose } from '../../../lib/pin-result';
import { getSupabase } from '../../../lib/supabase';
import type { LatLng } from '../../../map';
import { useActiveCampuses } from '../../campuses';
import {
  usePinCheck,
  type PinCheckRequest,
  type PinCheckState,
  type PinQuoter,
} from '../pin-check';
import { PinPickerScreen, type PinCheck } from './PinPickerScreen';

const REF = 'M17';
const INVALID: AppError = { code: 'invalid_input', params: {} };
const PURPOSES: readonly PinPurpose[] = ['departure', 'destination', 'pickup', 'dropoff'];
const DIRECTIONS = ['to_campus', 'from_campus'] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Where the map opens: Beirut (the area the app serves); the member moves it from there. */
const START: LatLng = { lat: 33.8938, lng: 35.5018 };

const quoter: PinQuoter = (request, signal) => quotePin(getSupabase(), request, signal);
const noop = (): void => undefined;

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
  const linked = purpose !== undefined && direction !== undefined && UUID.test(campusId ?? '');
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
  const check = pinCheck(failure, state, (error) => {
    const { key, params: values } = errorText(error, REF);
    return t(key, values);
  });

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
      onUseMyLocation={noop}
      onCenterChange={setPin}
      onConfirm={onConfirm}
      onBack={() => router.back()}
    />
  );
}

/** The screen's check from the hook's state; a failure of the link, the campus list or the check is in words. */
function pinCheck(
  failure: AppError | null,
  state: PinCheckState,
  words: (error: AppError) => string,
): PinCheck {
  if (failure !== null) return { status: 'error', message: words(failure) };
  if (state.status !== 'ready') return { status: 'checking' };
  return {
    status: 'ready',
    label: state.quote.label,
    driveS: state.quote.driveS,
    snapM: state.quote.snapM ?? 0,
  };
}
