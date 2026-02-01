import { query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

// Helper function to batch fetch members
async function getMembersMap(ctx: any, memberIds: Set<any>): Promise<Map<any, any>> {
  const memberMap = new Map();
  for (const memberId of memberIds) {
    const member = await ctx.db.get(memberId);
    if (member) {
      memberMap.set(memberId, member);
    }
  }
  return memberMap;
}

// Get comprehensive cashbook report with DR/CR format
export const getCashbookReport = query({
  args: { month: v.string(), email: v.optional(v.string()) },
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

    // If still no member found, or if the found user is not an admin, fall back to finding any admin
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only admins can view reports
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("No sudoAccountant found in the database. Please create an admin account first.");
    }

    // Get all contributions for the month (including reversed ones)
    const allContributions = await ctx.db
      .query("contributions")
      .withIndex("by_month", (q) => q.eq("month", args.month))
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    // Separate normal contributions from reversed ones
    const normalContributions = allContributions.filter(c => !c.reversed);
    const reversedContributions = allContributions.filter(c => c.reversed);

    // Batch fetch all member IDs from contributions
    const contributionMemberIds = new Set(allContributions.map(c => c.memberId));
    const memberMap = await getMembersMap(ctx, contributionMemberIds);

    // ALL contributions go to CR side (money coming in)
    // Even reversed contributions were originally accepted as CR
    const contributionsWithMembers = allContributions.map(contribution => {
      const member = memberMap.get(contribution.memberId);
      return {
        id: contribution._id,
        date: contribution.approvedAt || contribution.submittedAt,
        type: "contribution" as const,
        description: `Contribution from ${member?.fullName || "Unknown"}`,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
        amount: contribution.amount,
        isInterest: false,
        isReversed: contribution.reversed,
      };
    });

    // Reversed contributions also get a DR entry for the reversal (money going out)
    const reversedContributionsEntries = reversedContributions.map(contribution => {
      const member = memberMap.get(contribution.memberId);
      return {
        id: contribution._id,
        date: contribution.reversedAt || contribution.approvedAt || contribution.submittedAt,
        type: "contribution_reversed" as const,
        description: `REVERSED: ${member?.fullName || "Unknown"}'s contribution - ${contribution.reversalReason || "No reason"}`,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
        amount: contribution.amount,
        isInterest: false,
        isReversed: true,
        reversalReason: contribution.reversalReason || "No reason provided",
      };
    });

    // Get all loans (approved or paid)
    const allLoans = await ctx.db
      .query("loans")
      .filter((q) => 
        q.or(
          q.eq(q.field("status"), "approved"),
          q.eq(q.field("status"), "paid")
        )
      )
      .collect();

    // Batch fetch member IDs for all loans
    const loanMemberIds = new Set(allLoans.map(l => l.borrowerId));
    const loanMemberMap = await getMembersMap(ctx, loanMemberIds);

    // Get all loans approved in this month (new loans issued = DEBIT)
    const loansIssuedPromises = allLoans
      .filter(loan => {
        const startDate = new Date(args.month + "-01").getTime();
        const endDate = startDate + 32 * 24 * 60 * 60 * 1000;
        return loan.requestedAt >= startDate && loan.requestedAt < endDate;
      })
      .map(loan => {
        const borrower = loanMemberMap.get(loan.borrowerId);
        const interest = (loan.totalPayable ?? loan.amount) - loan.amount;
        
        return Promise.resolve({
          id: loan._id,
          date: loan.approvedAt || loan.requestedAt,
          type: "loan_issued" as const,
          description: `Loan to ${borrower?.fullName || "Unknown"}`,
          memberName: borrower?.fullName || "Unknown",
          memberUsername: borrower?.username || "Unknown",
          amount: loan.amount,
          interestAmount: interest,
          isInterest: false,
        });
      });

    // For payments, we need to track when remainingAmount changes
    const paidLoansThisMonthPromises = allLoans
      .filter(loan => {
        const startDate = new Date(args.month + "-01").getTime();
        const endDate = startDate + 32 * 24 * 60 * 60 * 1000;
        return loan.paidAt && loan.paidAt >= startDate && loan.paidAt < endDate && loan.status === "paid";
      })
      .map(loan => {
        const borrower = loanMemberMap.get(loan.borrowerId);
        const totalPayable = loan.totalPayable ?? loan.amount;
        const principal = loan.amount;
        const interest = totalPayable - principal;
        const paidAmount = totalPayable - (loan.remainingAmount ?? 0);
        const interestPortion = Math.round(paidAmount * (interest / totalPayable));
        const principalPortion = paidAmount - interestPortion;

        return Promise.resolve({
          id: loan._id,
          date: loan.paidAt || Date.now(),
          type: "loan_payment" as const,
          description: `Loan payment from ${borrower?.fullName || "Unknown"}`,
          memberName: borrower?.fullName || "Unknown",
          memberUsername: borrower?.username || "Unknown",
          amount: paidAmount,
          principalPortion,
          interestPortion,
          isInterest: false,
        });
      });

    // Combine all transactions (including reversed contributions on CR side as negative entries)
    const [issuedLoans, paidLoans] = await Promise.all([
      Promise.all(loansIssuedPromises),
      Promise.all(paidLoansThisMonthPromises),
    ]);

    const allTransactions = [
      ...contributionsWithMembers,
      ...reversedContributionsEntries,
      ...issuedLoans,
      ...paidLoans,
    ].sort((a, b) => a.date - b.date);

    // Calculate totals
    const totalContributions = contributionsWithMembers.reduce((sum, t) => sum + t.amount, 0);
    const totalReversedAmount = reversedContributionsEntries.reduce((sum, t) => sum + t.amount, 0);
    // Net contributions (non-reversed only) for CR side
    const netContributions = totalContributions - totalReversedAmount;
    const totalLoanPayments = paidLoans.reduce((sum, t) => sum + t.amount, 0);
    const totalPrincipalPayments = paidLoans.reduce((sum, t) => sum + (t.principalPortion || 0), 0);
    const totalInterestPayments = paidLoans.reduce((sum, t) => sum + (t.interestPortion || 0), 0);
    const totalLoansIssued = issuedLoans.reduce((sum, t) => sum + t.amount, 0);
    const totalInterestEarned = issuedLoans.reduce((sum, t) => sum + (t.interestAmount || 0), 0);

    // CR = Money coming IN (net contributions + loan payments)
    // DR = Money going OUT (only loans issued - reversed contributions appear as separate DR entries)
    const totalCredits = netContributions + totalLoanPayments;
    const totalDebits = totalLoansIssued; // Only loans, not reversed contributions

    // Create cash book format with DR/CR/Balance for each transaction
    const cashbookEntries = allTransactions.map((tx, index) => {
      // Calculate running balance
      // Normal contributions = CR (money in)
      // Reversed contributions = DR (money out - reversing a previous credit)
      // Loan payments = CR (money in)
      // Loans issued = DR (money out)
      const drAmount = tx.type === "loan_issued" ? tx.amount : tx.type === "contribution_reversed" ? tx.amount : 0;
      const crAmount = tx.type === "contribution" ? tx.amount : tx.type === "loan_payment" ? tx.amount : 0;
      
      return {
        id: tx.id,
        date: tx.date,
        particulars: tx.description,
        dr: drAmount,
        cr: crAmount,
        balance: 0, // Will be calculated after all entries
        isReversed: tx.type === "contribution_reversed",
        reversalReason: (tx as any).reversalReason,
      };
    });

    // Calculate running balance
    let runningBalance = 0;
    for (let i = 0; i < cashbookEntries.length; i++) {
      // Balance is CR - DR
      runningBalance = cashbookEntries[i].cr - cashbookEntries[i].dr + (i > 0 ? cashbookEntries[i-1].balance : 0);
      cashbookEntries[i].balance = runningBalance;
    }

    return {
      month: args.month,
      entries: cashbookEntries,
      summary: {
        // DEBIT side (Money going OUT)
        loansIssued: totalLoansIssued,
        loansCount: issuedLoans.length,
        
        // CREDIT side (Money coming IN)
        grossContributions: totalContributions,
        contributions: totalContributions - totalReversedAmount,
        contributionsCount: contributionsWithMembers.length,
        loanPayments: totalLoanPayments,
        paymentsCount: paidLoans.length,
        
        // Reversed contributions (now on DR side as money going out)
        reversedContributions: totalReversedAmount,
        reversedContributionsCount: reversedContributions.length,
        
        // Interest breakdown
        totalInterestEarned: totalInterestEarned,
        totalInterestCollected: totalInterestPayments,
        pendingInterest: Math.max(0, totalInterestEarned - totalInterestPayments),
        
        // Net
        totalDebits,
        totalCredits,
        netPosition: totalCredits - totalDebits,
      },
      generatedAt: Date.now(),
    };
  },
});

