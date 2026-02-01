import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const getMySessions = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    let member = null;

    // Try by userId first (Convex auth)
    if (userId) {
      member = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // If no member found by userId, try by clerkEmail for Clerk users
    if (!member && args.email) {
      member = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!member) return [];

    // Only get sessions if member has a userId (Convex auth)
    if (!member.userId) {
      // For Clerk-only users, return empty sessions since Convex sessions don't apply
      return [];
    }

    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_user", (q) => q.eq("userId", member.userId!))
      .order("desc")
      .collect();

    return sessions;
  },
});

export const logoutSession = mutation({
  args: { 
    sessionId: v.id("sessions"),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    let member = null;

    // Try by userId first (Convex auth)
    if (userId) {
      member = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // If no member found by userId, try by clerkEmail for Clerk users
    if (!member && args.email) {
      member = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!member) throw new Error("Member not found");

    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");

    // Check authorization - either own session or admin
    if (session.userId !== member.userId && member.role !== "sudoAccountant") {
      throw new Error("Not authorized to manage this session");
    }

    // Mark session inactive in DB
    await ctx.db.patch(args.sessionId, { isActive: false });

    return { ok: true };
  },
});
