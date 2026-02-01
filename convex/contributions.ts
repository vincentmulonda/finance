import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Get contributions for a specific member (admin use)
export const getMemberContributions = query({
  args: { memberId: v.id("members") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const member = await ctx.db.get(args.memberId);
    if (!member) return [];

    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .order("desc")
      .collect();

    return contributions;
  },
});

// Helper function to get days in a month
function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Helper function to get the valid deadline day for a given month
function getValidDeadlineDay(year: number, month: number, preferredDay: number): number {
  const daysInMonth = getDaysInMonth(year, month);
  return Math.min(preferredDay, daysInMonth);
}

export const getMyContributions = query({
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

    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .order("desc")
      .collect();

    return contributions.map((c) => ({
      ...c,
      memberName: member.fullName || "Unknown",
      memberUsername: member.username || "Unknown",
    }));
  },
});

export const getAllContributions = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    let currentMember = null;

    // Try by userId first (Convex auth)
    if (userId) {
      currentMember = await ctx.db
        .query("members")
        .withIndex("by_user", (q: any) => q.eq("userId", userId))
        .first();
    }

    // If no member found by userId, try by clerkEmail for Clerk users
    if (!currentMember && args.email) {
      currentMember = await ctx.db
        .query("members")
        .filter((q: any) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    // Only sudoAccountant can view all contributions
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view all contributions");
    }

    const contributions = await ctx.db.query("contributions").order("desc").collect();
    
    // Batch fetch all member details to avoid N+1 queries
    const memberIds = [...new Set(contributions.map((c: any) => c.memberId))];
    const memberMap = new Map<any, any>();
    for (const memberId of memberIds) {
      const m = await ctx.db.get(memberId);
      if (m) {
        memberMap.set(memberId, m);
      }
    }

    return contributions.map((contribution: any) => ({
      ...contribution,
      memberName: memberMap.get(contribution.memberId)?.fullName || "Unknown",
      memberUsername: memberMap.get(contribution.memberId)?.username || "Unknown",
    }));
  },
});

export const submitContribution = mutation({
  args: {
    email: v.optional(v.string()), // Clerk email for Clerk auth
    amount: v.number(),
    description: v.optional(v.string()),
    month: v.string(),
    proofOfPayment: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    // Try Convex auth first (for legacy users)
    const userId = await getAuthUserId(ctx);

    // Find member - either by userId (Convex auth) or by clerkEmail (Clerk auth)
    let member = null;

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

    // Admins cannot contribute - they only manage
    if (member.role === "sudoAccountant") {
      throw new Error("Admins cannot contribute. Only regular members can contribute.");
    }

    // Check if contribution for this month already exists
    const existingContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member_month", (q) =>
        q.eq("memberId", member._id).eq("month", args.month)
      )
      .first();

    if (existingContribution) {
      // Allow new submission if previous contribution was rejected OR reversed
      if (existingContribution.status === "rejected" || existingContribution.reversed) {
        // Delete the old contribution and allow new one
        await ctx.db.delete(existingContribution._id);
      } else {
        // Provide more informative error message based on status
        const statusMessage = {
          pending: "You already have a contribution for this month that is pending approval. Please wait for an admin to review it before submitting another.",
          approved: "You have already submitted and received approval for your contribution this month. Contact an admin if you need to make changes.",
        };
        
        throw new Error(
          `Contribution for ${args.month} already submitted.\n` +
          `Status: ${existingContribution.status.toUpperCase()}\n` +
          `Amount: MWK ${existingContribution.amount.toLocaleString()}\n\n` +
          (statusMessage[existingContribution.status as keyof typeof statusMessage] || "Please contact an administrator if you need assistance.")
        );
      }
    }

    const year = parseInt(args.month.split("-")[0]);

    // Contributions from regular members need admin approval
    const status = "pending";
    const approvedAt = undefined;
    const approvedBy = undefined;

    const inserted = await ctx.db.insert("contributions", {
      memberId: member._id,
      amount: args.amount,
      description: args.description,
      month: args.month,
      year,
      proofOfPayment: args.proofOfPayment,
      status,
      submittedAt: Date.now(),
      approvedAt,
      approvedBy,
    });


    // Log the contribution submission
    await ctx.db.insert("systemLogs", {
      actionType: "contribution_submitted",
      memberId: member._id,
      memberName: member.fullName,
      description: member.fullName + " submitted contribution of MWK " + args.amount.toLocaleString() + " for " + args.month,
      timestamp: Date.now(),
    });
    return inserted;
  },
});

