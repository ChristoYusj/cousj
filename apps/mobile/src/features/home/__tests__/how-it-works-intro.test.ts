// M11, "How CoUSJ works" once (05 M11 S0-88; B24): M06's Continue asks for the sheet, Home shows it until
// Got it, and then never again. Kept in memory only: first run happens once per account, so the request is
// made once, and no device-storage key is added (05 §7.6).
import { act, renderHook } from '@testing-library/react-native';
import { showHowItWorksOnce, useHowItWorksIntro } from '../how-it-works-intro';

describe('How CoUSJ works, once (05 M11, S0-88)', () => {
  it('is not shown until M06 asks for it', async () => {
    const { result } = await renderHook(() => useHowItWorksIntro());
    expect(result.current.visible).toBe(false);
  });

  it('is shown once asked, and Got it closes it for good', async () => {
    const { result } = await renderHook(() => useHowItWorksIntro());
    await act(async () => {
      showHowItWorksOnce();
      await Promise.resolve();
    });
    expect(result.current.visible).toBe(true);
    await act(async () => {
      result.current.gotIt();
      await Promise.resolve();
    });
    expect(result.current.visible).toBe(false);
    const again = await renderHook(() => useHowItWorksIntro());
    expect(again.result.current.visible).toBe(false);
  });

  it('a request made before Home mounts is shown when Home mounts', async () => {
    showHowItWorksOnce();
    const { result } = await renderHook(() => useHowItWorksIntro());
    expect(result.current.visible).toBe(true);
    await act(async () => {
      result.current.gotIt();
      await Promise.resolve();
    });
  });
});
