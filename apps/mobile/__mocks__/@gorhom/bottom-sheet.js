// Jest's stand-in for @gorhom/bottom-sheet in every test (ADR 0013): the library's own mock, which draws a
// sheet's content at once, with no animation or gesture. Jest uses a __mocks__ folder beside the app's root
// for a package by itself, so a screen test that imports the `ui` barrel never loads the real sheet. Its
// modal's dismiss also reports the close, as the real one does once its closing animation ends. It is an ES
// module, as the real package is, so a default import is the sheet itself (AppBottomSheet, B27).
const library = require('@gorhom/bottom-sheet/mock');

class BottomSheetModal extends library.BottomSheetModal {
  dismiss() {
    super.dismiss();
    this.props.onDismiss?.();
  }
}

module.exports = { __esModule: true, ...library, BottomSheetModal };