export const approveContribution = mutation({
  args: {
    contributionId: v.id("contributions"),
    approved: v.boolean(),
    rejectionReason: v.optional(v.string()),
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

    // If still no member found, fall back to finding any admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can approve contributions");
    }

    const contribution = await ctx.db.get(args.contributionId);
    if (!contribution) throw new Error("Contribution not found");

    const status = args.approved ? "approved" : "rejected";
    
    // Build update object with conditional fields
    const updateData: any = {
      status,
      approvedAt: Date.now(),
      approvedBy: currentMember._id,
    };

    // Add rejection reason if rejecting
    if (!args.approved && args.rejectionReason) {
      updateData.rejectionReason = args.rejectionReason;
    }

    await ctx.db.patch(args.contributionId, updateData);

    // Get the member who made the contribution
    const contributingMember = await ctx.db.get(contribution.memberId);

    // Log the contribution approval/rejection
    await ctx.db.insert("systemLogs", {
      actionType: status === "approved" ? "contribution_approved" : "contribution_rejected",
      memberId: currentMember._id,
      memberName: currentMember.fullName,
      description: currentMember.fullName + " " + (status === "approved" ? "approved" : "rejected") + " contribution for " + (contributingMember?.fullName || "unknown") + " - MWK " + (contribution?.amount?.toLocaleString() || "0"),
      timestamp: Date.now(),
    });
    
    // If approved, update member's total contribution and send notification
    if (args.approved && !contribution.approvedAt && contributingMember) {
      await ctx.db.patch(contributingMember._id, {
        totalContributed: contributingMember.totalContributed + contribution.amount,
      });

      // Handle credit balance for excess contributions
      // Get member's default amount from their calendar settings
      const memberSettings = await ctx.db
        .query("contributionCalendar")
        .withIndex("by_member", (q) => q.eq("memberId", contributingMember._id))
        .first();
      
      const defaultAmount = memberSettings?.defaultAmount || 6000;
      let excessAmount = 0;
      
      // If contribution exceeds default amount, add excess to credit balance
      if (contribution.amount > defaultAmount) {
        excessAmount = contribution.amount - defaultAmount;
        
        if (memberSettings) {
          // Update existing settings with new credit balance
          await ctx.db.patch(memberSettings._id, {
            creditBalance: (memberSettings.creditBalance || 0) + excessAmount,
          });
        } else {
          // Create new settings with credit balance
          await ctx.db.insert("contributionCalendar", {
            memberId: contributingMember._id,
            defaultAmount: defaultAmount,
            isAutoSubmitEnabled: true,
            preferredDayOfMonth: 1,
            creditBalance: excessAmount,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      }

      // Calculate next contribution deadline based on actual contribution date
      // If member contributed on day X, next contribution is due on LAST DAY of current month
      // Calculate actual days remaining using timestamp difference
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      
      // Calculate last day of current month
      const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
      const deadlineTimestamp = lastDayOfMonth.getTime();
      
      // Calculate actual days remaining using timestamp difference
      const daysUntilDeadline = Math.ceil((deadlineTimestamp - now.getTime()) / (1000 * 60 * 60 * 24));
      
      const nextDeadlineMonth = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

      // Get updated credit balance for notification
      const updatedSettings = await ctx.db
        .query("contributionCalendar")
        .withIndex("by_member", (q) => q.eq("memberId", contributingMember._id))
        .first();
      
      const creditBalance = updatedSettings?.creditBalance || 0;

      // Send approval notification to the member
      await ctx.db.insert("notifications", {
        recipientId: contributingMember._id,
        recipientRole: undefined,
        type: "contributionApproved",
        title: "Contribution Approved!",
        message: `Your contribution of MWK ${contribution.amount.toLocaleString()} for ${contribution.month} has been approved.${contribution.amount > defaultAmount ? ` An excess of MWK ${excessAmount.toLocaleString()} has been credited to your account and will be applied to your next month's contribution.` : ""}`,
        data: JSON.stringify({
          contributionId: contribution._id,
          amount: contribution.amount,
          month: contribution.month,
          status: "approved",
          nextContributionMonth: nextDeadlineMonth,
          daysUntilDeadline: daysUntilDeadline,
          creditBalance: creditBalance,
        }),
        senderId: currentMember._id,
        createdAt: Date.now(),
      });
    } else if (args.approved === false && contributingMember) {
      // Send rejection notification to the member
      await ctx.db.insert("notifications", {
        recipientId: contributingMember._id,
        recipientRole: undefined,
        type: "contributionRejected",
        title: "Contribution Not Approved",
        message: `Your contribution of MWK ${contribution.amount.toLocaleString()} for ${contribution.month} was not approved.${args.rejectionReason ? ` Reason: ${args.rejectionReason}` : ""} You can submit a new contribution.`,
        data: JSON.stringify({
          contributionId: contribution._id,
          amount: contribution.amount,
          month: contribution.month,
          status: "rejected",
          rejectionReason: args.rejectionReason || null,
        }),
        senderId: currentMember._id,
        createdAt: Date.now(),
      });
    }
  },
});

export const getPendingContributions = query({
  args: { email: v.optional(v.string()) },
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

    // Only admins can view pending contributions
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view pending contributions");
    }

    const pendingContributions = await ctx.db
      .query("contributions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .order("desc")
      .collect();

    // Batch fetch all member details to avoid N+1 queries
    const memberIds = [...new Set(pendingContributions.map(c => c.memberId))];
    const memberMap = new Map();
    for (const memberId of memberIds) {
      const m = await ctx.db.get(memberId);
      if (m) {
        memberMap.set(memberId, m);
      }
    }

    return pendingContributions.map(contribution => ({
      ...contribution,
      memberName: memberMap.get(contribution.memberId)?.fullName || "Unknown",
      memberUsername: memberMap.get(contribution.memberId)?.username || "Unknown",
    }));
  },
});

export const deleteContribution = mutation({
  args: { contributionId: v.id("contributions") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const contribution = await ctx.db.get(args.contributionId);
    if (!contribution) throw new Error("Contribution not found");

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) throw new Error("Member not found");

    // Only allow deletion if it's the member's own contribution and it's pending
    if (contribution.memberId !== member._id || contribution.status !== "pending") {
      throw new Error("Cannot delete this contribution");
    }

    await ctx.db.delete(args.contributionId);
  },
});

// Get expected total for current member (what they should have based on contributions)
export const getMyExpectedTotal = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) return null;

    // Get all approved contributions
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Get all confirmed loan payments
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // Get all active loans (for calculating outstanding principal)
    const memberLoans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
      .collect();

    const activeLoans = memberLoans.filter(l => l.status === "approved" || l.status === "pending");
    const totalOutstandingLoanPrincipal = activeLoans.reduce((sum, l) => {
      return sum + l.amount; // Original principal amount only
    }, 0);

    // Expected total = contributions - outstanding loan principals + loan payments
    // This ensures interest earned from loan payments is preserved
    const expectedTotal = totalContributionsFromRecords - totalOutstandingLoanPrincipal + totalLoanPayments;

    return {
      memberId: member._id,
      memberName: member.fullName,
      currentTotalContributed: member.totalContributed,
      expectedTotal,
      totalContributionsFromRecords,
      totalOutstandingLoanPrincipal,
      totalLoanPayments,
      discrepancy: member.totalContributed - expectedTotal,
      hasDiscrepancy: member.totalContributed !== expectedTotal,
      contributionCount: approvedContributions.length,
      loanPaymentCount: memberPayments.length,
    };
  },
});

// Get expected total for any member (admin use)
export const getMemberExpectedTotal = query({
  args: { memberId: v.id("members") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view member expected totals");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Get all approved contributions
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Get all confirmed loan payments
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // Get all active loans (for calculating outstanding principal)
    const memberLoans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", args.memberId))
      .collect();

    const activeLoans = memberLoans.filter(l => l.status === "approved" || l.status === "pending");
    const totalOutstandingLoanPrincipal = activeLoans.reduce((sum, l) => {
      return sum + l.amount; // Original principal amount only
    }, 0);

    // Expected total = contributions - outstanding loan principals + loan payments
    // This ensures interest earned from loan payments is preserved
    const expectedTotal = totalContributionsFromRecords - totalOutstandingLoanPrincipal + totalLoanPayments;

    return {
      memberId: member._id,
      memberName: member.fullName,
      currentTotalContributed: member.totalContributed,
      expectedTotal,
      totalContributionsFromRecords,
      totalOutstandingLoanPrincipal,
      totalLoanPayments,
      discrepancy: member.totalContributed - expectedTotal,
      hasDiscrepancy: member.totalContributed !== expectedTotal,
      contributionCount: approvedContributions.length,
      loanPaymentCount: memberPayments.length,
    };
  },
});

