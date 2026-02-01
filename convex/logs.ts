import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Log action types
export const LOG_TYPES = {
  LOGIN: "login",
  LOGOUT: "logout",
  CONTRIBUTION_SUBMITTED: "contribution_submitted",
  CONTRIBUTION_APPROVED: "contribution_approved",
  CONTRIBUTION_REJECTED: "contribution_rejected",
  LOAN_REQUESTED: "loan_requested",
  LOAN_APPROVED: "loan_approved",
  LOAN_REJECTED: "loan_rejected",
  LOAN_PAYMENT_SUBMITTED: "loan_payment_submitted",
  LOAN_PAYMENT_CONFIRMED: "loan_payment_confirmed",
  MEMBER_CREATED: "member_created",
  MEMBER_DEACTIVATED: "member_deactivated",
  MEMBER_ACTIVATED: "member_activated",
  MEMBER_DELETED: "member_deleted",
  VERIFICATION_TOGGLED: "verification_toggled",
  MESSAGE_SENT: "message_sent",
  MESSAGE_DELETED: "message_deleted",
  SETTINGS_CHANGED: "settings_changed",
  DATA_EXPORTED: "data_exported",
  DATA_CLEARED: "data_cleared",
  ADMIN_ACTION: "admin_action",
  SYSTEM: "system",
} as const;

// Get all system logs (admin only)
export const getAllLogs = query({
  args: {
    limit: v.optional(v.number()),
    actionType: v.optional(v.string()),
    startDate: v.optional(v.number()),
    endDate: v.optional(v.number()),
    search: v.optional(v.string()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    let currentMember = null;

    // Try by userId first (Convex auth)
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // If no member found by userId, try by clerkEmail for Clerk users
    if (!currentMember && args.email) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    // If still no member found, deny access
    if (!currentMember) {
      return null;
    }

    // Only sudoAccountant and admin roles can view logs
    if (currentMember.role !== "sudoAccountant" && currentMember.role !== "admin") {
      return null;
    }

    let logs = await ctx.db
      .query("systemLogs")
      .withIndex("by_time")
      .order("desc")
      .collect();

    // Apply filters
    if (args.actionType && args.actionType !== "all") {
      logs = logs.filter((log) => log.actionType === args.actionType);
    }

    if (args.startDate) {
      logs = logs.filter((log) => log.timestamp >= args.startDate!);
    }

    if (args.endDate) {
      logs = logs.filter((log) => log.timestamp <= args.endDate!);
    }

    if (args.search) {
      const searchLower = args.search.toLowerCase();
      logs = logs.filter(
        (log) =>
          log.description.toLowerCase().includes(searchLower) ||
          log.memberName?.toLowerCase().includes(searchLower) ||
          log.actionType.toLowerCase().includes(searchLower)
      );
    }

    // Apply limit
    if (args.limit) {
      logs = logs.slice(0, args.limit);
    }

    return logs;
  },
});

// Get log count by type
export const getLogCountsByType = query({
  args: {
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    let currentMember = null;

    // Try by userId first (Convex auth)
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // If no member found by userId, try by clerkEmail for Clerk users
    if (!currentMember && args.email) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    // If still no member found, deny access
    if (!currentMember) {
      return null;
    }

    // Only sudoAccountant and admin roles can view logs
    if (currentMember.role !== "sudoAccountant" && currentMember.role !== "admin") {
      return null;
    }

    const logs = await ctx.db.query("systemLogs").collect();

    const counts: Record<string, number> = {};
    for (const log of logs) {
      counts[log.actionType] = (counts[log.actionType] || 0) + 1;
    }

    return counts;
  },
});

// Create a new log entry
export const createLog = mutation({
  args: {
    actionType: v.string(),
    memberId: v.optional(v.id("members")),
    memberName: v.optional(v.string()),
    description: v.string(),
    metadata: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("systemLogs", {
      actionType: args.actionType,
      memberId: args.memberId,
      memberName: args.memberName,
      description: args.description,
      metadata: args.metadata,
      ipAddress: args.ipAddress,
      userAgent: args.userAgent,
      timestamp: Date.now(),
    });
  },
});

// Clear all logs (admin only)
export const clearAllLogs = mutation({
  args: {
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    let currentMember = null;

    // Try by userId first (Convex auth)
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    // If no member found by userId, try by clerkEmail for Clerk users
    if (!currentMember && args.email) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!currentMember || (currentMember.role !== "sudoAccountant" && currentMember.role !== "admin")) {
      throw new Error("Only admin can clear logs");
    }

    const logs = await ctx.db.query("systemLogs").collect();

    for (const log of logs) {
      await ctx.db.delete(log._id);
    }

    return { deletedCount: logs.length };
  },
});

