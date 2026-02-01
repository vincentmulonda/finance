import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { store } from "./auth";

export const requestPasswordReset = mutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    // Find a user by email in auth users table
    const users = await ctx.db.query("users").filter((q) => q.eq(q.field("email"), args.email)).collect();
    if (users.length === 0) {
      throw new Error("No account found for that email");
    }
    const user = users[0];

    // Find member record for this user
    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    // Create a notification for sudoAccountant(s)
    await ctx.db.insert("notifications", {
      recipientId: undefined,
      recipientRole: "sudoAccountant",
      type: "passwordResetRequest",
      title: `Password reset requested for ${args.email}`,
      message: JSON.stringify({ memberId: member?._id ?? undefined, email: args.email }),
      data: JSON.stringify({ memberId: member?._id ?? undefined, userId: user._id }),
      senderId: member?._id ?? undefined,
      createdAt: Date.now(),
    });

    return { ok: true };
  },
});

export const getMyNotifications = query({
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

    // Fetch notifications for both member and role in parallel
    const [forMember, forRole] = await Promise.all([
      ctx.db.query("notifications")
        .withIndex("by_recipient", (q) => q.eq("recipientId", member._id))
        .order("desc")
        .collect(),
      ctx.db.query("notifications")
        .withIndex("by_role", (q) => q.eq("recipientRole", member.role))
        .order("desc")
        .collect(),
    ]);

    // Merge and sort by createdAt (avoid duplicates using Map with notification ID as key)
    const notificationMap = new Map();
    for (const n of [...forMember, ...forRole]) {
      notificationMap.set(n._id, n);
    }
    return Array.from(notificationMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const markNotificationRead = mutation({
  args: { 
    notificationId: v.id("notifications"),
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

    // Allow if user is authenticated (either via Convex or Clerk)
    if (!userId && !member) {
      throw new Error("Not authenticated");
    }

    await ctx.db.patch(args.notificationId, { readAt: Date.now() });
  },
});

export const clearAllNotifications = mutation({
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

    if (!member) return { deletedCount: 0 };

    // Fetch all notifications for this member
    const notifications = await ctx.db.query("notifications").collect();
    
    // Delete all notifications that belong to this member (by recipientId or recipientRole)
    let deletedCount = 0;
    for (const n of notifications) {
      if (n.recipientId === member._id || n.recipientRole === member.role) {
        await ctx.db.delete(n._id);
        deletedCount++;
      }
    }

    return { deletedCount };
  },
});

export const generateTempPassword = mutation({
  args: { 
    memberId: v.id("members"),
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

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can generate temporary passwords");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Generate a 6-digit random temporary password
    const temp = String(Math.floor(100000 + Math.random() * 900000));

    try {
      // Attempt to set password in auth store if available
      if (store && typeof (store as any).setPassword === "function") {
        await (store as any).setPassword(member.userId, temp);
      }
    } catch (e) {
      // ignore if store method not available; fallback to storing temp in member record
    }

    // Save tempPassword on member record for reference
    await ctx.db.patch(member._id, { tempPassword: temp });

    // Notify the member with the generated temp password
    await ctx.db.insert("notifications", {
      recipientId: member._id,
      recipientRole: undefined,
      type: "tempPassword",
      title: "Temporary password generated",
      message: `A temporary password was generated for your account: ${temp}`,
      data: JSON.stringify({ temp }),
      senderId: currentMember._id,
      createdAt: Date.now(),
    });

    // Mark original reset requests for this member as read (optional)
    const pending = await ctx.db.query("notifications").withIndex("by_role", (q) => q.eq("recipientRole", "sudoAccountant")).filter((q) => q.eq(q.field("type"), "passwordResetRequest")).collect();
    for (const n of pending) {
      if (n.data && n.data.includes(String(member._id))) {
        await ctx.db.patch(n._id, { readAt: Date.now() });
      }
    }

    return { temp };
  },
});

export const resetPasswordWithPassphrase = mutation({
  args: { email: v.string(), passphrase: v.string() },
  handler: async (ctx, args) => {
    // Find a user by email in auth users table
    const users = await ctx.db.query("users").filter((q) => q.eq(q.field("email"), args.email)).collect();
    if (users.length === 0) {
      throw new Error("No account found for that email");
    }
    const user = users[0];

    // Find member record for this user
    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();

    if (!member) throw new Error("Member profile not found");

    // Verify passphrase
    if (!member.passphrase || member.passphrase !== args.passphrase) {
      throw new Error("Passphrase did not match");
    }

    // Generate a 6-digit random temporary password
    const temp = String(Math.floor(100000 + Math.random() * 900000));

    try {
      if (store && typeof (store as any).setPassword === "function") {
        await (store as any).setPassword(member.userId, temp);
      }
    } catch (e) {
      // ignore if store method not available
    }

    await ctx.db.patch(member._id, { tempPassword: temp });

    // Notify the member with the generated temp password
    await ctx.db.insert("notifications", {
      recipientId: member._id,
      recipientRole: undefined,
      type: "tempPassword",
      title: "Temporary password generated",
      message: `A temporary password was generated for your account: ${temp}`,
      data: JSON.stringify({ temp }),
      senderId: undefined,
      createdAt: Date.now(),
    });

    return { temp };
  },
});
