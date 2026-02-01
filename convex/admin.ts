import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

async function getCurrentMember(ctx: any, email?: string) {
  const userId = await getAuthUserId(ctx);
  if (userId) {
    return await ctx.db
      .query("members")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .first();
  }
  if (email) {
    return await ctx.db
      .query("members")
      .filter((q: any) => q.eq(q.field("clerkEmail"), email))
      .first();
  }
  return null;
}

async function isAdminUser(currentMember: any) {
  return (
    currentMember &&
    currentMember.role === "sudoAccountant"
  );
}

export const clearAllMessages = mutation({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can clear messages");
    }
    
    const messages = await ctx.db.query("messages").collect();
    for (const message of messages) {
      await ctx.db.delete(message._id);
    }
    return { success: true, messagesCleared: messages.length };
  },
});

export const clearAllNotifications = mutation({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can clear notifications");
    }
    const notifications = await ctx.db.query("notifications").collect();
    for (const notification of notifications) {
      await ctx.db.delete(notification._id);
    }
    return { success: true, notificationsCleared: notifications.length };
  },
});

export const clearAllReports = mutation({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can clear reports");
    }
    const contributions = await ctx.db.query("contributions").collect();
    const loans = await ctx.db.query("loans").collect();
    const loanPayments = await ctx.db.query("loanPayments").collect();
    
    for (const c of contributions) await ctx.db.delete(c._id);
    for (const l of loans) await ctx.db.delete(l._id);
    for (const p of loanPayments) await ctx.db.delete(p._id);
    
    return {
      success: true,
      contributionsCleared: contributions.length,
      loansCleared: loans.length,
      paymentsCleared: loanPayments.length,
    };
  },
});

export const getAllSettings = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db.query("settings").collect();
    const map: Record<string, any> = {};
    for (const s of settings) {
      map[s.key] = s.value;
    }
    return map;
  },
});

export const getSetting = query({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const s = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", args.key))
      .first();
    return s?.value || null;
  },
});

export const setSetting = mutation({
  args: {
    key: v.string(),
    value: v.any(),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can change settings");
    }

    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", args.key))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.value,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("settings", {
        key: args.key,
        value: args.value,
        createdAt: Date.now(),
      });
    }

    return { success: true, key: args.key, value: args.value };
  },
});

export const updateSettings = mutation({
  args: {
    userEmail: v.optional(v.string()),
    maxMembers: v.optional(v.number()),
    minContribution: v.optional(v.number()),
    maxLoanAmount: v.optional(v.number()),
    loanDuration: v.optional(v.number()),
    interestRate: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.userEmail);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can update settings");
    }

    const updates: Record<string, any> = {};
    if (args.maxMembers !== undefined) updates.maxMembers = args.maxMembers;
    if (args.minContribution !== undefined)
      updates.minContribution = args.minContribution;
    if (args.maxLoanAmount !== undefined)
      updates.maxLoanAmount = args.maxLoanAmount;
    if (args.loanDuration !== undefined) updates.loanDuration = args.loanDuration;
    if (args.interestRate !== undefined) updates.interestRate = args.interestRate;

    for (const [key, value] of Object.entries(updates)) {
      const existing = await ctx.db
        .query("settings")
        .withIndex("by_key", (q: any) => q.eq("key", key))
        .first();
      
      if (existing) {
        await ctx.db.patch(existing._id, { value, updatedAt: Date.now() });
      } else {
        await ctx.db.insert("settings", {
          key,
          value,
          createdAt: Date.now(),
        });
      }
    }

    return { success: true, updated: Object.keys(updates) };
  },
});

export const setMaxMembers = mutation({
  args: { maxMembers: v.number(), email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can set max members");
    }

    if (args.maxMembers <= 0) {
      throw new Error("Maximum members must be greater than 0");
    }

    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q: any) => q.eq("key", "maxMembers"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.maxMembers,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("settings", {
        key: "maxMembers",
        value: args.maxMembers,
        createdAt: Date.now(),
      });
    }

    return { success: true, maxMembers: args.maxMembers };
  },
});

export const resetAllData = mutation({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can reset data");
    }

    const messages = await ctx.db.query("messages").collect();
    const notifications = await ctx.db.query("notifications").collect();
    const contributions = await ctx.db.query("contributions").collect();
    const loans = await ctx.db.query("loans").collect();
    const loanPayments = await ctx.db.query("loanPayments").collect();

    for (const m of messages) await ctx.db.delete(m._id);
    for (const n of notifications) await ctx.db.delete(n._id);
    for (const c of contributions) await ctx.db.delete(c._id);
    for (const l of loans) await ctx.db.delete(l._id);
    for (const p of loanPayments) await ctx.db.delete(p._id);

    return {
      success: true,
      messagesCleared: messages.length,
      notificationsCleared: notifications.length,
      contributionsCleared: contributions.length,
      loansCleared: loans.length,
      paymentsCleared: loanPayments.length,
    };
  },
});

// Clear all members except admins
export const clearAllMembers = mutation({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can clear members");
    }

    const members = await ctx.db.query("members").collect();
    let membersCleared = 0;

    for (const member of members) {
      // Skip sudoAccountant (only admin role in schema)
      if (member.role === "sudoAccountant") continue;
      
      await ctx.db.delete(member._id);
      membersCleared++;
    }

    return {
      success: true,
      membersCleared,
    };
  },
});

// Complete system wipe - clears everything except admin accounts
export const clearEverything = mutation({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const currentMember = await getCurrentMember(ctx, args.email);
    if (!(await isAdminUser(currentMember))) {
      throw new Error("Only admin users can clear everything");
    }

    // Delete all data
    const messages = await ctx.db.query("messages").collect();
    const notifications = await ctx.db.query("notifications").collect();
    const contributions = await ctx.db.query("contributions").collect();
    const loans = await ctx.db.query("loans").collect();
    const loanPayments = await ctx.db.query("loanPayments").collect();
    const members = await ctx.db.query("members").collect();
    const sessions = await ctx.db.query("sessions").collect();

    for (const m of messages) await ctx.db.delete(m._id);
    for (const n of notifications) await ctx.db.delete(n._id);
    for (const c of contributions) await ctx.db.delete(c._id);
    for (const l of loans) await ctx.db.delete(l._id);
    for (const p of loanPayments) await ctx.db.delete(p._id);
    for (const s of sessions) await ctx.db.delete(s._id);

    // Delete non-admin members
    let membersCleared = 0;
    for (const member of members) {
      if (member.role === "sudoAccountant") continue;
      await ctx.db.delete(member._id);
      membersCleared++;
    }

    return {
      success: true,
      messagesCleared: messages.length,
      notificationsCleared: notifications.length,
      contributionsCleared: contributions.length,
      loansCleared: loans.length,
      paymentsCleared: loanPayments.length,
      membersCleared,
      sessionsCleared: sessions.length,
    };
  },
});
