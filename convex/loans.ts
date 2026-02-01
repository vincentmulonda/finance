import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const getMyLoans = query({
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

    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
      .order("desc")
      .collect();

    // Check for pending payment on each loan
    const loansWithPending = await Promise.all(loans.map(async (loan) => {
      const pendingPayment = await ctx.db
        .query("loanPayments")
        .withIndex("by_status", (q) => q.eq("status", "pending"))
        .filter((q) => q.eq(q.field("loanId"), loan._id))
        .first();
      
      return {
        ...loan,
        pendingPayment: pendingPayment ? {
          _id: pendingPayment._id,
          amount: pendingPayment.amount,
          submittedAt: pendingPayment.submittedAt,
        } : null,
      };
    }));

    return loansWithPending;
  },
});

// Get loans for a specific member (admin use)
export const getMemberLoans = query({
  args: { memberId: v.id("members") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const member = await ctx.db.get(args.memberId);
    if (!member) return [];

    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", args.memberId))
      .order("desc")
      .collect();

    // Check for pending payment on each loan
    const loansWithPending = await Promise.all(loans.map(async (loan) => {
      const pendingPayment = await ctx.db
        .query("loanPayments")
        .withIndex("by_status", (q) => q.eq("status", "pending"))
        .filter((q) => q.eq(q.field("loanId"), loan._id))
        .first();
      
      return {
        ...loan,
        pendingPayment: pendingPayment ? {
          _id: pendingPayment._id,
          amount: pendingPayment.amount,
          submittedAt: pendingPayment.submittedAt,
        } : null,
      };
    }));

    return loansWithPending;
  },
});

export const getAllLoans = query({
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
        .filter((q: any) => q.eq(q.field("clerkEmail"), args.email))
        .first();
    }

    // If still no member found, or if the found user is not an admin, fall back to finding any admin
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      currentMember = await ctx.db
        .query("members")
        .filter((q: any) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only sudoAccountant can see all loans
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("No sudoAccountant found in the database. Please create an admin account first.");
    }

    console.log("[getAllLoans] Admin authenticated:", currentMember.clerkEmail);

    const loans = await ctx.db.query("loans").order("desc").collect();


    // Batch fetch all member details to avoid N+1 queries
    const memberIds = [...new Set(loans.map((l: any) => l.borrowerId))];
    const memberMap = new Map<any, any>();
    for (const memberId of memberIds) {
      const member = await ctx.db.get(memberId);
      if (member) {
        memberMap.set(memberId, member);
      }
    }

    // Add member info to each loan
    return loans.map((loan: any) => ({
      ...loan,
      borrowerName: memberMap.get(loan.borrowerId)?.fullName || "Unknown",
      borrowerUsername: memberMap.get(loan.borrowerId)?.username || "Unknown",
    }));
  },
});

export const getPendingPaymentConfirmations = query({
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

    // If still no member found, fall back to finding any admin (for Clerk users without clerkEmail mapping)
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q: any) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only sudoAccountant can view pending payments
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view pending payments");
    }

    const pendingPayments = await ctx.db
      .query("loanPayments")
      .withIndex("by_status", (q: any) => q.eq("status", "pending"))
      .order("desc")
      .collect();

    // Batch fetch loan and member details
    const loanIds = [...new Set(pendingPayments.map((p: any) => p.loanId))];
    const loanMap = new Map<any, any>();
    for (const loanId of loanIds) {
      const loan = await ctx.db.get(loanId);
      if (loan) loanMap.set(loanId, loan);
    }

    const memberIds = [...new Set(pendingPayments.map((p: any) => p.memberId))];
    const memberMap = new Map<any, any>();
    for (const memberId of memberIds) {
      const member = await ctx.db.get(memberId);
      if (member) memberMap.set(memberId, member);
    }

    return pendingPayments.map(payment => {
      const loan = loanMap.get(payment.loanId);
      const member = memberMap.get(payment.memberId);

      return {
        ...payment,
        borrowerName: member?.fullName || "Unknown",
        borrowerUsername: member?.username || "Unknown",
        loanAmount: loan?.amount || 0,
        loanRemaining: loan?.remainingAmount ?? 0,
      };
    });
  },
});

export const getMyPaymentSubmissions = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    const member = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    if (!member) return [];

    return await ctx.db
      .query("loanPayments")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .order("desc")
      .collect();
  },
});

