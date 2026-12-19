// M17's privacy tip (05 M17; S0-92 P1): open in full the first 3 times the member opens the picker for a purpose,
// then the "About this point" row. The count is one small number per purpose, kept on the phone only (AsyncStorage):
// it names no place and no person, and it is never sent. While it is read, the quiet row shows; a storage that
// fails shows the tip, so the member is told rather than not.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { PinPurpose } from '../../lib/pin-result';

/** How many opens show the tip in full. */
export const PIN_TIP_OPENS = 3;

export interface TipStore {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
}

const phoneStore: TipStore = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
};

export type PinTip = 'open' | 'row';

export function usePinTip(purpose: PinPurpose, store: TipStore = phoneStore) {
  const [tip, setTip] = useState<PinTip>('row');
  useEffect(() => {
    let live = true;
    const key = `pin_tip_opens:${purpose}`;
    void (async () => {
      try {
        const seen = Math.floor(Number(await store.get(key)));
        const opens = Number.isFinite(seen) && seen > 0 ? Math.min(seen, PIN_TIP_OPENS) : 0;
        await store.set(key, String(Math.min(opens + 1, PIN_TIP_OPENS)));
        if (live) setTip(opens < PIN_TIP_OPENS ? 'open' : 'row');
      } catch {
        if (live) setTip('open');
      }
    })();
    return () => {
      live = false;
    };
  }, [purpose, store]);
  return {
    tip,
    dismiss: useCallback(() => setTip('row'), []),
    reopen: useCallback(() => setTip('open'), []),
  };
}
