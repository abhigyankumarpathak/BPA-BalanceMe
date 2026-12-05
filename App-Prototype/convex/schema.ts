import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row per account. The login email and password live in the auth components.
  users: defineTable({
    name: v.optional(v.string()),
  }),
});
