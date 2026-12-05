import { ConvexReactClient } from 'convex/react';

// The backend's address is public, so it falls back to the bpa project's deployment
// when .env.local isn't there (for example on a teammate's computer).
const url = process.env.EXPO_PUBLIC_CONVEX_URL || 'https://frugal-hare-692.convex.cloud';

export const convex = new ConvexReactClient(url, { unsavedChangesWarning: false });
