import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Valid Malawian network prefixes
const TNM_PREFIXES = ["088", "099", "077"];
const AIRTEL_PREFIXES = ["091", "099"];

/**
 * Normalizes a Malawian phone number to +265XXXXXXXXX format
 */
function normalizePhoneNumber(phone: string | undefined): string | undefined {
  if (!phone || !phone.trim()) return undefined;
  
  const cleaned = phone.trim().replace(/\s+/g, "");
  
  if (!cleaned) return undefined;
  
  // Check if already has country code
  let numberWithoutCountryCode = cleaned;
  if (cleaned.startsWith("+265")) {
    numberWithoutCountryCode = cleaned.substring(4);
  } else if (cleaned.startsWith("265")) {
    numberWithoutCountryCode = cleaned.substring(3);
  }
  
  // Validate length
  if (numberWithoutCountryCode.length !== 9) return phone; // Return original if invalid
  
  // Validate that it's all digits
  if (!/^\d+$/.test(numberWithoutCountryCode)) return phone;
  
  // Get prefix
  const prefix = numberWithoutCountryCode.substring(0, 3);
  
  // Check if valid network
  const isTnm = TNM_PREFIXES.includes(prefix);
  const isAirtel = AIRTEL_PREFIXES.includes(prefix);
  
  if (!isTnm && !isAirtel) return phone; // Return original if invalid network
  
  return `+265${numberWithoutCountryCode}`;
}

export const getCurrentMember = query({
  args: {},
  handler: async (ctx) => {
    // With Clerk auth, we can't reliably get userId from Convex auth
    // This query should not be used - members should be fetched by email using getMemberByEmail instead
    // Return null to indicate it's not implemented
    return null;
  },
});

// Get member by email (for Clerk integration) - ONLY returns active members
export const getMemberByEmail = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Return null if email is not provided
    if (!args.email) return null;

    const member = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    if (!member) return null;

    // Only return member if they are active
    return member && member.isActive ? member : null;
  },
});

// Get member by email including inactive members (for profile access)
export const getMemberByEmailIncludeInactive = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Email is optional - return null if not provided
    if (!args.email) return null;

    const member = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    // Return member regardless of active status
    return member || null;
  },
});

export const getAllMembers = query({
  args: {},
  handler: async (ctx) => {
    // Return ALL members (both active and inactive) so admins can see and manage deactivated members
    // Order by joinedAt descending for consistent ordering
    const members = await ctx.db
      .query("members")
      .order("desc")
      .collect();
    return members;
  },
});

export const createMemberProfile = mutation({
  args: {
    email: v.string(), // Clerk email from frontend
    username: v.string(),
    fullName: v.string(),
    phone: v.optional(v.string()),
    passphrase: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Check if member already exists by email
    const existingMember = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    if (existingMember) {
      throw new Error("Member profile already exists for this email");
    }

    // Check max members setting
    const maxMembersSetting = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "maxMembers"))
      .first();

    const maxMembers = maxMembersSetting?.value as number || 10;
    const activeMembers = await ctx.db
      .query("members")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();

    if (activeMembers.length >= maxMembers) {
      throw new Error("Maximum number of members reached");
    }

    // Check if this is the first member (make them sudoAccountant)
    const isFirstMember = activeMembers.length === 0;

    // Check if user should be admin based on username or full name
    // Username "admin" OR full name "vin mulonda" (case insensitive) gets admin access
    const isAdminUser = 
      args.username.toLowerCase() === "admin" || 
      args.fullName.toLowerCase().replace(/\s+/g, " ") === "vin mulonda";

    // Normalize phone number
    const normalizedPhone = normalizePhoneNumber(args.phone);

    // Check if phone number is already in use by another member
    if (normalizedPhone) {
      const existingWithPhone = await ctx.db
        .query("members")
        .withIndex("by_phone", (q) => q.eq("phone", normalizedPhone))
        .first();

      if (existingWithPhone) {
        throw new Error("This phone number is already in use by another member");
      }
    }

    // Create member profile with Clerk email
    return await ctx.db.insert("members", {
      username: args.username,
      clerkEmail: args.email, // Store Clerk email
      fullName: args.fullName,
      phone: normalizedPhone,
      passphrase: args.passphrase,
      role: isFirstMember || isAdminUser ? "sudoAccountant" : "member",
      isActive: true,
      isVerified: false, // New members are not verified by default
      totalContributed: 0,
      joinedAt: Date.now(),
    });
  },
});