// Fix a single member's contribution total
export const fixMyContributionTotal = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) throw new Error("Member not found");

    // Get all approved contributions
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Get all confirmed loan payments
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // New total = contributions + loan payments
    // Loan principal deductions are already handled automatically when loans are approved
    // We only need to ensure contributions are correctly summed
    const newTotal = totalContributionsFromRecords + totalLoanPayments;

    // Only update if there's actually a difference
    if (member.totalContributed !== newTotal) {
      await ctx.db.patch(member._id, {
        totalContributed: newTotal,
      });
    }

    return {
      memberId: member._id,
      memberName: member.fullName,
      previousTotal: member.totalContributed,
      newTotal,
      totalContributionsFromRecords,
      totalLoanPayments,
      wasFixed: member.totalContributed !== newTotal,
    };
  },
});

// Fix any member's contribution total (admin use)
export const fixMemberContributionTotal = mutation({
  args: { memberId: v.id("members") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can fix member totals");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Get all approved contributions
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Get all confirmed loan payments
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // New total = contributions + loan payments
    // Loan principal deductions are already handled automatically when loans are approved
    // We only need to ensure contributions are correctly summed
    const newTotal = totalContributionsFromRecords + totalLoanPayments;

    // Only update if there's actually a difference
    if (member.totalContributed !== newTotal) {
      await ctx.db.patch(member._id, {
        totalContributed: newTotal,
      });
    }

    return {
      memberId: member._id,
      memberName: member.fullName,
      previousTotal: member.totalContributed,
      newTotal,
      totalContributionsFromRecords,
      totalLoanPayments,
      wasFixed: member.totalContributed !== newTotal,
    };
  },
});

// Utility function to recalculate member's total from actual contribution records
// This can be used to fix incorrect totals
export const recalculateMemberTotal = mutation({
  args: { memberId: v.id("members") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can recalculate totals");
    }

    // Get all approved contributions for this member
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", args.memberId))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const calculatedTotal = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Update the member's totalContributed to match actual contributions
    await ctx.db.patch(args.memberId, {
      totalContributed: calculatedTotal,
    });

    return {
      memberId: args.memberId,
      previousTotal: (await ctx.db.get(args.memberId))?.totalContributed,
      calculatedTotal,
      contributionCount: approvedContributions.length,
    };
  },
});

// Recalculate all members' totals from contribution records
export const recalculateAllMembersTotals = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can recalculate totals");
    }

    const members = await ctx.db.query("members").collect();
    const results: any[] = [];

    for (const member of members) {
      const contributions = await ctx.db
        .query("contributions")
        .withIndex("by_member", (q) => q.eq("memberId", member._id))
        .collect();

      const approvedContributions = contributions.filter(c => c.status === "approved");
      const calculatedTotal = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

      // Update the member's totalContributed to match actual contributions
      await ctx.db.patch(member._id, {
        totalContributed: calculatedTotal,
      });

      results.push({
        memberId: member._id,
        memberName: member.fullName,
        previousTotal: member.totalContributed,
        calculatedTotal,
        contributionCount: approvedContributions.length,
        wasCorrect: member.totalContributed === calculatedTotal,
      });
    }

    return results;
  },
});

// Verify contributions: check if member received correct amounts
export const verifyContributions = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can verify contributions");
    }

    const members = await ctx.db.query("members").collect();
    const results: any[] = [];

    for (const member of members) {
      // Skip admin accounts
      if (member.role === "sudoAccountant") continue;

      // Get all approved contributions
      const contributions = await ctx.db
        .query("contributions")
        .withIndex("by_member", (q) => q.eq("memberId", member._id))
        .collect();

      const approvedContributions = contributions.filter(c => c.status === "approved");
      const totalContributedFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

      // Get all active/approved loans (not paid off) - for display purposes only
      const memberLoans = await ctx.db
        .query("loans")
        .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
        .collect();

      const activeLoans = memberLoans.filter(l => l.status === "approved" || l.status === "pending");
      // Calculate outstanding principal (not including interest)
      // This is because when a loan is approved, we only deduct principal from totalContributed
      // The interest is kept as earnings
      const totalOutstandingLoanPrincipal = activeLoans.reduce((sum, l) => {
        return sum + l.amount; // Original principal amount
      }, 0);

      // CORRECTED LOGIC:
      // totalContributed = all approved contributions - active loan principals + all loan payments
      //
      // Example: Member contributes 10,000, takes loan 10,000 (payable 12,000), pays back 12,000
      // - Contribution: +10,000
      // - Loan approved: -10,000 (principal only, interest kept as earnings)
      // - Loan payment: +12,000 (principal + interest)
      // - Expected total: 10,000 - 10,000 + 12,000 = 12,000 ✓ (interest of 2,000 is preserved)
      
      // Get all confirmed loan payments (these are added to total when payments are confirmed)
      const memberPayments = await ctx.db
        .query("loanPayments")
        .withIndex("by_member", (q) => q.eq("memberId", member._id))
        .filter((q) => q.eq(q.field("status"), "confirmed"))
        .collect();

      const totalLoanPaymentsReceived = memberPayments.reduce((sum, p) => sum + p.amount, 0);

      // Expected total based on actual system behavior:
      // contributions - outstanding loan principals + loan payments
      const expectedTotal = totalContributedFromRecords - totalOutstandingLoanPrincipal + totalLoanPaymentsReceived;

      // Check if there's a discrepancy
      const discrepancy = member.totalContributed - expectedTotal;
      const hasDiscrepancy = Math.abs(discrepancy) > 0;

      // Get all contributions for display
      const contributionsWithDetails = approvedContributions.map(c => ({
        id: c._id,
        amount: c.amount,
        month: c.month,
        submittedAt: c.submittedAt,
        status: c.status,
      }));

      results.push({
        memberId: member._id,
        memberName: member.fullName,
        memberUsername: member.username,
        currentTotalContributed: member.totalContributed,
        totalContributedFromRecords,
        totalOutstandingLoan: totalOutstandingLoanPrincipal, // Outstanding principal (not totalPayable)
        totalLoanPaymentsReceived,
        expectedTotal,
        discrepancy,
        hasDiscrepancy,
        contributions: contributionsWithDetails,
        loanPaymentsCount: memberPayments.length,
        activeLoansCount: activeLoans.length,
      });
    }

    // Sort by discrepancy (largest first) to show problematic members first
    return results.sort((a, b) => Math.abs(b.discrepancy) - Math.abs(a.discrepancy));
  },
});

