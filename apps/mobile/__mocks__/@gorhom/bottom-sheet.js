// Jest's stand-in for @gorhom/bottom-sheet in every test (ADR 0013): the library's own mock, which draws a
// sheet's content at once, with no animation or gesture. Jest uses a __mocks__ folder beside the app's root
// for a package by itself, so a screen test that imports the `ui` barrel never loads the real sheet.
module.exports = require('@gorhom/bottom-sheet/mock');
