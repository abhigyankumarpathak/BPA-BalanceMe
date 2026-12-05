import { query } from "./_generated/server";

// Simple check that the app can reach the Convex backend.
export const ping = query({
  args: {},
  handler: async () => "ok",
});