// Delete a contribution while preserving loan payments and interest
// After deletion, the member can submit a new contribution for the same month
export const deleteContributionPreserveInterest = mutation({
  args: { contributionId: v.id("contributions") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can delete contributions");
    }

    const contribution = await ctx.db.get(args.contributionId);
    if (!contribution) throw new Error("Contribution not found");

    if (contribution.status !== "approved") {
      throw new Error("Can only delete approved contributions");
    }

    const member = await ctx.db.get(contribution.memberId);
    if (!member) throw new Error("Member not found");

    // Delete the contribution
    await ctx.db.delete(args.contributionId);

    // Get remaining approved contributions
    const remainingContributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = remainingContributions.filter(c => c.status === "approved");
    const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Get all confirmed loan payments (these add to totalContributed)
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // Recalculate totalContributed:
    // All approved contributions + all confirmed loan payments
    // Loan transactions remain unchanged, only contributions are corrected
    const newTotalContributed = totalContributionsFromRecords + totalLoanPayments;

    // Update member's totalContributed
    await ctx.db.patch(member._id, {
      totalContributed: newTotalContributed,
    });

    return {
      success: true,
      memberId: member._id,
      memberName: member.fullName,
      deletedContributionAmount: contribution.amount,
      remainingContributionsCount: approvedContributions.length,
      totalContributionsFromRecords,
      totalLoanPayments,
      newTotalContributed,
    };
  },
});

// Delete a contribution AND all loans taken by that member
// This is for when a member is being removed from the system entirely
export const deleteContributionWithMemberLoans = mutation({
  args: { 
    contributionId: v.id("contributions"),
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
      throw new Error("Only sudoAccountant can delete contributions with loans");
    }

    const contribution = await ctx.db.get(args.contributionId);
    if (!contribution) throw new Error("Contribution not found");

    const member = await ctx.db.get(contribution.memberId);
    if (!member) throw new Error("Member not found");

    // Skip admin accounts
    if (member.role === "sudoAccountant") {
      throw new Error("Cannot delete contributions for admin accounts");
    }

    // Delete the contribution
    await ctx.db.delete(args.contributionId);

    // Get all contributions for this member
    const allContributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = allContributions.filter(c => c.status === "approved");
    const pendingContributions = allContributions.filter(c => c.status === "pending");
    const rejectedContributions = allContributions.filter(c => c.status === "rejected");

    // Calculate total contributions to be deleted
    const totalContributionsDeleted = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Delete ALL contributions for this member
    for (const c of allContributions) {
      await ctx.db.delete(c._id);
    }

    // Get all loans for this member
    const memberLoans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
      .collect();

    const activeLoans = memberLoans.filter(l => l.status === "approved" || l.status === "pending");
    const paidLoans = memberLoans.filter(l => l.status === "paid");
    const reversedLoans = memberLoans.filter(l => l.reversed);

    // Get all loan payments for this member
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);
    const totalLoanPrincipalDeleted = activeLoans.reduce((sum, l) => sum + l.amount, 0);

    // Delete ALL loans for this member
    for (const loan of memberLoans) {
      await ctx.db.delete(loan._id);
    }

    // Delete ALL loan payments for this member
    for (const payment of memberPayments) {
      await ctx.db.delete(payment._id);
    }

    // New totalContributed = 0 (all contributions and loans deleted)
    const newTotalContributed = 0;

    // Update member's totalContributed
    await ctx.db.patch(member._id, {
      totalContributed: newTotalContributed,
    });

    return {
      success: true,
      memberId: member._id,
      memberName: member.fullName,
      contributions: {
        totalDeleted: totalContributionsDeleted,
        approvedCount: approvedContributions.length,
        pendingCount: pendingContributions.length,
        rejectedCount: rejectedContributions.length,
        totalDeletedRecords: allContributions.length,
      },
      loans: {
        totalPrincipalDeleted: totalLoanPrincipalDeleted,
        activeLoansCount: activeLoans.length,
        paidLoansCount: paidLoans.length,
        reversedLoansCount: reversedLoans.length,
        totalLoanRecords: memberLoans.length,
      },
      loanPayments: {
        totalDeleted: totalLoanPayments,
        count: memberPayments.length,
      },
      newTotalContributed,
      message: `Deleted contribution of MWK ${contribution.amount.toLocaleString()} and ALL loans for ${member.fullName}. All loans (MWK ${totalLoanPrincipalDeleted.toLocaleString()}), contributions (MWK ${totalContributionsDeleted.toLocaleString()}), and loan payments (MWK ${totalLoanPayments.toLocaleString()}) have been removed.`,
    };
  },
});

// Recalculate a specific member's totalContributed correctly
export const recalculateMemberTotalCorrect = mutation({
  args: { memberId: v.id("members") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can recalculate totals");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Get all approved contributions
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

    // Get all confirmed loan payments
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // CORRECTED LOGIC: Calculate new totalContributed
    // All approved contributions + all confirmed loan payments
    // Loan principal deductions are already handled automatically when loans are approved
    const newTotalContributed = totalContributionsFromRecords + totalLoanPayments;

    // Update member
    await ctx.db.patch(member._id, {
      totalContributed: newTotalContributed,
    });

    return {
      memberId: member._id,
      memberName: member.fullName,
      previousTotal: member.totalContributed,
      newTotalContributed,
      totalContributionsFromRecords,
      approvedContributionsCount: approvedContributions.length,
      loanPaymentsCount: memberPayments.length,
    };
  },
});

