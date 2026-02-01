import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Helper function to get days in a month
function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Helper function to get the valid deadline day for a given month
function getValidDeadlineDay(year: number, month: number, preferredDay: number): number {
  const daysInMonth = getDaysInMonth(year, month);
  return Math.min(preferredDay, daysInMonth);
}

// Helper function to calculate next contribution deadline based on actual contribution date
// If member contributed on day X, next contribution is due on LAST DAY of current month
// After the month ends, next contribution opens for following month
function getNextContributionDeadline(lastContributionDate: number | undefined): { nextDeadlineMonth: string; daysUntilDeadline: number; deadlineDate: number } {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  
  // Calculate last day of current month
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
  const deadlineTimestamp = lastDayOfMonth.getTime();
  
  // Calculate actual days remaining using timestamp difference
  const daysUntil = Math.ceil((deadlineTimestamp - now.getTime()) / (1000 * 60 * 60 * 24));
  
  // Next deadline month is the current month
  const nextDeadlineMonth = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  
  return {
    nextDeadlineMonth,
    daysUntilDeadline: Math.max(0, daysUntil),
    deadlineDate: deadlineTimestamp,
  };
}

// Get or create contribution calendar settings for the current member
export const getContributionCalendarSettings = query({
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

    if (!member) return null;

    // Admins cannot have contribution calendar settings
    if (member.role === "sudoAccountant") {
      return null;
    }

    const settings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    // Return default settings if none exist
    if (!settings) {
      return {
        memberId: member._id,
        defaultAmount: 5000,
        isAutoSubmitEnabled: true,
        preferredDayOfMonth: 1,
        hasSettings: false,
        creditBalance: 0,
        lastContributionDate: undefined,
      };
    }

    return {
      ...settings,
      creditBalance: settings.creditBalance ?? 0,
      hasSettings: true,
      lastContributionDate: settings.lastContributionDate ?? undefined,
    };
  },
});

// Update contribution calendar settings
export const updateContributionCalendarSettings = mutation({
  args: {
    email: v.optional(v.string()),
    defaultAmount: v.number(),
    isAutoSubmitEnabled: v.boolean(),
    preferredDayOfMonth: v.number(),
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

    // Admins cannot have contribution calendar settings
    if (member.role === "sudoAccountant") {
      throw new Error("Admins cannot configure contribution calendar");
    }

    // Validate amount
    if (args.defaultAmount < 100) {
      throw new Error("Minimum contribution amount is MWK 100");
    }

    // Validate day of month
    if (args.preferredDayOfMonth < 1 || args.preferredDayOfMonth > 28) {
      throw new Error("Preferred day must be between 1 and 28");
    }

    const existingSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    const now = Date.now();

    if (existingSettings) {
      // Update existing settings
      await ctx.db.patch(existingSettings._id, {
        defaultAmount: args.defaultAmount,
        isAutoSubmitEnabled: args.isAutoSubmitEnabled,
        preferredDayOfMonth: args.preferredDayOfMonth,
        updatedAt: now,
      });
      return { success: true, isUpdate: true };
    } else {
      // Create new settings
      await ctx.db.insert("contributionCalendar", {
        memberId: member._id,
        defaultAmount: args.defaultAmount,
        isAutoSubmitEnabled: args.isAutoSubmitEnabled,
        preferredDayOfMonth: args.preferredDayOfMonth,
        createdAt: now,
        updatedAt: now,
        lastContributionDate: undefined,
      });
      return { success: true, isUpdate: false };
    }
  },
});

