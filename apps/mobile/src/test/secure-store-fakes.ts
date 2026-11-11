// In-memory stand-ins for LargeSecureStore's three parts (05 §2, src/test): SecureStore, AsyncStorage and the
// AES-GCM cipher. The SecureStore fake records the options of every call; the cipher fake fails to open with
// any other key, as GCM's tag check does.
import type { BlobStore, Cipher, KeyStore } from '../lib/large-secure-store';

export interface Fakes {
  keys: KeyStore & { map: Map<string, string>; options: unknown[] };
  blobs: BlobStore & { map: Map<string, string> };
  cipher: Cipher;
}

export function secureStoreFakes(): Fakes {
  const keyMap = new Map<string, string>();
  const options: unknown[] = [];
  const blobMap = new Map<string, string>();
  let counter = 0;
  return {
    keys: {
      map: keyMap,
      options,
      getItemAsync: (key, o) => {
        options.push(o);
        return Promise.resolve(keyMap.get(key) ?? null);
      },
      setItemAsync: (key, value, o) => {
        options.push(o);
        keyMap.set(key, value);
        return Promise.resolve();
      },
      deleteItemAsync: (key, o) => {
        options.push(o);
        keyMap.delete(key);
        return Promise.resolve();
      },
    },
    blobs: {
      map: blobMap,
      getItem: (key) => Promise.resolve(blobMap.get(key) ?? null),
      setItem: (key, value) => {
        blobMap.set(key, value);
        return Promise.resolve();
      },
      removeItem: (key) => {
        blobMap.delete(key);
        return Promise.resolve();
      },
    },
    cipher: {
      newKey: () => Promise.resolve(`key-${++counter}`),
      seal: (key, plaintext) =>
        Promise.resolve(`${key}|${Buffer.from(plaintext).toString('base64')}`),
      open: (key, sealed) => {
        const [used = '', body = ''] = sealed.split('|');
        if (used !== key) return Promise.reject(new Error('tag mismatch'));
        return Promise.resolve(Buffer.from(body, 'base64').toString());
      },
    },
  };
}
