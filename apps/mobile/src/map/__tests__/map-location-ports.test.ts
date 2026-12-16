// The platform ports (review round 1, B14b): a later open only reads the answer and never prompts. On iOS
// MapLibre has no read that never prompts, so `check` answers false and never reaches its request.
import { PermissionsAndroid, Platform } from 'react-native';
import { MAP_LOCATION_ASKED_KEY, platformLocationPorts } from '../map-location-ports';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockRequestPermissions = jest.fn(() => Promise.resolve(true));
jest.mock('@maplibre/maplibre-react-native', () => ({
  LocationManager: { requestPermissions: () => mockRequestPermissions() },
}));

describe('platformLocationPorts', () => {
  afterEach(() => jest.restoreAllMocks());

  it('on iOS, check never calls the request that prompts', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await expect(platformLocationPorts.check()).resolves.toBe(false);
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  it('on Android, check reads fine or coarse without asking', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const check = jest
      .spyOn(PermissionsAndroid, 'check')
      .mockImplementation((p) =>
        Promise.resolve(p === PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION),
      );
    const request = jest.spyOn(PermissionsAndroid, 'requestMultiple');
    await expect(platformLocationPorts.check()).resolves.toBe(true);
    expect(check).toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('on Android, request asks for both and takes either', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { ACCESS_FINE_LOCATION: FINE, ACCESS_COARSE_LOCATION: COARSE } =
      PermissionsAndroid.PERMISSIONS;
    const { GRANTED, DENIED } = PermissionsAndroid.RESULTS;
    const ask = jest
      .spyOn(PermissionsAndroid, 'requestMultiple')
      .mockResolvedValue({ [FINE]: DENIED, [COARSE]: GRANTED } as never);
    await expect(platformLocationPorts.request()).resolves.toBe(true);
    expect(ask).toHaveBeenCalledWith([FINE, COARSE]);
  });

  it('keeps whether it asked on the phone, under its own key', async () => {
    await expect(platformLocationPorts.wasAsked()).resolves.toBe(false);
    await platformLocationPorts.markAsked();
    await expect(platformLocationPorts.wasAsked()).resolves.toBe(true);
    expect(MAP_LOCATION_ASKED_KEY).toBe('map_location_asked');
  });
});