// Recalculate all members' totals correctly (preserving loan payments/interest)
export const recalculateAllMembersTotalsCorrect = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can recalculate totals");
    }

    const members = await ctx.db.query("members").collect();
    const results: any[] = [];

    for (const member of members) {
      // Skip admin accounts
      if (member.role === "sudoAccountant") continue;

      // Get all approved contributions
      const contributions = await ctx.db
        .query("contributions")
        .withIndex("by_member", (q) => q.eq("memberId", member._id))
        .collect();

      const approvedContributions = contributions.filter(c => c.status === "approved");
      const totalContributionsFromRecords = approvedContributions.reduce((sum, c) => sum + c.amount, 0);

      // Get all confirmed loan payments
      const memberPayments = await ctx.db
        .query("loanPayments")
        .withIndex("by_member", (q) => q.eq("memberId", member._id))
        .filter((q) => q.eq(q.field("status"), "confirmed"))
        .collect();

      const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

      // CORRECTED LOGIC: Calculate new totalContributed
      // All approved contributions + all confirmed loan payments
      // Loan principal deductions are already handled automatically when loans are approved
      const newTotalContributed = totalContributionsFromRecords + totalLoanPayments;

      // Update member
      await ctx.db.patch(member._id, {
        totalContributed: newTotalContributed,
      });

      results.push({
        memberId: member._id,
        memberName: member.fullName,
        memberUsername: member.username,
        previousTotal: member.totalContributed,
        newTotalContributed,
        totalContributionsFromRecords,
        approvedContributionsCount: approvedContributions.length,
        loanPaymentsCount: memberPayments.length,
        wasCorrect: member.totalContributed === newTotalContributed,
      });
    }

    return results;
  },
});

// Delete ALL contributions for a member while preserving loan payments/interest
// New totalContributed = totalLoanPayments (principal + interest preserved)
export const deleteAllContributionsPreserveInterest = mutation({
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

    // If still no member found, fall back to finding any admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can delete contributions");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Skip admin accounts
    if (member.role === "sudoAccountant") {
      throw new Error("Cannot delete contributions for admin accounts");
    }

    // Get all contributions for this member
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const pendingContributions = contributions.filter(c => c.status === "pending");
    const rejectedContributions = contributions.filter(c => c.status === "rejected");

    // Calculate total to be deleted
    const totalDeleted = approvedContributions.reduce((sum, c) => sum + c.amount, 0);
    const deletedCount = contributions.length;

    // Delete all contributions
    for (const contribution of contributions) {
      await ctx.db.delete(contribution._id);
    }

    // Get all confirmed loan payments (these are preserved and add to totalContributed)
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);

    // New totalContributed = 0 (from contributions) + all loan payments (including interest)
    // This preserves the interest earned from loan repayments
    const newTotalContributed = totalLoanPayments;

    // Update member's totalContributed
    await ctx.db.patch(member._id, {
      totalContributed: newTotalContributed,
    });

    return {
      success: true,
      memberId: member._id,
      memberName: member.fullName,
      totalContributionsDeleted: totalDeleted,
      approvedCount: approvedContributions.length,
      pendingCount: pendingContributions.length,
      rejectedCount: rejectedContributions.length,
      totalDeletedRecords: deletedCount,
      totalLoanPaymentsPreserved: totalLoanPayments,
      loanPaymentsCount: memberPayments.length,
      newTotalContributed,
      message: `Deleted ${deletedCount} contributions (MWK ${totalDeleted.toLocaleString()}) for ${member.fullName}. Loan payments of MWK ${totalLoanPayments.toLocaleString()} preserved (principal + interest).`,
    };
  },
});

// Delete ALL contributions for a member while preserving ONLY loan PRINCIPAL (not interest)
// This protects the member's original contributions - only interest earned is reset
// New totalContributed = totalOutstandingLoanPrincipal (the loan amount they borrowed)
export const deleteAllContributionsPreservePrincipal = mutation({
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

    // If still no member found, fall back to finding any admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can delete contributions");
    }

    const member = await ctx.db.get(args.memberId);
    if (!member) throw new Error("Member not found");

    // Skip admin accounts
    if (member.role === "sudoAccountant") {
      throw new Error("Cannot delete contributions for admin accounts");
    }

    // Get all contributions for this member
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const pendingContributions = contributions.filter(c => c.status === "pending");
    const rejectedContributions = contributions.filter(c => c.status === "rejected");

    // Calculate total to be deleted
    const totalDeleted = approvedContributions.reduce((sum, c) => sum + c.amount, 0);
    const deletedCount = contributions.length;

    // Delete all contributions
    for (const contribution of contributions) {
      await ctx.db.delete(contribution._id);
    }

    // Get all active loans to calculate outstanding principal
    const memberLoans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
      .collect();

    const activeLoans = memberLoans.filter(l => l.status === "approved" || l.status === "pending");
    const totalOutstandingLoanPrincipal = activeLoans.reduce((sum, l) => sum + l.amount, 0);

    // Get all confirmed loan payments for reference
    const memberPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPayments = memberPayments.reduce((sum, p) => sum + p.amount, 0);
    const interestPreserved = totalLoanPayments - totalOutstandingLoanPrincipal;

    // New totalContributed = outstanding loan principal (member's "debt" to the group)
    // This preserves the original contributions in a way - the member essentially
    // "borrowed" their contributions through loans
    const newTotalContributed = totalOutstandingLoanPrincipal;

    // Update member's totalContributed
    await ctx.db.patch(member._id, {
      totalContributed: newTotalContributed,
    });

    return {
      success: true,
      memberId: member._id,
      memberName: member.fullName,
      totalContributionsDeleted: totalDeleted,
      approvedCount: approvedContributions.length,
      pendingCount: pendingContributions.length,
      rejectedCount: rejectedContributions.length,
      totalDeletedRecords: deletedCount,
      totalOutstandingLoanPrincipal,
      totalLoanPayments,
      interestReset: interestPreserved,
      loanPaymentsCount: memberPayments.length,
      activeLoansCount: activeLoans.length,
      newTotalContributed,
      message: `Deleted ${deletedCount} contributions (MWK ${totalDeleted.toLocaleString()}) for ${member.fullName}. Preserved loan principal of MWK ${totalOutstandingLoanPrincipal.toLocaleString()}. Interest of MWK ${interestPreserved.toLocaleString()} reset.`,
    };
  },
});


// ============================================
// SMART CONTRIBUTION SYSTEM
// ============================================

// Default monthly contribution amount
const DEFAULT_MONTHLY_CONTRIBUTION = 6000;