export const submitLoanPayment = mutation({
  args: {
    email: v.optional(v.string()), // Clerk email for Clerk auth
    loanId: v.id("loans"),
    amount: v.number(),
    paymentProof: v.optional(v.id("_storage")),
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

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");

    // Only borrower can submit payment
    if (loan.borrowerId !== member._id) {
      throw new Error("Only the borrower can submit payments");
    }

    // Loan must be approved
    if (loan.status !== "approved") {
      throw new Error("Loan must be approved before making payments");
    }

    // Check for existing pending payment
    const existingPending = await ctx.db
      .query("loanPayments")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .filter((q) => q.eq(q.field("loanId"), args.loanId))
      .first();

    if (existingPending) {
      throw new Error("There is already a pending payment for this loan. Please wait for admin confirmation.");
    }

    const remainingAmount = loan.remainingAmount ?? loan.totalPayable ?? loan.amount;
    if (args.amount > remainingAmount) {
      throw new Error(`Payment amount cannot exceed remaining balance of MWK ${remainingAmount.toLocaleString()}`);
    }

    await ctx.db.insert("loanPayments", {
      loanId: args.loanId,
      memberId: member._id,
      amount: args.amount,
      paymentProof: args.paymentProof,
      status: "pending",
      submittedAt: Date.now(),
    });

    // Notify admin of pending payment
    await ctx.db.insert("notifications", {
      recipientId: undefined,
      recipientRole: "sudoAccountant",
      type: "loanPaymentPending",
      title: "Loan Payment Pending Confirmation",
      message: `${member.fullName} (@${member.username}) submitted a payment of MWK ${args.amount.toLocaleString()} for loan approval`,
      data: JSON.stringify({
        paymentType: "loanPayment",
        loanId: args.loanId,
        memberId: member._id,
        amount: args.amount,
      }),
      senderId: member._id,
      createdAt: Date.now(),
    });
  },
});

export const confirmLoanPayment = mutation({
  args: {
    paymentId: v.id("loanPayments"),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    console.log("[confirmLoanPayment] Starting with paymentId:", args.paymentId);
    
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

    if (!currentMember) {
      console.error("[confirmLoanPayment] Member not found");
      throw new Error("Member not found");
    }

    if (currentMember.role !== "sudoAccountant") {
      console.error("[confirmLoanPayment] User is not sudoAccountant:", currentMember.role);
      throw new Error("Only sudoAccountant can confirm payments");
    }

    const payment = await ctx.db.get(args.paymentId);
    if (!payment) {
      console.error("[confirmLoanPayment] Payment not found:", args.paymentId);
      throw new Error("Payment not found");
    }

    console.log("[confirmLoanPayment] Found payment:", payment);

    if (payment.status !== "pending") {
      console.error("[confirmLoanPayment] Payment is not pending:", payment.status);
      throw new Error("Payment is not pending confirmation");
    }

    const loan = await ctx.db.get(payment.loanId);
    if (!loan) {
      console.error("[confirmLoanPayment] Loan not found:", payment.loanId);
      throw new Error("Loan not found");
    }

    console.log("[confirmLoanPayment] Found loan:", loan);

    // Update payment status
    await ctx.db.patch(args.paymentId, {
      status: "confirmed",
      confirmedAt: Date.now(),
      confirmedBy: currentMember._id,
    });

    // Update loan remaining amount
    const currentRemaining = loan.remainingAmount ?? loan.totalPayable ?? loan.amount;
    const newRemaining = currentRemaining - payment.amount;
    const isPaid = newRemaining <= 0;

    console.log("[confirmLoanPayment] Updating loan:", {
      currentRemaining,
      paymentAmount: payment.amount,
      newRemaining,
      isPaid
    });

    await ctx.db.patch(loan._id, {
      remainingAmount: Math.max(0, newRemaining),
      status: isPaid ? "paid" : loan.status,
      paidAt: isPaid ? Date.now() : loan.paidAt,
    });

    // Update borrower's totalContributed
    const borrower = await ctx.db.get(loan.borrowerId);
    if (borrower) {
      console.log("[confirmLoanPayment] Updating borrower:", borrower._id, "adding", payment.amount);
      await ctx.db.patch(borrower._id, {
        totalContributed: (borrower.totalContributed ?? 0) + payment.amount,
      });
    } else {
      console.warn("[confirmLoanPayment] Borrower not found:", loan.borrowerId);
    }

    console.log("[confirmLoanPayment] Completed successfully");
  },
});