export const updateProfile = mutation({
  args: {
    email: v.string(), // Clerk email to identify the user
    username: v.optional(v.string()),
    fullName: v.optional(v.string()),
    phone: v.optional(v.string()),
    profilePicture: v.optional(v.id("_storage")),
    passphrase: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Find member by clerkEmail
    const member = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    if (!member) throw new Error("Member not found");

    // If phone is being updated, check if it's already in use by another member
    if (args.phone !== undefined) {
      const normalizedPhone = normalizePhoneNumber(args.phone);
      
      if (normalizedPhone) {
        const existingWithPhone = await ctx.db
          .query("members")
          .filter((q) => q.eq(q.field("phone"), normalizedPhone))
          .first();

        // Check if another member already has this phone number
        if (existingWithPhone && existingWithPhone._id !== member._id) {
          throw new Error("This phone number is already in use by another member");
        }
      }
    }

    const updates: any = {};
    if (args.username !== undefined) updates.username = args.username;
    if (args.fullName !== undefined) updates.fullName = args.fullName;
    if (args.phone !== undefined) updates.phone = normalizePhoneNumber(args.phone);
    if (args.profilePicture !== undefined) updates.profilePicture = args.profilePicture;
    if (args.passphrase !== undefined) updates.passphrase = args.passphrase;

    await ctx.db.patch(member._id, updates);
  },
});

export const deactivateMember = mutation({
  args: { 
    memberId: v.id("members"),
    reason: v.optional(v.string()),
    scheduledReactivationAt: v.optional(v.number()),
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
      throw new Error("Only sudoAccountant can deactivate members");
    }

    const updates: any = { 
      isActive: false,
      deactivatedAt: Date.now(),
      deactivatedBy: currentMember._id,
    };
    
    if (args.reason !== undefined) {
      updates.deactivationReason = args.reason;
    }
    
    if (args.scheduledReactivationAt !== undefined) {
      updates.scheduledReactivationAt = args.scheduledReactivationAt;
    }

    await ctx.db.patch(args.memberId, updates);
  },
});

export const activateMember = mutation({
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
      throw new Error("Only sudoAccountant can activate members");
    }

    await ctx.db.patch(args.memberId, { 
      isActive: true,
      deactivatedAt: undefined,
      deactivatedBy: undefined,
      deactivationReason: undefined,
      scheduledReactivationAt: undefined,
    });
  },
});

export const deleteMember = mutation({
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
      throw new Error("Only sudoAccountant can delete members");
    }

    const memberToDelete = await ctx.db.get(args.memberId);
    if (!memberToDelete) throw new Error("Member not found");

    // Don't allow deleting sudoAccountant
    if (memberToDelete.role === "sudoAccountant") {
      throw new Error("Cannot delete sudoAccountant");
    }

    // Delete all related data
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .collect();

    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", args.memberId))
      .collect();

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_sender", (q) => q.eq("senderId", args.memberId))
      .collect();

    // Delete all related records
    for (const contribution of contributions) {
      await ctx.db.delete(contribution._id);
    }
    for (const loan of loans) {
      await ctx.db.delete(loan._id);
    }
    for (const message of messages) {
      await ctx.db.delete(message._id);
    }

    // Finally delete the member
    await ctx.db.delete(args.memberId);
  },
});

