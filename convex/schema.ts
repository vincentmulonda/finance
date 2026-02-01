import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  members: defineTable({
    userId: v.optional(v.id("users")),
    username: v.string(),
    clerkEmail: v.optional(v.string()),
    fullName: v.string(),
    phone: v.optional(v.string()),
    profilePicture: v.optional(v.id("_storage")),
    passphrase: v.optional(v.string()),
    tempPassword: v.optional(v.string()),
    role: v.union(v.literal("member"), v.literal("admin"), v.literal("sudoAccountant")),
    isActive: v.boolean(),
    isVerified: v.optional(v.boolean()),
    totalContributed: v.number(),
    joinedAt: v.number(),
    deactivatedAt: v.optional(v.number()),
    deactivatedBy: v.optional(v.id("members")),
    deactivationReason: v.optional(v.string()),
    scheduledReactivationAt: v.optional(v.number()),
    lastSeen: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_username", ["username"])
    .index("by_phone", ["phone"])
    .index("by_role", ["role"])
    .index("by_active", ["isActive"]),

  contributions: defineTable({
    memberId: v.id("members"),
    amount: v.number(),
    description: v.optional(v.string()),
    month: v.string(),
    year: v.number(),
    proofOfPayment: v.optional(v.id("_storage")),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
    submittedAt: v.number(),
    approvedAt: v.optional(v.number()),
    approvedBy: v.optional(v.id("members")),
    rejectionReason: v.optional(v.string()),
    reversed: v.optional(v.boolean()),
    reversedAt: v.optional(v.number()),
    reversedBy: v.optional(v.id("members")),
    reversalReason: v.optional(v.string()),
  })
    .index("by_member", ["memberId"])
    .index("by_month", ["month"])
    .index("by_status", ["status"])
    .index("by_member_month", ["memberId", "month"]),

  loans: defineTable({
    borrowerId: v.id("members"),
    amount: v.number(),
    remainingAmount: v.optional(v.number()),
    monthlyInterestRate: v.optional(v.number()),
    monthlyInterestAmount: v.optional(v.number()),
    totalPayable: v.optional(v.number()),
    repaymentPeriodMonths: v.optional(v.number()),
    reason: v.optional(v.string()),
    requestedAt: v.number(),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"), v.literal("paid"), v.literal("reversed")),
    approvedAt: v.optional(v.number()),
    approvedBy: v.optional(v.id("members")),
    paidAt: v.optional(v.number()),
    paymentProof: v.optional(v.id("_storage")),
    reversed: v.optional(v.boolean()),
    reversedAt: v.optional(v.number()),
    reversedBy: v.optional(v.id("members")),
    reversalReason: v.optional(v.string()),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"]),

  loanPayments: defineTable({
    loanId: v.id("loans"),
    memberId: v.id("members"),
    amount: v.number(),
    paymentProof: v.optional(v.id("_storage")),
    status: v.union(v.literal("pending"), v.literal("confirmed"), v.literal("rejected")),
    submittedAt: v.number(),
    confirmedAt: v.optional(v.number()),
    confirmedBy: v.optional(v.id("members")),
    adminNotes: v.optional(v.string()),
    reversed: v.optional(v.boolean()),
    reversedAt: v.optional(v.number()),
    reversedBy: v.optional(v.id("members")),
    reversalReason: v.optional(v.string()),
  })
    .index("by_loan", ["loanId"])
    .index("by_member", ["memberId"])
    .index("by_status", ["status"]),

  messages: defineTable({
    senderId: v.id("members"),
    recipientId: v.optional(v.id("members")),
    content: v.string(),
    image: v.optional(v.id("_storage")),
    sentAt: v.number(),
    isEdited: v.optional(v.boolean()),
  })
    .index("by_sender", ["senderId"])
    .index("by_recipient", ["recipientId"])
    .index("by_time", ["sentAt"]),

  messageReactions: defineTable({
    messageId: v.id("messages"),
    memberId: v.id("members"),
    emoji: v.string(),
    createdAt: v.number(),
  })
    .index("by_message", ["messageId"])
    .index("by_member", ["memberId"])
    .index("by_message_member", ["messageId", "memberId"]),

  settings: defineTable({
    key: v.string(),
    value: v.union(v.string(), v.number(), v.boolean()),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_key", ["key"]),

  sessions: defineTable({
    userId: v.id("users"),
    deviceInfo: v.string(),
    loginAt: v.number(),
    isActive: v.boolean(),
  })
    .index("by_user", ["userId"])
    .index("by_active", ["isActive"]),

  notifications: defineTable({
    recipientId: v.optional(v.id("members")),
    recipientRole: v.optional(v.string()),
    type: v.string(),
    title: v.string(),
    message: v.optional(v.string()),
    data: v.optional(v.string()),
    senderId: v.optional(v.id("members")),
    createdAt: v.number(),
    readAt: v.optional(v.number()),
  })
    .index("by_recipient", ["recipientId"])
    .index("by_role", ["recipientRole"])
    .index("by_time", ["createdAt"]),

  contributionCalendar: defineTable({
    memberId: v.id("members"),
    defaultAmount: v.number(),
    isAutoSubmitEnabled: v.boolean(),
    preferredDayOfMonth: v.number(),
    lastAutoSubmitAt: v.optional(v.number()),
    creditBalance: v.optional(v.number()),
    lastContributionDate: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_member", ["memberId"]),

  systemLogs: defineTable({
    actionType: v.string(),
    memberId: v.optional(v.id("members")),
    memberName: v.optional(v.string()),
    description: v.string(),
    metadata: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_type", ["actionType"])
    .index("by_member", ["memberId"])
    .index("by_time", ["timestamp"]),

  polls: defineTable({
    createdBy: v.id("members"),
    question: v.string(),
    options: v.array(v.string()),
    createdAt: v.number(),
    closedAt: v.optional(v.number()),
    isClosed: v.boolean(),
  })
    .index("by_creator", ["createdBy"])
    .index("by_time", ["createdAt"]),

  pollVotes: defineTable({
    pollId: v.id("polls"),
    memberId: v.id("members"),
    selectedOption: v.string(),
    votedAt: v.number(),
  })
    .index("by_poll", ["pollId"])
    .index("by_member", ["memberId"])
    .index("by_poll_member", ["pollId", "memberId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