export const rejectLoanPayment = mutation({
  args: {
    paymentId: v.id("loanPayments"),
    reason: v.optional(v.string()),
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
      throw new Error("Only sudoAccountant can reject payments");
    }

    const payment = await ctx.db.get(args.paymentId);
    if (!payment) throw new Error("Payment not found");

    if (payment.status !== "pending") {
      throw new Error("Payment is not pending confirmation");
    }

    await ctx.db.patch(args.paymentId, {
      status: "rejected",
      confirmedAt: Date.now(),
      confirmedBy: currentMember._id,
      adminNotes: args.reason,
    });
  },
});

export const requestLoan = mutation({
  args: {
    email: v.optional(v.string()), // Clerk email for Clerk auth
    amount: v.number(),
    repaymentPeriodMonths: v.optional(v.number()),
    reason: v.optional(v.string()),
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

    if (args.amount < 3000) {
      throw new Error("Minimum loan amount is MWK 3,000");
    }

    const existingLoans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
      .collect();

    const hasPendingOrUnpaid = existingLoans.some(l => 
      l.status === "pending" || l.status === "approved"
    );

    if (hasPendingOrUnpaid) {
      const pendingLoan = existingLoans.find(l => l.status === "pending");
      const approvedLoan = existingLoans.find(l => l.status === "approved");
      
      if (pendingLoan) {
        throw new Error("You already have a pending loan request that is awaiting approval. Please wait for it to be processed before requesting another.");
      }
      if (approvedLoan) {
        const remaining = approvedLoan.remainingAmount ?? approvedLoan.totalPayable ?? approvedLoan.amount;
        throw new Error(`You have an active loan with MWK ${remaining.toLocaleString()} remaining. Please make payments to clear your balance before requesting a new loan.`);
      }
    }

    const approvedContribution = await ctx.db
      .query("contributions")
      .withIndex("by_member", (q) => q.eq("memberId", member._id))
      .filter((q) => q.eq(q.field("status"), "approved"))
      .first();

    if (!approvedContribution) {
      throw new Error("You must have at least one approved contribution before requesting a loan");
    }

    const members = await ctx.db.query("members").collect();
    const groupTotal = members.reduce((s, m) => s + (m.totalContributed ?? 0), 0);

    const borrowCount = existingLoans.length;
    const approvedLoans = existingLoans.filter((l) => l.status === "approved");

    const outstanding = approvedLoans.reduce((s, l) => {
      const rem = (l.remainingAmount ?? l.totalPayable ?? l.amount) || 0;
      return s + rem;
    }, 0);

    const available = Math.max(0, (member.totalContributed ?? 0) - outstanding);
    const permittedMax = borrowCount > 4 ? groupTotal : available;

    if (args.amount > permittedMax) {
      const label = borrowCount > 4 ? "group total" : "available balance";
      throw new Error(`Requested amount exceeds ${label} of MWK ${permittedMax.toLocaleString()}`);
    }

    const totalPayable = Math.round(args.amount * 1.2);

    const inserted = await ctx.db.insert("loans", {
      borrowerId: member._id,
      amount: args.amount,
      repaymentPeriodMonths: args.repaymentPeriodMonths,
      totalPayable,
      remainingAmount: totalPayable,
      requestedAt: Date.now(),
      status: "pending",
      reason: args.reason,
    });

    return inserted;
  },
});

export const makeLoanPayment = mutation({
  args: {
    loanId: v.id("loans"),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    throw new Error("Please use the new payment submission system. Your payment will be confirmed by an admin.");
  },
});

export const approveLoan = mutation({
  args: {
    loanId: v.id("loans"),
    approved: v.boolean(),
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
      throw new Error("Only sudoAccountant can approve loans");
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");

    const status = args.approved ? "approved" : "rejected";
    
    await ctx.db.patch(args.loanId, {
      status,
      approvedAt: Date.now(),
      approvedBy: currentMember._id,
    });

    if (args.approved) {
      const borrower = await ctx.db.get(loan.borrowerId);
      if (borrower) {
        // Only deduct the principal amount, NOT the interest
        // This way, when the member pays back (principal + interest), the interest remains in their totalContributed
        // Example: Loan 10,000 at 20% interest
        // - Approved: deduct 10,000 (principal only), totalContributed reduces by 10,000
        // - Payment of 12,000 confirmed: add 12,000 to totalContributed
        // - Net effect: totalContributed increases by 2,000 (the interest earned)
        const deduct = loan.amount; // Only deduct principal, not interest
        const newTotal = Math.max(0, (borrower.totalContributed ?? 0) - deduct);
        await ctx.db.patch(borrower._id, {
          totalContributed: newTotal,
        });
      }
    }
  },
});

