/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as cheers from "../cheers.js";
import type * as focus from "../focus.js";
import type * as friends from "../friends.js";
import type * as goals from "../goals.js";
import type * as lib from "../lib.js";
import type * as moods from "../moods.js";
import type * as nudges from "../nudges.js";
import type * as options from "../options.js";
import type * as progress from "../progress.js";
import type * as recap from "../recap.js";
import type * as reflections from "../reflections.js";
import type * as resets from "../resets.js";
import type * as rooms from "../rooms.js";
import type * as screenLogs from "../screenLogs.js";
import type * as settings from "../settings.js";
import type * as swaps from "../swaps.js";
import type * as users from "../users.js";
import type * as wins from "../wins.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  cheers: typeof cheers;
  focus: typeof focus;
  friends: typeof friends;
  goals: typeof goals;
  lib: typeof lib;
  moods: typeof moods;
  nudges: typeof nudges;
  options: typeof options;
  progress: typeof progress;
  recap: typeof recap;
  reflections: typeof reflections;
  resets: typeof resets;
  rooms: typeof rooms;
  screenLogs: typeof screenLogs;
  settings: typeof settings;
  swaps: typeof swaps;
  users: typeof users;
  wins: typeof wins;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};
