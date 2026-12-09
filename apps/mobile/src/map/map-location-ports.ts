// The platform side of map-location.ts. Android asks for fine and coarse location together and takes either
// one (a member may allow the approximate position only); iOS asks "while using the app" through MapLibre,
// whose request shows no prompt once the member has answered. Whether the app asked is kept on the phone
// (AsyncStorage), never sent.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocationManager } from '@maplibre/maplibre-react-native';
import { PermissionsAndroid, Platform } from 'react-native';
import type { MapLocationPorts } from './map-location';

export const MAP_LOCATION_ASKED_KEY = 'map_location_asked';

const { ACCESS_FINE_LOCATION: FINE, ACCESS_COARSE_LOCATION: COARSE } =
  PermissionsAndroid.PERMISSIONS;
const { GRANTED } = PermissionsAndroid.RESULTS;

export const platformLocationPorts: MapLocationPorts = {
  wasAsked: async () => (await AsyncStorage.getItem(MAP_LOCATION_ASKED_KEY)) === '1',
  markAsked: () => AsyncStorage.setItem(MAP_LOCATION_ASKED_KEY, '1'),
  request: async () => {
    if (Platform.OS === 'android') {
      const answer = await PermissionsAndroid.requestMultiple([FINE, COARSE]);
      return answer[FINE] === GRANTED || answer[COARSE] === GRANTED;
    }
    return LocationManager.requestPermissions();
  },
  check: async () => {
    if (Platform.OS === 'android') {
      return (await PermissionsAndroid.check(FINE)) || (await PermissionsAndroid.check(COARSE));
    }
    return LocationManager.requestPermissions();
  },
};