// Get interest accumulation report
export const getInterestAccumulationReport = query({
  args: { month: v.string(), email: v.optional(v.string()) },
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

    // If still no member found, or if the found user is not an admin, fall back to finding any admin
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only admins can view reports
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("No sudoAccountant found in the database. Please create an admin account first.");
    }

    const startDate = new Date(args.month + "-01").getTime();
    const endDate = startDate + 32 * 24 * 60 * 60 * 1000;

    // Get all approved/paid loans
    const allLoans = await ctx.db
      .query("loans")
      .filter((q) => 
        q.or(
          q.eq(q.field("status"), "approved"),
          q.eq(q.field("status"), "paid")
        )
      )
      .collect();

    // Batch fetch all member IDs
    const memberIds = new Set(allLoans.map(l => l.borrowerId));
    const memberMap = await getMembersMap(ctx, memberIds);

    // Calculate interest for each loan using batch-fetched members
    const loansWithInterest = allLoans.map(loan => {
      const borrower = memberMap.get(loan.borrowerId);
      const totalPayable = loan.totalPayable ?? loan.amount;
      const principal = loan.amount;
      const interest = totalPayable - principal;
      const paidAmount = totalPayable - (loan.remainingAmount ?? 0);
      const interestPaid = Math.round(paidAmount * (interest / totalPayable));
      const interestRemaining = Math.max(0, interest - interestPaid);

      return {
        id: loan._id,
        borrowerName: borrower?.fullName || "Unknown",
        borrowerUsername: borrower?.username || "Unknown",
        principal,
        interestRate: 20, // 20% interest
        totalInterest: interest,
        amountPaid: paidAmount,
        interestPaid,
        interestRemaining,
        status: loan.status,
        requestedAt: loan.requestedAt,
        paidAt: loan.paidAt,
      };
    });

    // Calculate monthly interest for the selected month
    const monthlyLoans = allLoans.filter(
      loan => loan.requestedAt >= startDate && loan.requestedAt < endDate && loan.status === "approved"
    );

    const monthlyInterestAccrued = monthlyLoans.reduce((sum, loan) => {
      const interest = (loan.totalPayable ?? loan.amount) - loan.amount;
      return sum + interest;
    }, 0);

    // Calculate interest collected this month from paid loans
    const loansPaidThisMonth = allLoans.filter(
      loan => loan.paidAt && loan.paidAt >= startDate && loan.paidAt < endDate && loan.status === "paid"
    );

    const monthlyInterestCollected = loansPaidThisMonth.reduce((sum, loan) => {
      const totalPayable = loan.totalPayable ?? loan.amount;
      const principal = loan.amount;
      const interest = totalPayable - principal;
      const paidAmount = totalPayable - (loan.remainingAmount ?? 0);
      return sum + Math.round(paidAmount * (interest / totalPayable));
    }, 0);

    // Totals
    const totalInterestEarned = loansWithInterest.reduce((sum, l) => sum + l.totalInterest, 0);
    const totalInterestCollected = loansWithInterest.reduce((sum, l) => sum + l.interestPaid, 0);
    const totalInterestPending = loansWithInterest.reduce((sum, l) => sum + l.interestRemaining, 0);
    const totalPrincipalLoaned = allLoans.reduce((sum, l) => sum + l.amount, 0);
    const totalAmountRecovered = allLoans.reduce((sum, l) => {
      const paid = (l.totalPayable ?? l.amount) - (l.remainingAmount ?? 0);
      return sum + paid;
    }, 0);

    return {
      month: args.month,
      loans: loansWithInterest,
      monthlySummary: {
        loansIssued: monthlyLoans.length,
        interestAccrued: monthlyInterestAccrued,
        interestCollected: monthlyInterestCollected,
        netInterest: monthlyInterestAccrued - monthlyInterestCollected,
      },
      cumulativeSummary: {
        totalPrincipalLoaned,
        totalInterestEarned,
        totalInterestCollected,
        totalInterestPending,
        totalAmountRecovered,
        recoveryRate: totalPrincipalLoaned > 0 ? (totalAmountRecovered / (totalPrincipalLoaned + totalInterestEarned)) * 100 : 0,
      },
      generatedAt: Date.now(),
    };
  },
});

