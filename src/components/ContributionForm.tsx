import { useState, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { CalendarInfo } from "./CalendarDisplay";
import { AlertCircle, Clock, Check, ChevronDown, ChevronUp, Info } from "lucide-react";

// Type definitions for contribution objects
interface Contribution {
  _id: string;
  amount: number;
  month: string;
  year: number;
  status: "pending" | "approved" | "rejected";
  description?: string;
  submittedAt?: number;
  approvedAt?: number;
  rejectionReason?: string;
  reversed?: boolean;
  memberId: string;
  memberName?: string;
  memberUsername?: string;
}

interface MissedMonth {
  month: string;
  monthName: string;
  amount: number;
}

interface Member {
  _id: string;
  role: string;
  clerkEmail?: string;
  fullName?: string;
  username?: string;
  phone?: string;
  totalContributed: number;
  isActive: boolean;
  isVerified?: boolean;
  joinedAt?: number;
}

export function ContributionForm() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCreditInfo, setShowCreditInfo] = useState(false);
  const [showAllocationPreview, setShowAllocationPreview] = useState(false);

  const submitContribution = useMutation(api.contributions.submitContribution);
  const allocateSmartContribution = useMutation(api.contributions.allocateContributionSmart);
  
  // Always call useQuery at the top level - use "skip" for optional params
  const myContributions = useQuery(
    api.contributions.getMyContributions, 
    userEmail ? { email: userEmail } : "skip"
  );
  const currentMemberQuery = useQuery(
    api.members.getMemberByEmail,
    userEmail ? { email: userEmail } : "skip"
  );
  const currentMember = currentMemberQuery as Member | null | undefined;
  const calendarSettings = useQuery(
    api.contributionCalendar.getContributionCalendarSettings, 
    userEmail ? { email: userEmail } : "skip"
  );
  
  // Query for missed months (unpaid months)
  const missedMonthsData = useQuery(
    api.contributions.getMissedMonths,
    userEmail ? { email: userEmail } : "skip"
  );

  // Calculate allocation preview
  // FIXED: Only show allocation to unpaid past months, never to current month
  const allocationPreview = useMemo(() => {
    if (!amount || !missedMonthsData?.missedMonths) return null;
    
    const amountNum = parseInt(amount.replace(/,/g, "")) || 0;
    const totalOwed = missedMonthsData.totalOwed || 0;
    const creditBalance = missedMonthsData.creditBalance || 0;
    const missedMonths = missedMonthsData.missedMonths || [];
    
    let remaining = amountNum;
    const allocation: Array<{ month: string; monthName: string; amount: number; type: "back_payment" | "credit" }> = [];
    
    // First, apply credit balance to oldest unpaid months
    let availableCredit = creditBalance;
    for (const missed of missedMonths) {
      if (availableCredit >= missed.amount) {
        allocation.push({ month: missed.month, monthName: missed.monthName, amount: missed.amount, type: "back_payment" });
        availableCredit -= missed.amount;
      } else if (availableCredit > 0) {
        allocation.push({ month: missed.month, monthName: missed.monthName, amount: availableCredit, type: "back_payment" });
        remaining += availableCredit;
        availableCredit = 0;
      }
    }
    
    // Allocate remaining amount to unpaid months (oldest first)
    // IMPORTANT: We only allocate to unpaid months, NOT to current month
    // Current month must be submitted separately by the user
    for (const missed of missedMonths) {
      if (remaining >= missed.amount) {
        const allocAmount = Math.min(remaining, missed.amount);
        allocation.push({ month: missed.month, monthName: missed.monthName, amount: allocAmount, type: "back_payment" });
        remaining -= allocAmount;
      } else if (remaining > 0) {
        // Partial payment for a month - goes to that month as partial back payment
        allocation.push({ month: missed.month, monthName: missed.monthName, amount: remaining, type: "back_payment" });
        remaining = 0;
      }
    }
    
    // Remaining becomes credit balance (NOT applied to current month)
    if (remaining > 0) {
      allocation.push({ month: "credit", monthName: "Credit Balance", amount: remaining, type: "credit" });
    }
    
    return {
      allocation,
      totalBackPayment: allocation.filter(a => a.type === "back_payment").reduce((sum, a) => sum + a.amount, 0),
      creditAmount: allocation.find(a => a.type === "credit")?.amount || 0,
      monthsCovered: allocation.filter(a => a.type === "back_payment").length,
      totalOwed,
    };
  }, [amount, missedMonthsData]);

  // Admins cannot contribute - they only manage
  if (currentMember?.role === "sudoAccountant") {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 p-6">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-12 h-12 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-yellow-500/30">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Admin Access</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">Contributions are for members only</p>
          </div>
        </div>
        <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-100 dark:border-yellow-800/30">
          <div className="flex items-start space-x-3">
            <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="text-sm font-medium text-yellow-800 dark:text-yellow-300">Admins Cannot Contribute</h4>
              <p className="text-xs text-yellow-700 dark:text-yellow-400 mt-1">
                As an admin, you manage contributions but cannot contribute yourself. 
                Members submit contributions and you approve them.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const quickAmounts = [6000, 8000, 10000, 12000];

  // Check if member has a pending contribution for current month
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const pendingContribution = (myContributions || []).find(
    (c: Contribution) => c.month === currentMonthStr && c.status === "pending"
  );
  const hasPendingContribution = !!pendingContribution;

  // Check if member has a rejected contribution for current month
  const rejectedContribution = (myContributions || []).find(
    (c: Contribution) => c.month === currentMonthStr && c.status === "rejected"
  );
  const hasRejectedContribution = !!rejectedContribution;

  // Check if user has unpaid months
  const hasUnpaidMonths = missedMonthsData?.missedMonths && missedMonthsData.missedMonths.length > 0;
  
  // Calculate the effective required amount for current month (if no unpaid months)
  // Credit balance reduces the required contribution
  const effectiveRequiredAmount = useMemo(() => {
    if (hasUnpaidMonths) return null;
    const defaultAmount = 6000;
    const credit = missedMonthsData?.creditBalance || 0;
    return Math.max(defaultAmount - credit, 100); // Minimum 100 if credit almost covers it
  }, [hasUnpaidMonths, missedMonthsData?.creditBalance]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseInt(amount.replace(/,/g, ""));

    if (!amountNum || amountNum <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    if (amountNum < 6000) {
      toast.error("Minimum contribution is MWK 6,000");
      return;
    }

    setIsLoading(true);
    try {
      // Check if there's a pending contribution for current month
      // NOTE: We ALLOW submission if there are unpaid months from previous months
      // This allows users to make TWO contributions: one for unpaid months, one for current month
      const existingPending = (myContributions || []).find((c: Contribution) => c.month === currentMonthStr && c.status === "pending");
      
      // Check if there's already an approved contribution for current month
      const existingApproved = (myContributions || []).find((c: Contribution) => c.month === currentMonthStr && c.status === "approved");
      
      if (existingPending && (!missedMonthsData?.missedMonths || missedMonthsData.missedMonths.length === 0)) {
        toast.error("You have already submitted a contribution for this month that is pending approval");
        setIsLoading(false);
        return;
      }

      // Allow submission even if there's an approved contribution for current month
      // IF user has unpaid months from previous months
      // This enables: first contribution → unpaid month, second contribution → current month
      if (existingApproved && (!missedMonthsData?.missedMonths || missedMonthsData.missedMonths.length === 0)) {
        toast.error("You have already submitted and received approval for your contribution this month. Contact an admin if you need to make changes.");
        setIsLoading(false);
        return;
      }

      console.log("Submitting contribution", { amount: amountNum, month: currentMonthStr, hasUnpaidMonths });

      if (hasUnpaidMonths) {
        // Use smart allocation to fill unpaid months first
        const totalOwed = missedMonthsData.totalOwed || 0;
        
        console.log("User has unpaid months:", {
          missedMonths: missedMonthsData.missedMonths,
          totalOwed,
          creditBalance: missedMonthsData.creditBalance
        });

        // Use the smart allocation mutation
        await allocateSmartContribution({
          email: userEmail,
          amount: amountNum,
          description: description || `Contribution payment to cover unpaid months`,
          proofOfPayment: undefined,
        });

        // Generate success message based on allocation
        // FIXED: Now we only cover unpaid past months, not current month
        const missedCount = missedMonthsData.missedMonths.length;
        if (amountNum >= totalOwed) {
          // Amount covers all unpaid past months
          const excess = amountNum - totalOwed;
          if (excess > 0) {
            toast.success(`Successfully paid all ${missedCount} unpaid month(s)! MWK ${excess.toLocaleString()} has been credited to your account. Current month can be submitted separately when ready.`);
          } else {
            toast.success(`Successfully paid all ${missedCount} unpaid month(s)! Your contribution is pending approval. Submit for current month separately when ready.`);
          }
        } else {
          // Amount only covers some unpaid months
          const monthsCovered = Math.floor(amountNum / 6000);
          toast.success(`Successfully paid ${monthsCovered} unpaid month(s)! ${missedCount - monthsCovered} month(s) remaining. Submit for current month separately when ready.`);
        }
      } else {
        // No unpaid months - use regular submission
        await submitContribution({
          email: userEmail,
          amount: amountNum,
          month: currentMonthStr,
          proofOfPayment: undefined,
        });
        
        // Show success message with credit balance info if amount exceeds 6000
        if (amountNum > 6000) {
          const excessAmount = amountNum - 6000;
          toast.success(`Contribution submitted successfully! Awaiting approval. Any excess amount (MWK ${excessAmount.toLocaleString()}) will be credited to your account for next month.`);
        } else {
          toast.success("Contribution submitted successfully! Awaiting approval.");
        }
      }
      
      setAmount("");
      setDescription("");
      setShowAdvanced(false);
      setShowAllocationPreview(false);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to submit contribution";
      
      // Check if this is the duplicate contribution error and format it nicely
      if (errorMessage.includes("Contribution for") && errorMessage.includes("already submitted")) {
        // Format the error message for better readability
        const formattedError = errorMessage.replace(/\n/g, "\n\n");
        toast.error(formattedError, {
          duration: 10000, // Show longer for detailed messages
        });
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (value: string) => {
    const num = parseInt(value.replace(/,/g, "")) || 0;
    return new Intl.NumberFormat("en-US").format(num);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 p-6">
      {hasPendingContribution ? (
        // Show pending contribution message
        <div className="text-center py-4">
          <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-amber-600 dark:text-amber-400 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Waiting for Admin Approval</h3>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Your contribution of <span className="font-semibold text-amber-600 dark:text-amber-400">MWK {pendingContribution?.amount.toLocaleString()}</span> for {now.toLocaleDateString("en-US", { month: "long", year: "numeric" })} is pending approval.
          </p>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/30">
            <div className="flex items-start space-x-3">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="text-left">
                <h4 className="text-sm font-medium text-blue-800 dark:text-blue-300">Status: Pending Review</h4>
                <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                  An admin will review and approve your contribution shortly. You will receive a notification once approved.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : hasRejectedContribution ? (
        // Show rejected contribution message with reason and allow resubmission
        <div className="text-center py-4">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-red-600 dark:text-red-400 mb-2">Contribution Rejected</h3>
          <p className="text-gray-600 dark:text-gray-400 mb-2">
            Your previous contribution of <span className="font-semibold text-red-600 dark:text-red-400">MWK {rejectedContribution?.amount.toLocaleString()}</span> was not approved.
          </p>
          {rejectedContribution?.rejectionReason && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800 mb-4">
              <p className="text-sm text-red-800 dark:text-red-300">
                <span className="font-medium">Reason:</span> {rejectedContribution.rejectionReason}
              </p>
            </div>
          )}
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            You can submit a new contribution below.
          </p>
        </div>
      ) : (
        <>
          {/* Unpaid Months Alert */}
          {hasUnpaidMonths && (
            <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    Unpaid Months Detected
                  </h4>
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                    You have <span className="font-bold">{missedMonthsData?.missedMonths?.length}</span> unpaid month(s) totaling 
                    <span className="font-bold"> MWK {missedMonthsData?.totalOwed?.toLocaleString()}</span>. 
                    Your contribution will first be applied to these unpaid months.
                  </p>
                  
                  {/* Collapsible list of unpaid months */}
                  <button
                    onClick={() => setShowAllocationPreview(!showAllocationPreview)}
                    className="mt-3 text-xs flex items-center gap-1 text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-medium"
                  >
                    {showAllocationPreview ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Hide unpaid months
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Show unpaid months
                      </>
                    )}
                  </button>
                  
                  {showAllocationPreview && (
                    <div className="mt-3 space-y-2">
                      {missedMonthsData?.missedMonths?.map((missed: MissedMonth) => (
                        <div key={missed.month} className="flex justify-between items-center text-xs bg-amber-100 dark:bg-amber-900/40 p-2 rounded-lg">
                          <span className="text-amber-800 dark:text-amber-300">{missed.monthName}</span>
                          <span className="font-semibold text-amber-900 dark:text-amber-200">MWK {missed.amount.toLocaleString()}</span>
                        </div>
                      ))}
                      {missedMonthsData?.creditBalance && missedMonthsData.creditBalance > 0 && (
                        <div className="flex justify-between items-center text-xs bg-green-100 dark:bg-green-900/40 p-2 rounded-lg">
                          <span className="text-green-800 dark:text-green-300">Available Credit</span>
                          <span className="font-semibold text-green-900 dark:text-green-200">MWK {missedMonthsData.creditBalance.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center space-x-3 mb-6">
            <div className="w-12 h-12 bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/30">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {hasUnpaidMonths ? "Pay Unpaid Months" : "Submit Contribution"}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {hasUnpaidMonths 
                  ? "Fill gaps in your contribution history" 
                  : "Add to your savings"}
              </p>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Quick Amounts
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {quickAmounts.map((quickAmount) => (
                <button
                  key={quickAmount}
                  type="button"
                  onClick={() => setAmount(formatCurrency(String(quickAmount)))}
                  className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200 ${
                    parseInt(amount.replace(/,/g, "")) === quickAmount
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30"
                      : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                  }`}
                >
                  {(quickAmount / 1000).toFixed(0)}K
                </button>
              ))}
            </div>
          </div>

          {/* Allocation Preview */}
          {allocationPreview && amount && parseInt(amount.replace(/,/g, "")) >= 6000 && (
            <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/30 animate-fadeIn">
              <div className="flex items-center gap-2 mb-3">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className="text-sm font-semibold text-blue-800 dark:text-blue-300">Payment Allocation</h4>
              </div>
              <div className="space-y-2">
                {allocationPreview.allocation.map((alloc, index) => (
                  <div key={index} className={`flex justify-between items-center text-xs p-2 rounded-lg ${
                    alloc.type === "back_payment" 
                      ? "bg-amber-100 dark:bg-amber-900/40" 
                      : "bg-purple-100 dark:bg-purple-900/40"
                  }`}>
                    <span className={
                      alloc.type === "back_payment" 
                        ? "text-amber-800 dark:text-amber-300" 
                        : "text-purple-800 dark:text-purple-300"
                    }>
                      {alloc.type === "back_payment" && <Clock className="w-3 h-3 inline mr-1" />}
                      {alloc.type === "credit" && <Check className="w-3 h-3 inline mr-1" />}
                      {alloc.monthName}
                    </span>
                    <span className="font-semibold">MWK {alloc.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); void handleSubmit(e); }} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Amount (MWK)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 dark:text-gray-400 font-medium">MK</span>
                </div>
                <input
                  type="text"
                  value={amount}
                  onChange={(e) => {
                    setAmount(formatCurrency(e.target.value.replace(/\D/g, "")));
                    if (e.target.value) setShowAllocationPreview(true);
                  }}
                  placeholder="Enter amount"
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-lg font-semibold text-gray-900 dark:text-white"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-400 text-sm">.00</span>
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1"
              >
                <svg className={`w-4 h-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                {showAdvanced ? "Hide" : "Show"} advanced options
              </button>
            </div>

            {showAdvanced && (
              <div className="animate-fadeIn">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add a note about this contribution..."
                  rows={3}
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none text-gray-900 dark:text-white placeholder-gray-400"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || ((parseInt(amount.replace(/,/g, "")) || 0) < 6000)}
              className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white py-4 px-6 rounded-xl hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-green-500/30 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{hasUnpaidMonths ? "Pay Unpaid Months" : "Submit Contribution"}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/30">
            <div className="flex items-start space-x-3">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <h4 className="text-sm font-medium text-blue-800 dark:text-blue-300">
                  {hasUnpaidMonths ? "Priority: Back Payments Only" : "Contribution Deadline"}
                </h4>
                <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                  {hasUnpaidMonths 
                    ? "Your payment will cover unpaid months first. Current month is NOT automatically covered - submit separately when ready. Any excess becomes credit balance."
                    : "All contributions require admin approval before being processed. You will be notified once approved."}
                </p>
                {/* Show credit balance info if applicable */}
                {!hasUnpaidMonths && missedMonthsData?.creditBalance && missedMonthsData.creditBalance > 0 && (
                  <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <p className="text-xs text-green-700 dark:text-green-400">
                      <span className="font-semibold">Credit Balance Applied:</span> Your credit balance of MWK {missedMonthsData.creditBalance.toLocaleString()} reduces your required contribution to MWK {effectiveRequiredAmount?.toLocaleString()}.
                    </p>
                  </div>
                )}
                <div className="mt-2">
                  <CalendarInfo />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

