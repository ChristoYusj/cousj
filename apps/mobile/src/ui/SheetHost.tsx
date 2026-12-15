// SheetHost (ADR 0013): what the bottom sheets need above every screen, placed once in the root layout:
// Gesture Handler's root view (the sheet's drag) and the library's modal provider, where a ConfirmSheet is
// drawn above the screen that opened it. Screens never import the library itself (07 §11.4).
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export function SheetHost({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