export const setMaxMembers = mutation({
  args: { 
    maxMembers: v.number(),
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
      throw new Error("Only sudoAccountant can set max members");
    }

    const existingSetting = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "maxMembers"))
      .first();

    if (existingSetting) {
      await ctx.db.patch(existingSetting._id, { value: args.maxMembers });
    } else {
      await ctx.db.insert("settings", {
        key: "maxMembers",
        value: args.maxMembers,
      });
    }
  },
});

// Scheduled task to auto-reactivate members
export const processScheduledReactivations = mutation({
  args: {},
  handler: async (ctx) => {
    const members = await ctx.db.query("members").collect();
    const now = Date.now();

    for (const member of members) {
      if (!member.isActive && member.scheduledReactivationAt && member.scheduledReactivationAt <= now) {
        await ctx.db.patch(member._id, {
          isActive: true,
          scheduledReactivationAt: undefined,
          deactivatedAt: undefined,
          deactivatedBy: undefined,
          deactivationReason: undefined,
        });
      }
    }
  },
});

export const getMemberWithEmail = query({
  args: { 
    memberId: v.optional(v.id("members")),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!args.memberId) return null;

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
      throw new Error("Only sudoAccountant can view member emails");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Use clerkEmail for Clerk users, fallback to userId-based lookup for legacy users
    let email = member.clerkEmail || "Not available";
    if (!email && member.userId) {
      const authUser = await ctx.db.get(member.userId);
      email = authUser?.email || "Not available";
    }
    
    return {
      ...member,
      email,
    };
  },
});

// Toggle member verification status (add/remove verification tick)
export const toggleMemberVerification = mutation({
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

    if (!currentMember || (currentMember.role !== "sudoAccountant" && currentMember.role !== "admin")) {
      throw new Error("Only admin or sudoAccountant can toggle verification status");
    }

    // Allow admins to verify only themselves, sudoAccountant can verify anyone
    if (currentMember.role === "admin" && args.memberId !== currentMember._id) {
      throw new Error("You can only verify your own profile");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Toggle verification status
    const newVerifiedStatus = !member.isVerified;
    await ctx.db.patch(args.memberId, { isVerified: newVerifiedStatus });

    return { isVerified: newVerifiedStatus };
  },
});

// Migration: Add isVerified field to all existing members
export const migrateMembersVerification = mutation({
  args: {},
  handler: async (ctx) => {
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
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .order("asc")
        .first();
    }

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can run this migration");
    }

    // Get all members that don't have isVerified field
    const allMembers = await ctx.db.query("members").collect();
    let updatedCount = 0;

    for (const member of allMembers) {
      if (member.isVerified === undefined || member.isVerified === null) {
        await ctx.db.patch(member._id, { isVerified: false });
        updatedCount++;
      }
    }

    return { updatedCount };
  },
});

// Update member role
export const updateMemberRole = mutation({
  args: {
    memberId: v.id("members"),
    newRole: v.string(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const currentMember = await ctx.db
      .query("members")
      .filter((q) => q.eq(q.field("clerkEmail"), args.email))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can update member roles");
    }

    // Validate role
    const validRoles = ["member", "admin", "sudoAccountant"];
    if (!validRoles.includes(args.newRole)) {
      throw new Error("Invalid role. Must be 'member', 'admin', or 'sudoAccountant'");
    }

    // Prevent demoting the last sudoAccountant
    if (args.newRole !== "sudoAccountant") {
      const memberToUpdate = await ctx.db.get(args.memberId);
      if (memberToUpdate?.role === "sudoAccountant") {
        // Count other sudoAccountants
        const allMembers = await ctx.db.query("members").collect();
        const sudoCount = allMembers.filter(m => m.role === "sudoAccountant").length;
        if (sudoCount <= 1) {
          throw new Error("Cannot demote the last sudoAccountant");
        }
      }
    }

    await ctx.db.patch(args.memberId, {
      role: args.newRole as "member" | "admin" | "sudoAccountant",
    });

    return { success: true, message: `Role updated to ${args.newRole}` };
  },
});