// Get missed months for a member (months they haven't contributed)
// FIXED: Only returns unpaid PAST months, NOT current month
// Current month is not automatically considered "missed" - user controls when to contribute to it
export const getMissedMonths = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Find member
    let member = null;
    const userId = await getAuthUserId(ctx);
    
    if (userId) {
      member = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    if (!member && args.email) {
      member = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!member) return { missedMonths: [], totalOwed: 0, creditBalance: 0 };

    // Get all approved contributions for this member
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedMonths = new Set(
      contributions.filter(c => c.status === "approved").map(c => c.month)
    );

    // Get contribution calendar settings
    const calendarSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    const creditBalance = calendarSettings?.creditBalance || 0;
    const defaultAmount = calendarSettings?.defaultAmount || DEFAULT_MONTHLY_CONTRIBUTION;

    // Calculate missed months (from member's joined date to current month - EXCLUDING current month)
    const now = new Date();
    const joinedDate = new Date(member.joinedAt);
    
    // Start from the month after joining
    let currentYear = joinedDate.getFullYear();
    let currentMonth = joinedDate.getMonth();
    
    const missedMonths: Array<{ month: string; amount: number; monthName: string }> = [];
    
    // IMPORTANT: Only check months UP TO (but not including) the current month
    // Current month is NOT automatically considered "missed" - user submits for it separately
    while (currentYear < now.getFullYear() || 
           (currentYear === now.getFullYear() && currentMonth < now.getMonth())) {
      const monthStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
      
      if (!approvedMonths.has(monthStr)) {
        missedMonths.push({
          month: monthStr,
          amount: defaultAmount,
          monthName: new Date(currentYear, currentMonth, 1).toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long' 
          })
        });
      }
      
      currentMonth++;
      if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
      }
    }

    // IMPORTANT: Current month is NOT included in missed months
    // The user has full control to submit for current month when they want
    // Even if they haven't contributed for current month, it's not marked as "missed"

    const totalOwed = missedMonths.reduce((sum, m) => sum + m.amount, 0);

    return {
      missedMonths,
      totalOwed,
      creditBalance,
      defaultAmount,
      canApplyCredit: creditBalance > 0,
    };
  },
});

// Get contribution summary for a member
export const getContributionSummary = query({
  args: { email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // Find member
    let member = null;
    const userId = await getAuthUserId(ctx);
    
    if (userId) {
      member = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    if (!member && args.email) {
      member = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!member) return null;

    // Get all approved contributions
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedContributions = contributions.filter(c => c.status === "approved");
    const pendingContributions = contributions.filter(c => c.status === "pending");

    // Get contribution calendar settings
    const calendarSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    const creditBalance = calendarSettings?.creditBalance || 0;
    const defaultAmount = calendarSettings?.defaultAmount || DEFAULT_MONTHLY_CONTRIBUTION;

    // Calculate total contributed by year
    const byYear: Record<number, number> = {};
    for (const c of approvedContributions) {
      byYear[c.year] = (byYear[c.year] || 0) + c.amount;
    }

    // Calculate total contributed by month
    const byMonth: Record<string, number> = {};
    for (const c of approvedContributions) {
      byMonth[c.month] = (byMonth[c.month] || 0) + c.amount;
    }

    // Get missed months count
    const now = new Date();
    const joinedDate = new Date(member.joinedAt);
    
    let totalMonths = 0;
    let currentYear = joinedDate.getFullYear();
    let currentMonth = joinedDate.getMonth();
    
    while (currentYear < now.getFullYear() || 
           (currentYear === now.getFullYear() && currentMonth < now.getMonth())) {
      totalMonths++;
      currentMonth++;
      if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
      }
    }
    totalMonths++;

    const contributedMonths = approvedContributions.length;
    const missedMonthsCount = Math.max(0, totalMonths - contributedMonths);

    return {
      memberId: member._id,
      totalContributed: member.totalContributed,
      creditBalance,
      defaultAmount,
      approvedContributionsCount: approvedContributions.length,
      pendingContributionsCount: pendingContributions.length,
      missedMonthsCount,
      contributedMonthsCount: contributedMonths,
      totalPossibleMonths: totalMonths,
      byYear,
      byMonth,
      lastContributionDate: member.joinedAt,
      lastUpdated: Date.now(),
    };
  },
});

