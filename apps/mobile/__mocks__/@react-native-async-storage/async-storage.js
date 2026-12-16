// Jest's stand-in for @react-native-async-storage/async-storage in every test: the library's own in-memory mock
// (its documented Jest set-up). Jest uses a __mocks__ folder beside the app's root for a package by itself, as
// for @gorhom/bottom-sheet, so a test that imports a feature's barrel, which reaches the app client
// (lib/supabase) and its storage, loads without the native module. Tests that read the storage still mock it
// themselves (lib/large-secure-store.test.ts, lib/supabase.test.ts).
module.exports = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
