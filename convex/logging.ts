// Logging utility for the partnership system
// This module provides helper functions to create logs throughout the application

import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Log action types (mirrored from logs.ts for convenience)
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

// Helper to get current member info
async function getCurrentMemberInfo(ctx: any, email?: string) {
  const userId = await getAuthUserId(ctx);
  let member = null;

  if (userId) {
    member = await ctx.db
      .query("members")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .first();
  }

  if (!member && email) {
    member = await ctx.db
      .query("members")
      .filter((q: any) => q.eq(q.field("clerkEmail"), email))
      .first();
  }

  return member;
}

// Helper function to create a log entry
export async function createSystemLog(
  ctx: any,
  args: {
    actionType: string;
    email?: string;
    description: string;
    metadata?: Record<string, any>;
  }
) {
  const member = await getCurrentMemberInfo(ctx, args.email);
  
  await ctx.db.insert("systemLogs", {
    actionType: args.actionType,
    memberId: member?._id,
    memberName: member?.fullName,
    description: args.description,
    metadata: args.metadata ? JSON.stringify(args.metadata) : undefined,
    timestamp: Date.now(),
  });
}

// Convenience functions for common log actions

// Log when a contribution is submitted
export const logContributionSubmitted = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    amount: v.number(),
    month: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.CONTRIBUTION_SUBMITTED,
      email: args.email,
      description: `${args.memberName} submitted contribution of MWK ${args.amount.toLocaleString()} for ${args.month}`,
      metadata: { amount: args.amount, month: args.month },
    });
  },
});

// Log when a contribution is approved
export const logContributionApproved = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    adminName: v.string(),
    amount: v.number(),
    month: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.CONTRIBUTION_APPROVED,
      email: args.email,
      description: `${args.adminName} approved ${args.memberName}'s contribution of MWK ${args.amount.toLocaleString()} for ${args.month}`,
      metadata: { amount: args.amount, month: args.month, memberName: args.memberName },
    });
  },
});

// Log when a contribution is rejected
export const logContributionRejected = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    adminName: v.string(),
    amount: v.number(),
    month: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.CONTRIBUTION_REJECTED,
      email: args.email,
      description: `${args.adminName} rejected ${args.memberName}'s contribution of MWK ${args.amount.toLocaleString()} for ${args.month}`,
      metadata: { amount: args.amount, month: args.month, memberName: args.memberName },
    });
  },
});

// Log when a loan is requested
export const logLoanRequested = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOAN_REQUESTED,
      email: args.email,
      description: `${args.memberName} requested loan of MWK ${args.amount.toLocaleString()}`,
      metadata: { amount: args.amount },
    });
  },
});

// Log when a loan is approved
export const logLoanApproved = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    adminName: v.string(),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOAN_APPROVED,
      email: args.email,
      description: `${args.adminName} approved ${args.memberName}'s loan of MWK ${args.amount.toLocaleString()}`,
      metadata: { amount: args.amount, memberName: args.memberName },
    });
  },
});

// Log when a loan is rejected
export const logLoanRejected = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    adminName: v.string(),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOAN_REJECTED,
      email: args.email,
      description: `${args.adminName} rejected ${args.memberName}'s loan of MWK ${args.amount.toLocaleString()}`,
      metadata: { amount: args.amount, memberName: args.memberName },
    });
  },
});

// Log when a loan payment is submitted
export const logLoanPaymentSubmitted = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    amount: v.number(),
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOAN_PAYMENT_SUBMITTED,
      email: args.email,
      description: `${args.memberName} submitted loan payment of MWK ${args.amount.toLocaleString()}`,
      metadata: { amount: args.amount, loanId: args.loanId },
    });
  },
});

// Log when a loan payment is confirmed
export const logLoanPaymentConfirmed = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
    adminName: v.string(),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOAN_PAYMENT_CONFIRMED,
      email: args.email,
      description: `${args.adminName} confirmed ${args.memberName}'s loan payment of MWK ${args.amount.toLocaleString()}`,
      metadata: { amount: args.amount, memberName: args.memberName },
    });
  },
});