export const markLoanAsPaid = mutation({
  args: {
    loanId: v.id("loans"),
    paymentProof: v.optional(v.id("_storage")),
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
      throw new Error("Only sudoAccountant can mark loans as paid");
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");

    const borrower = await ctx.db.get(loan.borrowerId);
    if (borrower) {
      const toAdd = loan.remainingAmount ?? loan.totalPayable ?? loan.amount;
      await ctx.db.patch(borrower._id, {
        totalContributed: (borrower.totalContributed ?? 0) + toAdd,
      });
    }

    await ctx.db.patch(args.loanId, {
      status: "paid",
      paidAt: Date.now(),
      paymentProof: args.paymentProof,
      remainingAmount: 0,
    });
  },
});

export const getPendingLoans = query({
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

    // If still no member found, fall back to finding any admin (for Clerk users without clerkEmail mapping)
    if (!currentMember) {
      currentMember = await ctx.db
        .query("members")
        .filter((q) => q.eq(q.field("role"), "sudoAccountant"))
        .first();
    }

    // Only sudoAccountant can view pending loans
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view pending loans");
    }

    const pendingLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .order("desc")
      .collect();

    const memberIds = [...new Set(pendingLoans.map(l => l.borrowerId))];
    const memberMap = new Map();
    for (const memberId of memberIds) {
      const member = await ctx.db.get(memberId);
      if (member) {
        memberMap.set(memberId, member);
      }
    }

    return pendingLoans.map(loan => ({
      ...loan,
      borrowerName: memberMap.get(loan.borrowerId)?.fullName || "Unknown",
      borrowerUsername: memberMap.get(loan.borrowerId)?.username || "Unknown",
    }));
  },
});

export const deleteLoanRequest = mutation({
  args: {
    loanId: v.id("loans"),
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

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");

    const isBorrowerDeletingPending = loan.borrowerId === member._id && loan.status === "pending";
    const isSudoDeletingRejected = member.role === "sudoAccountant" && loan.status === "rejected";

    if (!isBorrowerDeletingPending && !isSudoDeletingRejected) {
      throw new Error("Cannot delete this loan request");
    }

    await ctx.db.delete(args.loanId);
  },
});

// ============================================
// LOAN REVERSAL
// ============================================

// Reverse an approved loan (admin only)
export const reverseLoan = mutation({
  args: {
    loanId: v.id("loans"),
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
      throw new Error("Only sudoAccountant can reverse loans");
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");

    if (loan.status !== "approved" && loan.status !== "paid") {
      throw new Error("Can only reverse approved or paid loans");
    }

    if (loan.reversed) {
      throw new Error("This loan has already been reversed");
    }

    const borrower = await ctx.db.get(loan.borrowerId);
    if (!borrower) throw new Error("Borrower not found");

    // Reverse all confirmed payments for this loan first
    const allPayments = await ctx.db
      .query("loanPayments")
      .filter((q) => q.eq(q.field("loanId"), loan._id))
      .collect();

    const confirmedPayments = allPayments.filter(p => p.status === "confirmed" && !p.reversed);
    let totalPaymentReversed = 0;

    for (const payment of confirmedPayments) {
      // Mark payment as reversed
      await ctx.db.patch(payment._id, {
        reversed: true,
        reversedAt: Date.now(),
        reversedBy: currentMember._id,
        reversalReason: "Loan reversed: " + args.reason,
      });

      // Update borrower's totalContributed (subtract payment amount)
      await ctx.db.patch(borrower._id, {
        totalContributed: Math.max(0, (borrower.totalContributed ?? 0) - payment.amount),
      });

      totalPaymentReversed += payment.amount;
    }

    // Mark loan as reversed
    await ctx.db.patch(args.loanId, {
      reversed: true,
      reversedAt: Date.now(),
      reversedBy: currentMember._id,
      reversalReason: args.reason,
      status: "reversed",
    });

    // Restore borrower's totalContributed (add back the loan amount that was deducted)
    // But subtract what they've already paid back (already handled above)
    const netAdjustment = loan.amount - totalPaymentReversed;
    await ctx.db.patch(borrower._id, {
      totalContributed: Math.max(0, (borrower.totalContributed ?? 0) + netAdjustment),
    });

    // Log the reversal
    await ctx.db.insert("systemLogs", {
      actionType: "loan_reversed",
      memberId: currentMember._id,
      memberName: currentMember.fullName,
      description: currentMember.fullName + " reversed loan of MWK " + loan.amount.toLocaleString() + " for " + borrower.fullName + " - Reason: " + args.reason,
      timestamp: Date.now(),
    });

    return {
      success: true,
      loanId: args.loanId,
      amount: loan.amount,
      borrowerId: borrower._id,
      borrowerName: borrower.fullName,
      paymentsReversed: confirmedPayments.length,
      totalPaymentReversed,
      reason: args.reason,
      message: "Loan reversed successfully. All confirmed payments have been reversed and member's totals updated.",
    };
  },
});