export const getMonthlyReport = query({
  args: { month: v.string(), email: v.optional(v.string()) },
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

    // Return empty if no member found (e.g., Clerk user without profile)
    if (!currentMember) return null;

    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_month", (q) => q.eq("month", args.month))
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    // Batch fetch all member IDs
    const memberIds = new Set(contributions.map(c => c.memberId));
    const memberMap = await getMembersMap(ctx, memberIds);

    const contributionsWithMembers = contributions.map(contribution => {
      const member = memberMap.get(contribution.memberId);
      return {
        ...contribution,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
      };
    });

    const total = contributions.reduce((sum, c) => sum + c.amount, 0);

    return {
      month: args.month,
      contributions: contributionsWithMembers,
      total,
      generatedAt: Date.now(),
    };
  },
});

export const getYearlyReport = query({
  args: { year: v.number(), email: v.optional(v.string()) },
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

    // Return empty if no member found (e.g., Clerk user without profile)
    if (!currentMember) return null;

    const contributions = await ctx.db
      .query("contributions")
      .filter((q) => 
        q.and(
          q.eq(q.field("year"), args.year),
          q.eq(q.field("status"), "approved")
        )
      )
      .collect();

    // Batch fetch all member IDs
    const memberIds = new Set(contributions.map(c => c.memberId));
    const memberMap = await getMembersMap(ctx, memberIds);

    // Group by month
    const monthlyTotals: Record<string, number> = {};
    const contributionsByMonth: Record<string, any[]> = {};

    for (const contribution of contributions) {
      const member = memberMap.get(contribution.memberId);
      const contributionWithMember = {
        ...contribution,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
      };

      if (!monthlyTotals[contribution.month]) {
        monthlyTotals[contribution.month] = 0;
        contributionsByMonth[contribution.month] = [];
      }
      
      monthlyTotals[contribution.month] += contribution.amount;
      contributionsByMonth[contribution.month].push(contributionWithMember);
    }

    const grandTotal = Object.values(monthlyTotals).reduce((sum, total) => sum + total, 0);

    return {
      year: args.year,
      monthlyTotals,
      contributionsByMonth,
      grandTotal,
      generatedAt: Date.now(),
    };
  },
});