// Submit a manual contribution (bypass automatic calendar)
export const submitManualContribution = mutation({
  args: {
    email: v.optional(v.string()),
    amount: v.number(),
    description: v.optional(v.string()),
    month: v.string(),
    proofOfPayment: v.optional(v.id("_storage")),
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

    // Admins cannot contribute
    if (member.role === "sudoAccountant") {
      throw new Error("Admins cannot contribute. Only regular members can contribute.");
    }

    // Validate amount
    if (args.amount < 100) {
      throw new Error("Minimum contribution amount is MWK 100");
    }

    // Check if contribution for this month already exists (prevent duplicates)
    const existingContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member_month", (q) => 
        q.eq("memberId", member._id).eq("month", args.month)
      )
      .first();

    if (existingContribution) {
      throw new Error("Contribution for this month already exists");
    }

    const year = parseInt(args.month.split("-")[0]);

    // Calculate next contribution deadline based on actual contribution date
    const now = Date.now();
    const { nextDeadlineMonth, daysUntilDeadline } = getNextContributionDeadline(now);

    // Manual contributions still need admin approval
    const inserted = await ctx.db.insert("contributions", {
      memberId: member._id,
      amount: args.amount,
      description: args.description || "Manual contribution",
      month: args.month,
      year,
      proofOfPayment: args.proofOfPayment,
      status: "pending",
      submittedAt: Date.now(),
      approvedAt: undefined,
      approvedBy: undefined,
    });

    // Update the member's last contribution date
    const memberSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();
    
    if (memberSettings) {
      await ctx.db.patch(memberSettings._id, {
        lastContributionDate: now,
      });
    } else {
      await ctx.db.insert("contributionCalendar", {
        memberId: member._id,
        defaultAmount: args.amount,
        isAutoSubmitEnabled: true,
        preferredDayOfMonth: 1,
        createdAt: now,
        updatedAt: now,
        lastContributionDate: now,
      });
    }

    // Send notification to member confirming submission
    await ctx.db.insert("notifications", {
      recipientId: member._id,
      recipientRole: undefined,
      type: "contributionSubmitted",
      title: "Contribution Submitted Successfully",
      message: `Your contribution of MWK ${args.amount.toLocaleString()} for ${args.month} has been submitted and is pending admin approval.`,
      data: JSON.stringify({
        contributionId: inserted,
        amount: args.amount,
        month: args.month,
        status: "pending",
        nextContributionMonth: nextDeadlineMonth,
        daysUntilDeadline: daysUntilDeadline,
      }),
      senderId: undefined,
      createdAt: Date.now(),
    });

    // Notify admins about new contribution
    await ctx.db.insert("notifications", {
      recipientId: undefined,
      recipientRole: "sudoAccountant",
      type: "contributionPendingApproval",
      title: `New Contribution Pending - ${member.fullName}`,
      message: `${member.fullName} (@${member.username}) has submitted a contribution of MWK ${args.amount.toLocaleString()} for ${args.month}.`,
      data: JSON.stringify({
        contributionId: inserted,
        memberId: member._id,
        amount: args.amount,
        month: args.month,
      }),
      senderId: member._id,
      createdAt: Date.now(),
    });

    return inserted;
  },
});

// Get contribution history for current member
export const getMyContributionHistory = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) return [];

    // Admins see empty contribution history
    if (member.role === "sudoAccountant") {
      return [];
    }

    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .order("desc")
      .collect();

    return contributions.map(c => ({
      id: c._id,
      amount: c.amount,
      month: c.month,
      year: c.year,
      status: c.status,
      description: c.description,
      submittedAt: c.submittedAt,
      approvedAt: c.approvedAt,
    }));
  },
});

// Check if there's an existing contribution for a specific month
export const checkContributionForMonth = query({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) return null;

    // Admins cannot contribute
    if (member.role === "sudoAccountant") {
      return null;
    }

    const existingContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member_month", (q) => 
        q.eq("memberId", member._id).eq("month", args.month)
      )
      .first();

    return existingContribution ? {
      hasContribution: true,
      contribution: {
        id: existingContribution._id,
        amount: existingContribution.amount,
        status: existingContribution.status,
        submittedAt: existingContribution.submittedAt,
      }
    } : {
      hasContribution: false,
      contribution: null
    };
  },
});

// Get all members' contribution calendar settings (admin only)
export const getAllMembersCalendarSettings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view all settings");
    }

    const members = await ctx.db.query("members").collect();
    const calendarSettings = await ctx.db.query("contributionCalendar").collect();

    const memberMap = new Map();
    for (const member of members) {
      memberMap.set(member._id, member);
    }

    const settingsByMember = new Map();
    for (const settings of calendarSettings) {
      settingsByMember.set(settings.memberId, settings);
    }

    return members
      .filter(m => m.role !== "sudoAccountant")
      .map(member => {
        const settings = settingsByMember.get(member._id);
        return {
          memberId: member._id,
          memberName: member.fullName,
          memberUsername: member.username,
          hasSettings: !!settings,
          defaultAmount: settings?.defaultAmount || 5000,
          isAutoSubmitEnabled: settings?.isAutoSubmitEnabled ?? true,
          preferredDayOfMonth: settings?.preferredDayOfMonth || 28,
          lastAutoSubmitAt: settings?.lastAutoSubmitAt,
          lastContributionDate: settings?.lastContributionDate,
        };
      });
  },
});

