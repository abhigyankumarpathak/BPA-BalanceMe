import { getAuthUserId } from "@convex-dev/auth/server";
import { QueryCtx } from "./_generated/server";
import { isDateKey } from "./options";

// The signed-in user's id, or an error for anyone signed out
export async function requireUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

export function checkDate(date: string) {
  if (!isDateKey(date)) throw new Error("Dates must look like YYYY-MM-DD");
}