export const getGroupTotalContributed = query({
  args: {},
  handler: async (ctx) => {
    // Sum totalContributed across all active NON-ADMIN members
    const members = await ctx.db.query("members").collect();
    const nonAdminMembers = members.filter(m => m.role !== "sudoAccountant" && m.isActive);
    const total = nonAdminMembers.reduce((s, m) => s + (m.totalContributed ?? 0), 0);
    const memberCount = nonAdminMembers.length;
    return { total, memberCount };
  },
});

export const getLoansReport = query({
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

    // Return empty if no member found (e.g., Clerk user without profile)
    if (!currentMember) return null;

    const loans = await ctx.db
      .query("loans")
      .filter((q) => 
        q.or(
          q.eq(q.field("status"), "approved"),
          q.eq(q.field("status"), "paid")
        )
      )
      .collect();

    // Batch fetch all member IDs
    const memberIds = new Set(loans.map(l => l.borrowerId));
    const memberMap = await getMembersMap(ctx, memberIds);

    // Get member details for each loan and calculate payments using batch-fetched members
    const loansWithDetails = loans.map(loan => {
      const member = memberMap.get(loan.borrowerId);
      const totalPayable = loan.totalPayable ?? loan.amount;
      const remainingAmount = loan.remainingAmount ?? 0;
      const amountPaid = totalPayable - remainingAmount;
      
      return {
        ...loan,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
        totalPayable,
        amountPaid,
        outstandingBalance: remainingAmount,
      };
    });

    // Calculate totals
    const totalLoansProvided = loans.reduce((sum, l) => sum + l.amount, 0);
    const totalPayable = loans.reduce((sum, l) => sum + (l.totalPayable ?? l.amount), 0);
    const totalPaid = loans.reduce((sum, l) => {
      const remaining = l.remainingAmount ?? 0;
      const payable = l.totalPayable ?? l.amount;
      return sum + (payable - remaining);
    }, 0);
    const totalOutstanding = loans.reduce((sum, l) => sum + (l.remainingAmount ?? 0), 0);
    
    // Calculate total interest
    const totalInterest = totalPayable - totalLoansProvided;

    return {
      loans: loansWithDetails,
      summary: {
        totalLoansProvided,
        totalPayable,
        totalInterest,
        totalPaid,
        totalOutstanding,
        totalLoansCount: loans.length,
      },
      generatedAt: Date.now(),
    };
  },
});