// Log when settings are changed
export const logSettingsChanged = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    settingName: v.string(),
    oldValue: v.optional(v.string()),
    newValue: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.SETTINGS_CHANGED,
      email: args.email,
      description: `${args.adminName} changed ${args.settingName} from "${args.oldValue}" to "${args.newValue}"`,
      metadata: { settingName: args.settingName, oldValue: args.oldValue, newValue: args.newValue },
    });
  },
});

// Log admin actions
export const logAdminAction = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    action: v.string(),
    details: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.ADMIN_ACTION,
      email: args.email,
      description: `${args.adminName}: ${args.action}${args.details ? ` - ${args.details}` : ""}`,
      metadata: { action: args.action, details: args.details },
    });
  },
});

// Log when data is exported
export const logDataExported = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    dataType: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.DATA_EXPORTED,
      email: args.email,
      description: `${args.adminName} exported ${args.dataType} data`,
      metadata: { dataType: args.dataType },
    });
  },
});

// Log when data is cleared
export const logDataCleared = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    dataType: v.string(),
    count: v.number(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.DATA_CLEARED,
      email: args.email,
      description: `${args.adminName} cleared ${args.count} ${args.dataType} records`,
      metadata: { dataType: args.dataType, count: args.count },
    });
  },
});

// Log member created
export const logMemberCreated = mutation({
  args: {
    memberName: v.string(),
    role: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.MEMBER_CREATED,
      description: `New member registered: ${args.memberName} with role "${args.role}"`,
      metadata: { memberName: args.memberName, role: args.role },
    });
  },
});

// Log member deactivated
export const logMemberDeactivated = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    memberName: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.MEMBER_DEACTIVATED,
      email: args.email,
      description: `${args.adminName} deactivated ${args.memberName}${args.reason ? ` - Reason: ${args.reason}` : ""}`,
      metadata: { memberName: args.memberName, reason: args.reason },
    });
  },
});

// Log member activated
export const logMemberActivated = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    memberName: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.MEMBER_ACTIVATED,
      email: args.email,
      description: `${args.adminName} activated ${args.memberName}`,
      metadata: { memberName: args.memberName },
    });
  },
});

// Log member deleted
export const logMemberDeleted = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    memberName: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.MEMBER_DELETED,
      email: args.email,
      description: `${args.adminName} deleted member ${args.memberName}`,
      metadata: { memberName: args.memberName },
    });
  },
});

// Log verification toggled
export const logVerificationToggled = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
    memberName: v.string(),
    verified: v.boolean(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.VERIFICATION_TOGGLED,
      email: args.email,
      description: `${args.adminName} ${args.verified ? "verified" : "unverified"} ${args.memberName}`,
      metadata: { memberName: args.memberName, verified: args.verified },
    });
  },
});

// Log message sent
export const logMessageSent = mutation({
  args: {
    email: v.optional(v.string()),
    memberName: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.MESSAGE_SENT,
      email: args.email,
      description: `${args.memberName} sent a message`,
      metadata: { memberName: args.memberName },
    });
  },
});

// Log message deleted
export const logMessageDeleted = mutation({
  args: {
    email: v.optional(v.string()),
    adminName: v.string(),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.MESSAGE_DELETED,
      email: args.email,
      description: `${args.adminName} deleted a message`,
      metadata: {},
    });
  },
});

// Log user login
export const logLogin = mutation({
  args: {
    email: v.string(),
    userName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOGIN,
      email: args.email,
      description: `${args.userName || args.email} logged in`,
      metadata: { email: args.email, userName: args.userName },
    });
  },
});

// Log user logout
export const logLogout = mutation({
  args: {
    email: v.string(),
    userName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: LOG_TYPES.LOGOUT,
      email: args.email,
      description: `${args.userName || args.email} logged out`,
      metadata: { email: args.email, userName: args.userName },
    });
  },
});

// Log system event (generic catch-all)
export const logSystemEvent = mutation({
  args: {
    action: v.string(),
    description: v.string(),
    email: v.optional(v.string()),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    await createSystemLog(ctx, {
      actionType: args.action,
      email: args.email,
      description: args.description,
      metadata: args.metadata,
    });
  },
});
