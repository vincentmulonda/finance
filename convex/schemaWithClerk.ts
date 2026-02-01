import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

export default defineSchema({
  ...authTables,

  // Users table with Clerk integration
  users: defineTable({
    // Clerk's unique user ID
    clerkId: v.string(),
    // User's email
    email: v.string(),
    // User's first name
    firstName: v.optional(v.string()),
    // User's last name
    lastName: v.optional(v.string()),
    // User role (member or sudoAccountant)
    role: v.string(),
    // Creation timestamp
    createdAt: v.string(),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_email", ["email"]),

  members: defineTable({
    userId: v.id("users"),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    role: v.string(),
    contributions: v.number(),
    loans: v.number(),
    status: v.string(),
    lastContribution: v.optional(v.string()),
    totalContributed: v.optional(v.number()),
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_userId", ["userId"])
    .index("by_email", ["email"]),

  contributions: defineTable({
    memberId: v.id("members"),
    amount: v.number(),
    month: v.string(),
    status: v.string(),
    description: v.optional(v.string()),
    approvedBy: v.optional(v.id("members")),
    approvalDate: v.optional(v.string()),
    uploadedDate: v.string(),
    receiptUrl: v.optional(v.string()),
  })
    .index("by_memberId", ["memberId"])
    .index("by_month", ["month"]),

  loans: defineTable({
    memberId: v.id("members"),
    amount: v.number(),
    requestDate: v.string(),
    status: v.string(),
    purpose: v.optional(v.string()),
    approvedBy: v.optional(v.id("members")),
    approvalDate: v.optional(v.string()),
    repaymentSchedule: v.optional(v.array(v.object({
      dueDate: v.string(),
      amount: v.number(),
      paid: v.boolean(),
    }))),
    paidAmount: v.number(),
  })
    .index("by_memberId", ["memberId"]),

  messages: defineTable({
    senderId: v.id("members"),
    receiverId: v.optional(v.id("members")),
    groupId: v.optional(v.string()),
    content: v.string(),
    timestamp: v.string(),
    edited: v.optional(v.boolean()),
    editedAt: v.optional(v.string()),
  })
    .index("by_senderId", ["senderId"])
    .index("by_receiverId", ["receiverId"]),

  notifications: defineTable({
    userId: v.id("members"),
    type: v.string(),
    title: v.string(),
    message: v.string(),
    read: v.boolean(),
    actionUrl: v.optional(v.string()),
    createdAt: v.string(),
  })
    .index("by_userId", ["userId"]),

  reports: defineTable({
    generatedBy: v.id("members"),
    reportType: v.string(),
    data: v.object({
      totalMembers: v.number(),
      totalContributions: v.number(),
      totalLoans: v.number(),
      activeLoanCount: v.number(),
    }),
    generatedAt: v.string(),
    filePath: v.optional(v.string()),
  })
    .index("by_generatedBy", ["generatedBy"]),

  settings: defineTable({
    key: v.string(),
    value: v.string(),
    updatedBy: v.optional(v.id("members")),
    updatedAt: v.string(),
  })
    .index("by_key", ["key"]),

  passwordResets: defineTable({
    email: v.string(),
    token: v.string(),
    passphrase: v.string(),
    expiresAt: v.number(),
    used: v.boolean(),
  })
    .index("by_email", ["email"]),

  sessions: defineTable({
    userId: v.id("users"),
    token: v.string(),
    expiresAt: v.number(),
    createdAt: v.string(),
  })
    .index("by_userId", ["userId"]),
});
