// B38a client part 1b (04 §5.3): what the driver's app checks before `start_live_session`. Foreground use only
// (08 L-2): no background permission is asked, here or anywhere.
import * as Location from 'expo-location';
import { PermissionsAndroid, Platform } from 'react-native';

export type LiveReadiness = 'ready' | 'services_off' | 'permission_denied' | 'precise_required';

/**
 * 04 §5.3's checks before `start_live_session`: services on, the foreground permission granted and precise; on
 * Android 13+ POST_NOTIFICATIONS is asked too (a refusal only hides the notice). The explainer sheet is the caller's.
 */
export async function checkLiveReadiness(): Promise<LiveReadiness> {
  if (!(await Location.hasServicesEnabledAsync())) return 'services_off';
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return 'permission_denied';
  if (permission.android?.accuracy === 'coarse' || permission.ios?.accuracy === 'reduced') {
    return 'precise_required';
  }
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(
      () => undefined,
    );
  }
  return 'ready';
}
