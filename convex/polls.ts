import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Get all active polls
export const getActivePolls = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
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

    const polls = await ctx.db
      .query("polls")
      .withIndex("by_time")
      .order("desc")
      .collect();

    // Get votes for this member
    const memberVotes = await ctx.db
      .query("pollVotes")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const votedPollIds = new Set(memberVotes.map(v => v.pollId));

    // Enrich polls with vote counts and member's vote
    const enrichedPolls = await Promise.all(
      polls.map(async (poll) => {
        const votes = await ctx.db
          .query("pollVotes")
          .withIndex("by_poll", (q) => q.eq("pollId", poll._id))
          .collect();

        const voteMap: { [key: string]: number } = {};
        poll.options.forEach(option => {
          voteMap[option] = votes.filter(v => v.selectedOption === option).length;
        });

        const creator = await ctx.db.get(poll.createdBy);

        return {
          ...poll,
          creatorName: creator?.fullName || "Unknown",
          voteCount: votes.length,
          voteMap,
          hasVoted: votedPollIds.has(poll._id),
          memberVote: memberVotes.find(v => v.pollId === poll._id)?.selectedOption || null,
        };
      })
    );

    return enrichedPolls;
  },
});

// Create a new poll (admin only)
export const createPoll = mutation({
  args: {
    question: v.string(),
    options: v.array(v.string()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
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
    
    // Only admin can create polls
    if (member.role !== "admin" && member.role !== "sudoAccountant") {
      throw new Error("Only admins can create polls");
    }

    // Validate poll data
    if (!args.question.trim()) throw new Error("Poll question is required");
    if (args.options.length < 2) throw new Error("Poll must have at least 2 options");
    
    const uniqueOptions = [...new Set(args.options.map(o => o.trim()))];
    if (uniqueOptions.length < 2) throw new Error("Poll options must be unique");

    const pollId = await ctx.db.insert("polls", {
      createdBy: member._id,
      question: args.question.trim(),
      options: uniqueOptions,
      createdAt: Date.now(),
      isClosed: false,
    });

    return pollId;
  },
});

// Vote on a poll
export const votePoll = mutation({
  args: {
    pollId: v.id("polls"),
    option: v.string(),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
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

    const poll = await ctx.db.get(args.pollId);
    if (!poll) throw new Error("Poll not found");
    
    if (poll.isClosed) throw new Error("This poll is closed");
    
    if (!poll.options.includes(args.option)) {
      throw new Error("Invalid option");
    }

    // Check if member has already voted
    const existingVote = await ctx.db
      .query("pollVotes")
      .withIndex("by_poll_member", (q) =>
        q.eq("pollId", args.pollId).eq("memberId", member._id)
      )
      .first();

    if (existingVote) {
      // Update existing vote
      await ctx.db.patch(existingVote._id, {
        selectedOption: args.option,
        votedAt: Date.now(),
      });
      return existingVote._id;
    } else {
      // Create new vote
      return await ctx.db.insert("pollVotes", {
        pollId: args.pollId,
        memberId: member._id,
        selectedOption: args.option,
        votedAt: Date.now(),
      });
    }
  },
});

// Close a poll (admin only)
export const closePoll = mutation({
  args: {
    pollId: v.id("polls"),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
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

    const poll = await ctx.db.get(args.pollId);
    if (!poll) throw new Error("Poll not found");
    
    // Only creator or admin can close poll
    if (member._id !== poll.createdBy && member.role !== "admin" && member.role !== "sudoAccountant") {
      throw new Error("Only poll creator or admin can close this poll");
    }

    await ctx.db.patch(args.pollId, {
      isClosed: true,
      closedAt: Date.now(),
    });

    return args.pollId;
  },
});

// Delete a poll (admin only)
export const deletePoll = mutation({
  args: {
    pollId: v.id("polls"),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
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

    const poll = await ctx.db.get(args.pollId);
    if (!poll) throw new Error("Poll not found");
    
    // Only creator or admin can delete poll
    if (member._id !== poll.createdBy && member.role !== "admin" && member.role !== "sudoAccountant") {
      throw new Error("Only poll creator or admin can delete this poll");
    }

    // Delete all votes first
    const votes = await ctx.db
      .query("pollVotes")
      .withIndex("by_poll", (q) => q.eq("pollId", args.pollId))
      .collect();

    for (const vote of votes) {
      await ctx.db.delete(vote._id);
    }

    // Delete the poll
    await ctx.db.delete(args.pollId);

    return args.pollId;
  },
});
