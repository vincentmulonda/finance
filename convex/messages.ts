import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Online status timeout (5 minutes)
const ONLINE_TIMEOUT_MS = 5 * 60 * 1000;

export const getMessages = query({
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

    if (!member) {
      // Still return messages but without sender details for unauthenticated users
      // This allows the chat to work in some capacity
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_time")
        .order("desc")
        .take(50);
      return messages.reverse().map(m => ({
        ...m,
        senderName: "Unknown",
        senderUsername: "Unknown",
      }));
    }

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_time")
      .order("desc")
      .take(50);

    // Batch fetch all sender IDs
    const senderIds = [...new Set(messages.map(m => m.senderId))];
    const senderMap = new Map();
    for (const senderId of senderIds) {
      const sender = await ctx.db.get(senderId);
      if (sender) {
        senderMap.set(senderId, sender);
      }
    }

    const messagesWithSenders = messages.map(message => {
      const sender = senderMap.get(message.senderId);
      return {
        ...message,
        senderName: sender?.fullName || "Unknown",
        senderUsername: sender?.username || "Unknown",
      };
    });

    return messagesWithSenders.reverse();
  },
});

export const sendMessage = mutation({
  args: {
    email: v.optional(v.string()), // Clerk email for Clerk auth
    content: v.string(),
    image: v.optional(v.id("_storage")),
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

    if (!member) throw new Error("Member not found. Please complete your profile first.");

    return await ctx.db.insert("messages", {
      senderId: member._id,
      content: args.content,
      image: args.image,
      sentAt: Date.now(),
    });
  },
});

export const sendMessageToUser = mutation({
  args: {
    recipientId: v.id("members"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const sender = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!sender) throw new Error("Sender not found");
    if (sender.role !== "sudoAccountant") throw new Error("Only sudoAccountant can send direct messages");

    return await ctx.db.insert("messages", {
      senderId: sender._id,
      recipientId: args.recipientId,
      content: args.content,
      sentAt: Date.now(),
    });
  },
});

export const getMessagesBetweenUsers = query({
  args: { userId: v.id("members") },
  handler: async (ctx, args) => {
    const currentUserId = await getAuthUserId(ctx);
    if (!currentUserId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", currentUserId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view direct messages");
    }

    const messages = await ctx.db
      .query("messages")
      .filter((q) =>
        q.or(
          q.and(q.eq(q.field("senderId"), currentMember._id), q.eq(q.field("recipientId"), args.userId)),
          q.and(q.eq(q.field("senderId"), args.userId), q.eq(q.field("recipientId"), currentMember._id))
        )
      )
      .order("asc")
      .collect();

    return messages;
  },
});

export const editMessage = mutation({
  args: {
    messageId: v.id("messages"),
    content: v.string(),
    email: v.optional(v.string()), // Clerk email for Clerk auth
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

    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found");

    // Only allow editing own messages
    if (message.senderId !== member._id) {
      throw new Error("Can only edit your own messages");
    }

    await ctx.db.patch(args.messageId, {
      content: args.content,
      isEdited: true,
    });
  },
});

export const deleteMessage = mutation({
  args: { 
    messageId: v.id("messages"),
    email: v.optional(v.string()), // Clerk email for Clerk auth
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

    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found");

    // Only allow deleting own messages or if sudoAccountant
    if (message.senderId !== member._id && member.role !== "sudoAccountant") {
      throw new Error("Can only delete your own messages");
    }

    await ctx.db.delete(args.messageId);
  },
});

// Update user's last seen timestamp (called periodically to show online status)
export const updateLastSeen = mutation({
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

    if (!member) return;

    // Update last seen timestamp
    await ctx.db.patch(member._id, {
      lastSeen: Date.now(),
    });
  },
});

// Get online members (those with lastSeen within the timeout period)
export const getOnlineMembers = query({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const cutoff = now - ONLINE_TIMEOUT_MS;

    const allMembers = await ctx.db
      .query("members")
      .filter((q) => 
        q.and(
          q.eq(q.field("isActive"), true),
          q.gt(q.field("lastSeen"), cutoff)
        )
      )
      .collect();

    return allMembers.map(m => ({
      id: m._id,
      fullName: m.fullName,
      lastSeen: m.lastSeen,
    }));
  },
});

// Get all active members with their online status
export const getMembersWithOnlineStatus = query({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const cutoff = now - ONLINE_TIMEOUT_MS;

    const allMembers = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("isActive"), true))
      .collect();

    return allMembers.map(m => ({
      id: m._id,
      fullName: m.fullName,
      isOnline: (m.lastSeen ?? 0) > cutoff,
      lastSeen: m.lastSeen,
      isVerified: m.isVerified ?? false,
    }));
  },
});

// Add reaction to a message
export const addReaction = mutation({
  args: {
    messageId: v.id("messages"),
    emoji: v.string(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const member = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    if (!member) {
      throw new Error("Member not found");
    }

    // Check if reaction already exists
    const existingReaction = await ctx.db
      .query("messageReactions")
      .withIndex("by_message_member", (q) =>
        q.eq("messageId", args.messageId).eq("memberId", member._id)
      )
      .first();

    if (existingReaction) {
      // Update existing reaction
      await ctx.db.patch(existingReaction._id, {
        emoji: args.emoji,
        createdAt: Date.now(),
      });
    } else {
      // Create new reaction
      await ctx.db.insert("messageReactions", {
        messageId: args.messageId,
        memberId: member._id,
        emoji: args.emoji,
        createdAt: Date.now(),
      });
    }
  },
});

// Remove reaction from a message
export const removeReaction = mutation({
  args: {
    messageId: v.id("messages"),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const member = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    if (!member) {
      throw new Error("Member not found");
    }

    const reaction = await ctx.db
      .query("messageReactions")
      .withIndex("by_message_member", (q) =>
        q.eq("messageId", args.messageId).eq("memberId", member._id)
      )
      .first();

    if (reaction) {
      await ctx.db.delete(reaction._id);
    }
  },
});

// Get reactions for messages
export const getMessageReactions = query({
  args: {
    messageIds: v.array(v.id("messages")),
  },
  handler: async (ctx, args) => {
    const reactions = await Promise.all(
      args.messageIds.map(async (messageId) => {
        const messageReactions = await ctx.db
          .query("messageReactions")
          .withIndex("by_message", (q) => q.eq("messageId", messageId))
          .collect();

        // Convert to array format instead of object with emoji keys
        const reactionList: { emoji: string; count: number; members: string[] }[] = [];
        const reactionMap: Record<string, { count: number; members: string[] }> = {};

        for (const reaction of messageReactions) {
          const member = await ctx.db.get(reaction.memberId);
          const memberName = member?.fullName || "Unknown";

          if (reactionMap[reaction.emoji]) {
            reactionMap[reaction.emoji].count++;
            reactionMap[reaction.emoji].members.push(memberName);
          } else {
            reactionMap[reaction.emoji] = {
              count: 1,
              members: [memberName],
            };
          }
        }

        // Convert map to array
        for (const [emoji, data] of Object.entries(reactionMap)) {
          reactionList.push({ emoji, count: data.count, members: data.members });
        }

        return {
          messageId,
          reactions: reactionList,
        };
      })
    );

    return reactions;
  },
});