// Smart contribution allocation mutation
// FIXED: Only allocates to unpaid PAST months, never automatically to current month
// User has full control to make separate contributions for current month
export const allocateContributionSmart = mutation({
  args: {
    email: v.optional(v.string()),
    amount: v.number(),
    description: v.optional(v.string()),
    proofOfPayment: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    // Find member
    let member = null;
    const userId = await getAuthUserId(ctx);
    
    if (userId) {
      member = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    if (!member && args.email) {
      member = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!member) throw new Error("Member not found. Please complete your profile first.");

    if (member.role === "sudoAccountant") {
      throw new Error("Admins cannot contribute. Only regular members can contribute.");
    }

    if (args.amount < 6000) {
      throw new Error("Minimum contribution is MWK 6,000");
    }

    // Get or create contribution calendar settings
    let calendarSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    if (!calendarSettings) {
      await ctx.db.insert("contributionCalendar", {
        memberId: member._id,
        defaultAmount: DEFAULT_MONTHLY_CONTRIBUTION,
        isAutoSubmitEnabled: false,
        preferredDayOfMonth: 1,
        creditBalance: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    } else {
      calendarSettings = await ctx.db.get(calendarSettings._id);
    }

    const defaultAmount = calendarSettings?.defaultAmount || DEFAULT_MONTHLY_CONTRIBUTION;
    const existingCredit = calendarSettings?.creditBalance || 0;

    // Get all approved contributions to find missed months
    const allContributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const approvedMonths = new Set(
      allContributions.filter(c => c.status === "approved").map(c => c.month)
    );

    // Find ONLY unpaid PAST months (oldest first)
    // IMPORTANT: Current month is NOT included - user controls when to contribute to it
    const now = new Date();
    const joinedDate = new Date(member.joinedAt);
    
    interface MissedMonth {
      month: string;
      amount: number;
    }
    
    const unpaidPastMonths: MissedMonth[] = [];
    
    let currentYear = joinedDate.getFullYear();
    let currentMonth = joinedDate.getMonth();
    
    // Only check months up to (but not including) the current month
    while (currentYear < now.getFullYear() || 
           (currentYear === now.getFullYear() && currentMonth < now.getMonth())) {
      const monthStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
      
      if (!approvedMonths.has(monthStr)) {
        unpaidPastMonths.push({ month: monthStr, amount: defaultAmount });
      }
      
      currentMonth++;
      if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
      }
    }

    // Calculate allocation
    // NEW RULES (after fix):
    // 1. Only unpaid PAST months are filled automatically
    // 2. Current month is NEVER automatically filled - user must submit separately
    // 3. Any remaining amount after covering unpaid past months becomes credit balance
    let remainingAmount = args.amount;
    const allocation: Array<{ month: string; amount: number; isBackPayment: boolean }> = [];
    let totalBackPayment = 0;
    let creditAdded = 0;

    // First, apply existing credit balance to oldest unpaid past months
    // Credit balance pays for full months only (exactly 6000 each)
    if (existingCredit > 0 && unpaidPastMonths.length > 0) {
      const creditMonthsToCover = Math.min(existingCredit / defaultAmount, unpaidPastMonths.length);
      
      for (let i = 0; i < unpaidPastMonths.length && i < creditMonthsToCover; i++) {
        const missed = unpaidPastMonths[i];
        allocation.push({ month: missed.month, amount: missed.amount, isBackPayment: true });
        totalBackPayment += missed.amount;
      }
    }

    // Calculate how much more is needed to cover unpaid past months with member's contribution
    const monthsCoveredByExistingCredit = Math.min(Math.floor(existingCredit / defaultAmount), unpaidPastMonths.length);
    const remainingUnpaidMonths = unpaidPastMonths.slice(monthsCoveredByExistingCredit);
    const totalNeededForUnpaidMonths = remainingUnpaidMonths.length * defaultAmount;

    // If member's contribution is enough to cover all remaining unpaid past months
    if (remainingAmount >= totalNeededForUnpaidMonths) {
      // Cover all remaining unpaid past months
      for (const missed of remainingUnpaidMonths) {
        allocation.push({ month: missed.month, amount: missed.amount, isBackPayment: true });
        totalBackPayment += missed.amount;
      }
      remainingAmount -= totalNeededForUnpaidMonths;
    } else {
      // Not enough to cover all unpaid past months - only cover what we can
      // Each month must be paid exactly 6000, no partial payments
      const monthsWeCanCover = Math.floor(remainingAmount / defaultAmount);
      for (let i = 0; i < monthsWeCanCover; i++) {
        const missed = remainingUnpaidMonths[i];
        allocation.push({ month: missed.month, amount: missed.amount, isBackPayment: true });
        totalBackPayment += missed.amount;
      }
      remainingAmount -= monthsWeCanCover * defaultAmount;
      // Any remaining amount less than 6000 becomes credit balance
      creditAdded += remainingAmount;
      remainingAmount = 0;
    }

    // IMPORTANT: NO automatic allocation to current month!
    // The user's contribution has been applied to unpaid past months only
    // Any remaining amount becomes credit balance for future use
    
    // Any remaining amount (less than 6000 or excess) becomes credit balance
    if (remainingAmount > 0) {
      creditAdded += remainingAmount;
    }

    // Create contributions only for unpaid past months
    const contributionsCreated: string[] = [];

    for (const alloc of allocation) {
      const existing = await ctx.db
        .query("contributions")
        .withIndex("by_member_month", (q) => 
          q.eq("memberId", member._id).eq("month", alloc.month)
        )
        .first();

      if (existing) {
        const newAmount = existing.amount + alloc.amount;
        await ctx.db.patch(existing._id, { amount: newAmount });
        contributionsCreated.push(`${alloc.month}: +${alloc.amount}`);
      } else {
        await ctx.db.insert("contributions", {
          memberId: member._id,
          amount: alloc.amount,
          description: alloc.isBackPayment 
            ? `Back payment for ${alloc.month}` 
            : args.description || `Contribution for ${alloc.month}`,
          month: alloc.month,
          year: parseInt(alloc.month.split("-")[0]),
          proofOfPayment: args.proofOfPayment,
          status: "pending",
          submittedAt: Date.now(),
          approvedAt: undefined,
          approvedBy: undefined,
        });
        contributionsCreated.push(`${alloc.month}: ${alloc.amount}`);
      }
    }

    // Update credit balance
    if (creditAdded > 0) {
      const newCreditBalance = (calendarSettings?.creditBalance || 0) + creditAdded;
      await ctx.db.patch(calendarSettings!._id, { 
        creditBalance: newCreditBalance,
        updatedAt: Date.now(),
      });
    }

    // NOTE: We do NOT update member's totalContributed here
    // Contributions are pending approval and should only affect the total
    // when an admin approves them (see approveContribution mutation)

    // Update last contribution date
    await ctx.db.patch(calendarSettings!._id, {
      lastContributionDate: Date.now(),
      updatedAt: Date.now(),
    });

    // Generate summary
    const backPaymentMonths = allocation.filter(a => a.isBackPayment).length;
    const summary = {
      totalAmount: args.amount,
      backPaymentMonths,
      backPaymentAmount: totalBackPayment,
      creditAdded,
      allocation: allocation.map(a => ({
        month: a.month,
        amount: a.amount,
        monthName: new Date(parseInt(a.month.split("-")[0]), parseInt(a.month.split("-")[1]) - 1, 1)
          .toLocaleDateString('en-US', { year: 'numeric', month: 'long' })
      })),
    };

    return {
      success: true,
      contributionsCreated: contributionsCreated.length,
      allocation: summary,
      message: `Successfully allocated MWK ${args.amount.toLocaleString()} to ${allocation.length} unpaid month(s). Current month not automatically covered - submit separately when ready.`,
    };
  },
});

// Use credit balance for a specific month
export const useCreditForMonth = mutation({
  args: {
    email: v.optional(v.string()),
    month: v.string(),
  },
  handler: async (ctx, args) => {
    let member = null;
    const userId = await getAuthUserId(ctx);
    
    if (userId) {
      member = await ctx.db
        .query("members")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
    }

    if (!member && args.email) {
      member = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    if (!member) throw new Error("Member not found");

    if (member.role === "sudoAccountant") {
      throw new Error("Admins cannot use credit balance");
    }

    const calendarSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    if (!calendarSettings || (calendarSettings.creditBalance || 0) <= 0) {
      throw new Error("No credit balance available");
    }

    const creditBalance = calendarSettings.creditBalance || 0;
    const defaultAmount = calendarSettings.defaultAmount || DEFAULT_MONTHLY_CONTRIBUTION;

    if (creditBalance < defaultAmount) {
      throw new Error(`Insufficient credit. You have MWK ${creditBalance.toLocaleString()} but need MWK ${defaultAmount.toLocaleString()}`);
    }

    const existingContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member_month", (q) => 
        q.eq("memberId", member._id).eq("month", args.month)
      )
      .first();

    if (existingContribution) {
      const newAmount = existingContribution.amount + defaultAmount;
      await ctx.db.patch(existingContribution._id, { amount: newAmount });
    } else {
      await ctx.db.insert("contributions", {
        memberId: member._id,
        amount: defaultAmount,
        description: `Credit balance payment for ${args.month}`,
        month: args.month,
        year: parseInt(args.month.split("-")[0]),
        proofOfPayment: undefined,
        status: "pending",
        submittedAt: Date.now(),
        approvedAt: undefined,
        approvedBy: undefined,
      });
    }

    await ctx.db.patch(calendarSettings._id, {
      creditBalance: creditBalance - defaultAmount,
      updatedAt: Date.now(),
    });

    // NOTE: We do NOT update member's totalContributed here
    // Credit contributions still need admin approval and should only affect the total
    // when an admin approves them (see approveContribution mutation)

    return {
      success: true,
      month: args.month,
      amount: defaultAmount,
      remainingCredit: creditBalance - defaultAmount,
    };
  },
});

// ============================================
// END SMART CONTRIBUTION SYSTEM
// ============================================

// ============================================
// REJECTED CONTRIBUTION CLEARING
// ============================================

// Delete a single rejected contribution (member can do this themselves)
export const deleteRejectedContribution = mutation({
  args: {
    contributionId: v.id("contributions"),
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

    const contribution = await ctx.db.get(args.contributionId);
    if (!contribution) throw new Error("Contribution not found");

    // Only allow deletion if it's the member's own contribution and it's rejected
    if (contribution.memberId !== member._id) {
      throw new Error("You can only delete your own contributions");
    }

    if (contribution.status !== "rejected") {
      throw new Error("Only rejected contributions can be deleted");
    }

    // Delete the contribution
    await ctx.db.delete(args.contributionId);

    return {
      success: true,
      contributionId: args.contributionId,
      amount: contribution.amount,
      month: contribution.month,
      message: `Deleted rejected contribution of MWK ${contribution.amount.toLocaleString()} for ${contribution.month}`,
    };
  },
});

// Clear all rejected contributions for the current member
export const clearAllRejectedContributions = mutation({
  args: {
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

    // Admins cannot clear contributions
    if (member.role === "sudoAccountant") {
      throw new Error("Admins cannot clear contributions");
    }

    // Get all rejected contributions for this member
    const allContributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const rejectedContributions = allContributions.filter(c => c.status === "rejected");

    if (rejectedContributions.length === 0) {
      return {
        success: true,
        deletedCount: 0,
        totalAmount: 0,
        message: "No rejected contributions to clear",
      };
    }

    // Calculate total amount to be deleted
    const totalAmount = rejectedContributions.reduce((sum, c) => sum + c.amount, 0);
    const deletedCount = rejectedContributions.length;

    // Delete all rejected contributions
    for (const contribution of rejectedContributions) {
      await ctx.db.delete(contribution._id);
    }

    return {
      success: true,
      deletedCount,
      totalAmount,
      message: `Cleared ${deletedCount} rejected contribution${deletedCount !== 1 ? 's' : ''} totaling MWK ${totalAmount.toLocaleString()}. You can now submit new contributions.`,
    };
  },
});

// Get count of rejected contributions for current member
export const getRejectedContributionsCount = query({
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

    if (!member) return { count: 0, totalAmount: 0 };

    // Get all rejected contributions for this member
    const allContributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .collect();

    const rejectedContributions = allContributions.filter(c => c.status === "rejected");
    const totalAmount = rejectedContributions.reduce((sum, c) => sum + c.amount, 0);

    return {
      count: rejectedContributions.length,
      totalAmount,
    };
  },
});

// ============================================
// CONTRIBUTION REVERSAL
// ============================================

// Reverse an approved contribution (admin only)
export const reverseContribution = mutation({
  args: {
    contributionId: v.id("contributions"),
    reason: v.string(),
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

    // If still no member found, fall back to finding any admin
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can reverse contributions");
    }

    const contribution = await ctx.db.get(args.contributionId);
    if (!contribution) throw new Error("Contribution not found");

    if (contribution.status !== "approved") {
      throw new Error("Can only reverse approved contributions");
    }

    if (contribution.reversed) {
      throw new Error("This contribution has already been reversed");
    }

    const member = await ctx.db.get(contribution.memberId);
    if (!member) throw new Error("Member not found");

    // Mark contribution as reversed
    await ctx.db.patch(args.contributionId, {
      reversed: true,
      reversedAt: Date.now(),
      reversedBy: currentMember._id,
      reversalReason: args.reason,
    });

    // Update member's totalContributed (subtract the contribution amount)
    await ctx.db.patch(member._id, {
      totalContributed: Math.max(0, member.totalContributed - contribution.amount),
    });

    // Log the reversal
    await ctx.db.insert("systemLogs", {
      actionType: "contribution_reversed",
      memberId: currentMember._id,
      memberName: currentMember.fullName,
      description: currentMember.fullName + " reversed contribution of MWK " + contribution.amount.toLocaleString() + " for " + member.fullName + " - Reason: " + args.reason,
      timestamp: Date.now(),
    });

    return {
      success: true,
      contributionId: args.contributionId,
      amount: contribution.amount,
      memberId: member._id,
      memberName: member.fullName,
      reason: args.reason,
      message: "Contribution reversed successfully. Member's total contributed has been updated.",
    };
  },
});

// Get all contributions excluding reversed ones (for reports)
export const getAllContributionsForReports = query({
  args: { email: v.optional(v.string()) },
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

    // Only admins can see all contributions
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view all contributions");
    }

    const contributions = await ctx.db.query("contributions").order("desc").collect();
    
    // Filter out reversed contributions
    const nonReversedContributions = contributions.filter(c => !c.reversed);
    
    // Batch fetch all member details to avoid N+1 queries
    const memberIds = [...new Set(nonReversedContributions.map(c => c.memberId))];
    const memberMap = new Map();
    for (const memberId of memberIds) {
      const m = await ctx.db.get(memberId);
      if (m) {
        memberMap.set(memberId, m);
      }
    }

    return nonReversedContributions.map(contribution => ({
      ...contribution,
      memberName: memberMap.get(contribution.memberId)?.fullName || "Unknown",
      memberUsername: memberMap.get(contribution.memberId)?.username || "Unknown",
    }));
  },
});