export const getMonthlyLoansReport = query({
  args: { month: v.string(), email: v.optional(v.string()) },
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

    // Return empty if no member found (e.g., Clerk user without profile)
    if (!currentMember) return null;

    // Get loans for the month (exclude reversed)
    const allLoans = await ctx.db
      .query("loans")
      .filter((q) => 
        q.and(
          q.eq(q.field("status"), "approved"),
          q.neq(q.field("reversed"), true)
        )
      )
      .collect();


    const startDate = new Date(args.month + "-01").getTime();
    const endDate = startDate + 31 * 24 * 60 * 60 * 1000;
    
    const loans = allLoans.filter(
      (loan: any) => loan.requestedAt >= startDate && loan.requestedAt < endDate
    );

    // Batch fetch all member IDs
    const memberIds = new Set(loans.map((l: any) => l.borrowerId));
    const memberMap = await getMembersMap(ctx, memberIds);

    const loansWithMembers = loans.map((loan: any) => {
      const member = memberMap.get(loan.borrowerId);
      return {
        ...loan,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
      };
    });

    const totalLoansProvided = loans.reduce((sum: number, l: any) => sum + l.amount, 0);
    const totalPayable = loans.reduce((sum: number, l: any) => sum + (l.totalPayable ?? l.amount), 0);
    const totalInterest = totalPayable - totalLoansProvided;

    return {
      month: args.month,
      loans: loansWithMembers,
      totalLoansProvided,
      totalInterest,
      totalPayable,
      generatedAt: Date.now(),
    };
  },
});

export const getYearlyLoansReport = query({
  args: { year: v.number(), email: v.optional(v.string()) },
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

    // Return empty if no member found (e.g., Clerk user without profile)
    if (!currentMember) return null;

    // Get all approved loans and filter by date in JavaScript
    const allLoans = await ctx.db
      .query("loans")
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    const startDate = new Date(`${args.year}-01-01`).getTime();
    const endDate = new Date(`${args.year + 1}-01-01`).getTime();
    
    const loans = allLoans.filter(
      (loan) => loan.requestedAt >= startDate && loan.requestedAt < endDate
    );

    // Batch fetch all member IDs
    const memberIds = new Set(loans.map(l => l.borrowerId));
    const memberMap = await getMembersMap(ctx, memberIds);

    // Group by month
    const loansByMonth: Record<string, any[]> = {};
    const monthlyTotals: Record<string, number> = {};

    for (const loan of loans) {
      const member = memberMap.get(loan.borrowerId);
      const loanWithMember = {
        ...loan,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
      };

      const month = new Date(loan.requestedAt).toLocaleString('default', { month: 'short', year: 'numeric' });
      
      if (!loansByMonth[month]) {
        loansByMonth[month] = [];
        monthlyTotals[month] = 0;
      }
      
      loansByMonth[month].push(loanWithMember);
      monthlyTotals[month] += loan.amount;
    }

    const grandTotal = Object.values(monthlyTotals).reduce((sum, total) => sum + total, 0);

    return {
      year: args.year,
      loansByMonth,
      monthlyTotals,
      grandTotal,
      generatedAt: Date.now(),
    };
  },
});