// Trigger auto-submit for all members with auto-submit enabled (admin only)
export const triggerAutoSubmitContributions = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const currentMember = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can trigger auto-submit");
    }

    const calendarSettings = await ctx.db.query("contributionCalendar").collect();
    const now = Date.now();
    const currentMonth = new Date(now);
    const monthString = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}`;
    const year = currentMonth.getFullYear();
    const today = currentMonth.getDate();

    const results: any[] = [];

    for (const settings of calendarSettings) {
      if (!settings.isAutoSubmitEnabled) continue;

      // Check if today is the preferred day or if we've passed it this month
      if (today < settings.preferredDayOfMonth) continue;

      // Get the member
      const member = await ctx.db.get(settings.memberId);
      if (!member) continue;

      // Check if already submitted for this month
      const existingContribution = await ctx.db
        .query("contributions")
        .withIndex("by_member_month", (q) => 
          q.eq("memberId", member._id).eq("month", monthString)
        )
        .first();

      if (existingContribution) {
        results.push({
          memberId: member._id,
          memberName: member.fullName,
          status: "skipped",
          reason: "Already submitted for this month",
        });
        continue;
      }

      // Calculate amount to submit (default amount minus credit balance)
      const defaultAmount = settings.defaultAmount || 6000;
      const creditBalance = settings.creditBalance || 0;
      const amountToSubmit = Math.max(defaultAmount - creditBalance, 100); // Minimum 100
      
      // Create auto-submitted contribution
      const insertedId = await ctx.db.insert("contributions", {
        memberId: member._id,
        amount: amountToSubmit,
        description: "Auto-submitted contribution",
        month: monthString,
        year,
        proofOfPayment: undefined,
        status: "pending",
        submittedAt: now,
        approvedAt: undefined,
        approvedBy: undefined,
      });

      // Update credit balance, last auto submit timestamp, and last contribution date
      const newCreditBalance = Math.max(0, creditBalance - (defaultAmount - amountToSubmit));
      await ctx.db.patch(settings._id, {
        lastAutoSubmitAt: now,
        creditBalance: newCreditBalance,
        lastContributionDate: now,
      });

      // Calculate next deadline for notification using the new helper function
      const { nextDeadlineMonth, daysUntilDeadline } = getNextContributionDeadline(now);

      // Send notification to member about auto-submitted contribution
      await ctx.db.insert("notifications", {
        recipientId: member._id,
        recipientRole: undefined,
        type: "contributionAutoSubmitted",
        title: "Auto Contribution Submitted",
        message: `An automatic contribution of MWK ${amountToSubmit.toLocaleString()} has been submitted for ${monthString}.${creditBalance > 0 ? ` MWK ${(creditBalance - newCreditBalance).toLocaleString()} from your credit balance was applied.` : ""} It is pending admin approval.`,
        data: JSON.stringify({
          contributionId: insertedId,
          amount: amountToSubmit,
          month: monthString,
          status: "pending",
          nextContributionMonth: nextDeadlineMonth,
          daysUntilDeadline: daysUntilDeadline,
          creditBalance: newCreditBalance,
        }),
        senderId: currentMember._id,
        createdAt: now,
      });

      results.push({
        memberId: member._id,
        memberName: member.fullName,
        status: "submitted",
        amount: amountToSubmit,
        month: monthString,
        creditApplied: creditBalance - newCreditBalance,
        newCreditBalance,
      });
    }

    return {
      success: true,
      processedCount: results.length,
      results,
    };
  },
});

// Calculate required contribution amount considering credit balance
export const getRequiredContributionAmount = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) return null;

    // Admins cannot contribute
    if (member.role === "sudoAccountant") {
      return null;
    }

    // Get member's settings
    const memberSettings = await ctx.db
      .query("contributionCalendar")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .first();

    const defaultAmount = memberSettings?.defaultAmount || 6000;
    const creditBalance = memberSettings?.creditBalance || 0;

    // Calculate required amount (default minus credit balance, minimum 6000)
    const requiredAmount = Math.max(defaultAmount - creditBalance, 6000);

    // Check if already has contribution for current month
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const existingContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member_month", (q) => 
        q.eq("memberId", member._id).eq("month", currentMonth)
      )
      .first();

    // Check if already has contribution for next month
    const nextMonth = `${now.getFullYear()}-${String(now.getMonth() + 2).padStart(2, '0')}`;
    const existingNextMonthContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member_month", (q) => 
        q.eq("memberId", member._id).eq("month", nextMonth)
      )
      .first();

    // Calculate next contribution deadline based on actual contribution date
    const { nextDeadlineMonth, daysUntilDeadline } = getNextContributionDeadline(memberSettings?.lastContributionDate);

    return {
      defaultAmount,
      creditBalance,
      requiredAmount,
      hasCurrentMonthContribution: !!existingContribution,
      hasNextMonthContribution: !!existingNextMonthContribution,
      currentMonthContribution: existingContribution ? {
        id: existingContribution._id,
        amount: existingContribution.amount,
        status: existingContribution.status,
      } : null,
      nextContributionMonth: nextDeadlineMonth,
      daysUntilDeadline,
    };
  },
});

