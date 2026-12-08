import { Platform } from 'react-native';
import { ConvexReactClient } from 'convex/react';
import * as SecureStore from 'expo-secure-store';

// The backend's address is public, so it falls back to the bpa project's deployment
// when .env.local isn't there (for example on a teammate's computer).
const url = process.env.EXPO_PUBLIC_CONVEX_URL || 'https://frugal-hare-692.convex.cloud';

export const convex = new ConvexReactClient(url, { unsavedChangesWarning: false });

// Where the login is remembered between visits: the browser's localStorage on the web,
// and the phone's encrypted storage in the app.
export const authStorage =
  Platform.OS === 'web'
    ? undefined
    : {
        getItem: SecureStore.getItemAsync,
        setItem: SecureStore.setItemAsync,
        removeItem: SecureStore.deleteItemAsync,
      };

// Offline, the login library's token refresh fails with "Failed to fetch" and nothing catches it.
// It tries again once the connection is back, so keep that expected error out of the console.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (e) => {
    if (e.reason instanceof TypeError && /Failed to fetch|NetworkError|Load failed/.test(e.reason.message)) e.preventDefault();
  });
}
