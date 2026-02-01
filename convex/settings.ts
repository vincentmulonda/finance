import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const getReportsVisibility = query({
  args: {},
  handler: async (ctx) => {
    // Try to get user by Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    // Find the member - try by userId first, then by role fallback
    let currentMember = null;
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // For Clerk users without userId mapping, check if they're admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only sudoAccountant can view/modify settings
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      // Return a default value for non-admin users
      return { enabled: false };
    }

    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "reportsEnabled"))
      .first();

    return { enabled: !!(doc && doc.value) };
  },
});

export const setReportsVisibility = mutation({
  args: { enabled: v.boolean() },
  handler: async (ctx, args) => {
    // Try to get user by Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    // Find the member - try by userId first, then by role fallback
    let currentMember = null;
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // For Clerk users without userId mapping, check if they're admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only sudoAccountant can change settings
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can change settings");
    }

    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "reportsEnabled"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { value: args.enabled });
    } else {
      await ctx.db.insert("settings", { key: "reportsEnabled", value: args.enabled });
    }
  },
});

export const getMemberLimit = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "memberLimit"))
      .first();

    return { limit: (doc && typeof doc.value === "number" ? doc.value : 0) };
  },
});

export const setMemberLimit = mutation({
  args: { limit: v.number() },
  handler: async (ctx, args) => {
    // Try to get user by Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    // Find the member - try by userId first, then by role fallback
    let currentMember = null;
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // For Clerk users without userId mapping, check if they're admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only sudoAccountant can change settings
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can change settings");
    }

    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "memberLimit"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { value: args.limit, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", { 
        key: "memberLimit", 
        value: args.limit, 
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }
  },
});