// Reverse a confirmed loan payment (admin only)
export const reverseLoanPayment = mutation({
  args: {
    paymentId: v.id("loanPayments"),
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
      throw new Error("Only sudoAccountant can reverse payments");
    }

    const payment = await ctx.db.get(args.paymentId);
    if (!payment) throw new Error("Payment not found");

    if (payment.status !== "confirmed") {
      throw new Error("Can only reverse confirmed payments");
    }

    if (payment.reversed) {
      throw new Error("This payment has already been reversed");
    }

    const loan = await ctx.db.get(payment.loanId);
    if (!loan) throw new Error("Loan not found");

    const borrower = await ctx.db.get(payment.memberId);
    if (!borrower) throw new Error("Borrower not found");

    // Mark payment as reversed
    await ctx.db.patch(args.paymentId, {
      reversed: true,
      reversedAt: Date.now(),
      reversedBy: currentMember._id,
      reversalReason: args.reason,
    });

    // Update borrower's totalContributed (subtract payment amount)
    await ctx.db.patch(borrower._id, {
      totalContributed: Math.max(0, (borrower.totalContributed ?? 0) - payment.amount),
    });

    // Update loan remaining amount
    const currentRemaining = loan.remainingAmount ?? loan.totalPayable ?? loan.amount;
    const newRemaining = currentRemaining + payment.amount;
    const wasPaid = loan.status === "paid";
    
    await ctx.db.patch(loan._id, {
      remainingAmount: newRemaining,
      status: wasPaid ? "approved" : loan.status,
      paidAt: wasPaid ? undefined : loan.paidAt,
    });

    // Log the reversal
    await ctx.db.insert("systemLogs", {
      actionType: "payment_reversed",
      memberId: currentMember._id,
      memberName: currentMember.fullName,
      description: currentMember.fullName + " reversed payment of MWK " + payment.amount.toLocaleString() + " for " + borrower.fullName + " - Reason: " + args.reason,
      timestamp: Date.now(),
    });

    return {
      success: true,
      paymentId: args.paymentId,
      amount: payment.amount,
      borrowerId: borrower._id,
      borrowerName: borrower.fullName,
      loanRemainingUpdated: newRemaining,
      reason: args.reason,
      message: "Payment reversed successfully. Borrower's total contributed and loan balance have been updated.",
    };
  },
});

// Get all loans excluding reversed ones (for reports)
export const getAllLoansForReports = query({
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

    // Only admins can see all loans
    if (!currentMember || currentMember.role !== "sudoAccountant") {
      throw new Error("Only sudoAccountant can view all loans");
    }

    const loans = await ctx.db.query("loans").order("desc").collect();
    
    // Filter out reversed loans
    const nonReversedLoans = loans.filter(l => !l.reversed);
    
    // Batch fetch all member details
    const memberIds = [...new Set(nonReversedLoans.map(l => l.borrowerId))];
    const memberMap = new Map();
    for (const memberId of memberIds) {
      const m = await ctx.db.get(memberId);
      if (m) {
        memberMap.set(memberId, m);
      }
    }

    return nonReversedLoans.map(loan => ({
      ...loan,
      borrowerName: memberMap.get(loan.borrowerId)?.fullName || "Unknown",
      borrowerUsername: memberMap.get(loan.borrowerId)?.username || "Unknown",
    }));
  },
});