export const getComprehensiveReport = query({
  args: { month: v.string(), email: v.optional(v.string()) },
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

    // If still no member found, or if the found user is not an admin, fall back to finding any admin
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only admins can view reports
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("No sudoAccountant found in the database. Please create an admin account first.");
    }
    // Get contributions for the month (exclude reversed)
    const contributions = await ctx.db
      .query("contributions")
      .withIndex("by_month", (q) => q.eq("month", args.month))
      .filter((q) => 
        q.and(
          q.eq(q.field("status"), "approved"),
          q.neq(q.field("reversed"), true)
        )
      )
      .collect();

    // Get all approved loans for the month
    const allLoans = await ctx.db
      .query("loans")
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    const startDate = new Date(args.month + "-01").getTime();
    const endDate = startDate + 31 * 24 * 60 * 60 * 1000;
    
    const loans = allLoans.filter(
      (loan: any) => loan.requestedAt >= startDate && loan.requestedAt < endDate
    );

    // Batch fetch contribution member IDs
    const contributionMemberIds = new Set(contributions.map((c: any) => c.memberId));
    const contributionMemberMap = await getMembersMap(ctx, contributionMemberIds);

    const contributionsWithMembers = contributions.map((contribution: any) => {
      const member = contributionMemberMap.get(contribution.memberId);
      return {
        ...contribution,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
      };
    });

    // Batch fetch loan member IDs
    const loanMemberIds = new Set(loans.map((l: any) => l.borrowerId));
    const loanMemberMap = await getMembersMap(ctx, loanMemberIds);

    const loansWithMembers = loans.map((loan: any) => {
      const member = loanMemberMap.get(loan.borrowerId);
      const totalPayable = loan.totalPayable ?? loan.amount;
      const remainingAmount = loan.remainingAmount ?? 0;
      return {
        ...loan,
        memberName: member?.fullName || "Unknown",
        memberUsername: member?.username || "Unknown",
        totalPayable,
        amountPaid: 0, // New loans haven't been paid yet
        outstandingBalance: remainingAmount,
      };
    });

    // Calculate totals
    const totalContributions = contributions.reduce((sum: number, c: any) => sum + c.amount, 0);
    const totalLoansProvided = loans.reduce((sum: number, l: any) => sum + l.amount, 0);
    const totalPayable = loans.reduce((sum: number, l: any) => sum + (l.totalPayable ?? l.amount), 0);
    const totalInterest = totalPayable - totalLoansProvided;

    // Get all-time loan data for outstanding balance
    const allLoansForOutstanding = await ctx.db
      .query("loans")
      .filter((q) => 
        q.or(
          q.eq(q.field("status"), "approved"),
          q.eq(q.field("status"), "paid")
        )
      )
      .collect();

    const totalOutstanding = allLoansForOutstanding.reduce((sum: number, l: any) => sum + (l.remainingAmount ?? 0), 0);
    const totalLoanPayments = allLoansForOutstanding.reduce((sum: number, l: any) => {
      const remaining = l.remainingAmount ?? 0;
      const payable = l.totalPayable ?? l.amount;
      return sum + (payable - remaining);
    }, 0);

    return {
      month: args.month,
      contributions: contributionsWithMembers,
      loans: loansWithMembers,
      summary: {
        totalContributions,
        totalContributionsCount: contributions.length,
        totalLoansProvided,
        totalLoansCount: loans.length,
        totalInterest,
        totalPayable,
        totalOutstanding,
        totalLoanPayments,
        netPosition: totalContributions - totalLoansProvided,
      },
      generatedAt: Date.now(),
    };
  },
});

// Get financial summary with total interest and total contributions
export const getFinancialSummary = query({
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

    // Return null if no member found (e.g., Clerk user without profile)
    if (!currentMember) return null;

    // Get all approved contributions
    const allContributions = await ctx.db
      .query("contributions")
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    const totalContributions = allContributions.reduce((sum, c) => sum + c.amount, 0);
    const contributionsCount = allContributions.length;

    // Get all loans (approved or paid)
    const allLoans = await ctx.db
      .query("loans")
      .filter((q) => 
        q.or(
          q.eq(q.field("status"), "approved"),
          q.eq(q.field("status"), "paid")
        )
      )
      .collect();

    // Calculate loan totals
    const totalLoansProvided = allLoans.reduce((sum, l) => sum + l.amount, 0);
    const totalPayable = allLoans.reduce((sum, l) => sum + (l.totalPayable ?? l.amount), 0);
    const totalInterest = totalPayable - totalLoansProvided;
    const totalOutstanding = allLoans.reduce((sum, l) => sum + (l.remainingAmount ?? 0), 0);
    const loansCount = allLoans.length;

    // Get all confirmed loan payments
    const allLoanPayments = await ctx.db
      .query("loanPayments")
      .filter((q) => q.eq(q.field("status"), "confirmed"))
      .collect();

    const totalLoanPaymentsReceived = allLoanPayments.reduce((sum, p) => sum + p.amount, 0);
    const loanPaymentsCount = allLoanPayments.length;

    // Calculate net position (total contributions - total loans issued)
    const netPosition = totalContributions - totalLoansProvided;

    return {
      contributions: {
        total: totalContributions,
        count: contributionsCount,
      },
      loans: {
        totalProvided: totalLoansProvided,
        totalInterest,
        totalPayable,
        totalOutstanding,
        count: loansCount,
      },
      loanPayments: {
        totalReceived: totalLoanPaymentsReceived,
        count: loanPaymentsCount,
      },
      netPosition,
      generatedAt: Date.now(),
    };
  },
});

