import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { ConfirmationDialog } from "./ConfirmationDialog";
import { ReversalDialog } from "./ReversalDialog";
import { ChevronDown, ChevronUp, Calendar, Check, Trash2, RotateCcw, AlertCircle, Clock } from "lucide-react";

// Type definitions
interface ContributionsListProps {
  showAll?: boolean;
}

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
  reversalReason?: string;
  memberId: string;
  memberName?: string;
  memberUsername?: string;
  proofOfPayment?: string;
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

interface CalendarSettings {
  creditBalance: number;
  defaultAmount: number;
  isAutoSubmitEnabled?: boolean;
  preferredDayOfMonth?: number;
  lastContributionDate?: number;
}

interface RejectedCount {
  count: number;
  totalAmount: number;
}

interface MissedMonthsData {
  missedMonths: Array<{ month: string; monthName: string; amount: number }>;
  totalOwed: number;
  creditBalance: number;
  defaultAmount: number;
  canApplyCredit: boolean;
}

export function ContributionsList({ showAll = false }: ContributionsListProps) {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  // Always call useQuery at the top level - use helper to properly skip queries
  const currentMemberQuery = useQuery(
    api.members.getMemberByEmail,
    userEmail ? { email: userEmail } : "skip"
  );
  const currentMember = currentMemberQuery as Member | null | undefined;
  
  // Only fetch all contributions when the UI requests it AND the current member is a sudoAccountant
  // Note: we need to check if currentMember is loaded (not undefined) and is sudoAccountant
  const shouldFetchAll = showAll && currentMember !== undefined && (currentMember as any)?.role === "sudoAccountant";
  
  // Only call getAllContributions query if shouldFetchAll is true, otherwise pass "skip" to avoid Convex errors
  const allContributions = useQuery(
    api.contributions.getAllContributions,
    (shouldFetchAll && userEmail) ? { email: userEmail } : "skip"
  );
  // Only call getMyContributions query when user has email
  const myContributions = useQuery(
    api.contributions.getMyContributions,
    userEmail ? { email: userEmail } : "skip"
  );
  // Only call calendarSettings query when user has email
  const calendarSettings = useQuery(
    api.contributionCalendar.getContributionCalendarSettings,
    userEmail ? { email: userEmail } : "skip"
  );
  // Only call rejectCount query when user has email
  const rejectCount = useQuery(
    api.contributions.getRejectedContributionsCount,
    userEmail ? { email: userEmail } : "skip"
  );
  // Query for missed months (unpaid months)
  const missedMonthsData = useQuery(
    api.contributions.getMissedMonths,
    userEmail ? { email: userEmail } : "skip"
  );
  const approveContribution = useMutation(api.contributions.approveContribution);
  const clearRejectedContributions = useMutation(api.contributions.clearAllRejectedContributions);
  const deleteRejectedContribution = useMutation(api.contributions.deleteRejectedContribution);

  const contributions = showAll ? (allContributions || []) : (myContributions || []);

  // Toggle to show reversed transactions
  const [showReversed, setShowReversed] = useState(false);

  // Filter contributions based on showReversed toggle (admin only)
  const filteredContributions = contributions?.filter((contribution: Contribution) => {
    if (!showAll) return true; // Non-admin users see all their contributions
    // For admin view: filter based on toggle
    if (!showReversed && contribution.reversed) return false; // Hide reversed when toggle is off
    return true;
  });

  // Dialog state
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [pendingContributionId, setPendingContributionId] = useState<string | null>(null);
  const [clearRejectedDialogOpen, setClearRejectedDialogOpen] = useState(false);
  
  // Reversal dialog state
  const [reversalDialogOpen, setReversalDialogOpen] = useState(false);
  const [reversalItem, setReversalItem] = useState<any>(null);
  
  // Dropdown state for next contribution info
  const [showNextContributionInfo, setShowNextContributionInfo] = useState(false);

  // Calculate next contribution deadline - deadline is always the LAST day of the current month
  const nextContributionInfo = useMemo(() => {
    const now = new Date();
    
    // Deadline is always the last day of the current month
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const nextMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    // Calculate days remaining
    const daysRemaining = Math.max(0, Math.ceil((lastDayOfMonth.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
    
    return {
      deadlineDate: lastDayOfMonth,
      daysRemaining,
      nextMonth,
    };
  }, []);

  // Get settings and credit balance
  const creditBalance = calendarSettings?.creditBalance || 0;
  const defaultAmount = calendarSettings?.defaultAmount || 6000;
  
  // Get the approved contribution for current month to calculate actual amount
  const currentMonthContribution = useMemo(() => {
    if (!filteredContributions) return null;
    const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    return filteredContributions.find((c: Contribution) => c.status === "approved" && c.month === currentMonth);
  }, [filteredContributions]);

  // Get approved contribution for next month
  const nextMonthContribution = useMemo(() => {
    if (!filteredContributions || !nextContributionInfo) return null;
    return filteredContributions.find((c: Contribution) => c.status === "approved" && c.month === nextContributionInfo.nextMonth);
  }, [filteredContributions, nextContributionInfo]);

  // Check if member has approved contribution for the current period (current month)
  const hasCurrentMonthContribution = useMemo(() => {
    return !!currentMonthContribution;
  }, [currentMonthContribution]);

  // Check if member has approved contribution for next month period
  const hasNextMonthContribution = useMemo(() => {
    return !!nextMonthContribution;
  }, [nextMonthContribution]);

  // Determine if member has active contribution (current or next month)
  const hasActiveContribution = hasCurrentMonthContribution || hasNextMonthContribution;

  // Calculate the actual amount contributed for the month
  const actualContributionAmount = currentMonthContribution?.amount || 0;

  // Calculate required payment this month (considering credit balance)
  const requiredThisMonth = Math.max(defaultAmount - creditBalance, defaultAmount);

  // Determine next month status
  // If next month contribution amount equals default amount or less = "Completed"
  // If next month contribution amount is more than default amount = "Pending" (waiting for deadline to process excess)
  const nextMonthStatus = useMemo(() => {
    if (!nextMonthContribution) return "Open";
    if (nextMonthContribution.amount <= defaultAmount) return "Completed";
    return "Pending";
  }, [nextMonthContribution, defaultAmount]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US").format(amount);
  };

  const formatDate = (date: number | string | undefined) => {
    if (!date) return "-";
    const d = typeof date === "number" ? new Date(date) : new Date(Number(date) || date);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleApprove = async (contributionId: string) => {
    try {
      await approveContribution({ contributionId: contributionId as any, approved: true, email: userEmail || undefined });
      toast.success("Contribution approved successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to approve contribution");
    }
  };

  const openRejectDialog = (contributionId: string) => {
    setPendingContributionId(contributionId);
    setRejectDialogOpen(true);
  };

  const handleRejectConfirm = async () => {
    if (!pendingContributionId) return;
    
    try {
      await approveContribution({ contributionId: pendingContributionId as any, approved: false, email: userEmail || undefined });
      toast.success("Contribution rejected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reject contribution");
    } finally {
      setRejectDialogOpen(false);
      setPendingContributionId(null);
    }
  };

  const handleClearRejected = async () => {
    try {
      const result = await clearRejectedContributions({ email: userEmail || undefined });
      toast.success(result.message);
      setClearRejectedDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to clear rejected contributions");
    }
  };

  const handleDeleteRejected = async (contributionId: string) => {
    try {
      const result = await deleteRejectedContribution({ contributionId: contributionId as any, email: userEmail || undefined });
      toast.success(result.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete contribution");
    }
  };

  if (!filteredContributions) {
    return (
      <div className="flex justify-center items-center h-48">
        <div className="w-8 h-8 border-4 border-blue-200 dark:border-blue-800 rounded-full border-t-blue-600 animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden">
      {/* Unpaid Months Alert - Only show for members */}
      {!showAll && missedMonthsData?.missedMonths && missedMonthsData.missedMonths.length > 0 && (
        <div className="border-b border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
          <div className="px-4 py-3 flex items-center gap-3">
            <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/40 rounded-full flex items-center justify-center flex-shrink-0">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-amber-800 dark:text-amber-300">
                {missedMonthsData.missedMonths.length} Unpaid Month{missedMonthsData.missedMonths.length !== 1 ? 's' : ''}
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400">
                Total owed: MWK {missedMonthsData.totalOwed?.toLocaleString()}
              </p>
            </div>
            <Clock className="w-5 h-5 text-amber-500 dark:text-amber-500" />
          </div>
        </div>
      )}

      {/* Next Contribution Info Dropdown - Only show for members */}
      {!showAll && nextContributionInfo && (
        <div className="border-b border-gray-100 dark:border-gray-700">
          <button
            onClick={() => setShowNextContributionInfo(!showNextContributionInfo)}
            className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              {hasActiveContribution ? (
                <div className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                  <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
              ) : (
                <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
              )}
              <div className="text-left">
                <p className="font-medium text-gray-900 dark:text-white">
                  {hasCurrentMonthContribution ? "Current Month Complete" : "Next Contribution Due"}
                </p>
                <p className={`text-sm ${hasCurrentMonthContribution ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"}`}>
                  {hasCurrentMonthContribution 
                    ? `Next on: ${nextContributionInfo.deadlineDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
                    : `${nextContributionInfo.daysRemaining} day${nextContributionInfo.daysRemaining !== 1 ? 's' : ''} remaining`
                  }
                </p>
              </div>
            </div>
            {showNextContributionInfo ? (
              <ChevronUp className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            )}
          </button>
          
          {/* Dropdown Content */}
          {showNextContributionInfo && (
            <div className="px-4 pb-4 animate-fadeIn">
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 space-y-3">
                {/* Current Month Status */}
                <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-600">
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Current Month ({new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })})</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                    hasCurrentMonthContribution 
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' 
                      : 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400'
                  }`}>
                    {hasCurrentMonthContribution ? '✓ Completed' : 'Pending'}
                  </span>
                </div>
                
                {hasCurrentMonthContribution && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Amount Contributed</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      MWK {formatCurrency(actualContributionAmount)}
                    </span>
                  </div>
                )}
                
                {!hasCurrentMonthContribution && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Required Amount</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      MWK {formatCurrency(defaultAmount)}
                    </span>
                  </div>
                )}
                
                {/* Next Month Status */}
                <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-600">
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Next Month ({nextContributionInfo.nextMonth})</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                    nextMonthStatus === 'Completed' 
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' 
                      : nextMonthStatus === 'Pending'
                      ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400'
                      : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                  }`}>
                    {nextMonthStatus === 'Completed' ? '✓ Completed' : nextMonthStatus === 'Pending' ? 'Pending' : 'Open'}
                  </span>
                </div>
                
                {/* Deadline Info */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Deadline</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {nextContributionInfo.deadlineDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Days Remaining</span>
                  <span className={`font-bold ${nextContributionInfo.daysRemaining <= 7 ? 'text-red-600 dark:text-red-400' : nextContributionInfo.daysRemaining <= 14 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'}`}>
                    {nextContributionInfo.daysRemaining} day{nextContributionInfo.daysRemaining !== 1 ? 's' : ''}
                  </span>
                </div>
                
                {/* Monthly Amount */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Required Monthly</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    MWK {formatCurrency(defaultAmount)}
                  </span>
                </div>
                
                {/* Credit Balance Applied to Next Month - Shows excess from current month */}
                {actualContributionAmount > defaultAmount && (
                  <div className="flex items-center justify-between bg-green-50 dark:bg-green-900/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex flex-col">
                      <span className="text-sm text-green-700 dark:text-green-300 font-semibold">Credit Balance</span>
                      <span className="text-xs text-green-600 dark:text-green-400">Applied to {nextContributionInfo.nextMonth}</span>
                    </div>
                    <span className="font-bold text-green-700 dark:text-green-300">
                      MWK {formatCurrency(actualContributionAmount - defaultAmount)}
                    </span>
                  </div>
                )}
                
                {/* Show existing credit balance if no new excess */}
                {creditBalance > 0 && actualContributionAmount <= defaultAmount && (
                  <div className="flex items-center justify-between bg-green-50 dark:bg-green-900/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex flex-col">
                      <span className="text-sm text-green-700 dark:text-green-300 font-semibold">Credit Balance</span>
                      <span className="text-xs text-green-600 dark:text-green-400">Available for {nextContributionInfo.nextMonth}</span>
                    </div>
                    <span className="font-bold text-green-700 dark:text-green-300">
                      MWK {formatCurrency(creditBalance)}
                    </span>
                  </div>
                )}
                
                {/* Required This Month - considering credit balance */}
                {creditBalance > 0 && (
                  <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 p-2 rounded-lg">
                    <span className="text-sm text-blue-700 dark:text-blue-300 font-medium">Payment Required This Month</span>
                    <span className="font-medium text-blue-700 dark:text-blue-300">
                      MWK {formatCurrency(requiredThisMonth)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="p-4 border-b border-gray-100 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {showAll ? "All Contributions" : "My Contributions"}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {filteredContributions.length} contribution{filteredContributions.length !== 1 ? "s" : ""}
            </p>
          </div>
          
          {/* Toggle to show reversed transactions (admin only) */}
          {showAll && (
            <div className="flex items-center gap-3">
              <span className={`text-sm font-medium ${showReversed ? "text-gray-600 dark:text-gray-400" : "text-gray-400 dark:text-gray-500"}`}>
                Hide Reversed
              </span>
              <button
                onClick={() => setShowReversed(!showReversed)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  showReversed ? "bg-orange-500" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    showReversed ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
              <span className={`text-sm font-medium ${showReversed ? "text-orange-600 dark:text-orange-400" : "text-gray-400 dark:text-gray-500"}`}>
                Show Reversed
              </span>
            </div>
          )}
          
          {/* Show "Clear Rejected" button for non-admin members */}
          {!showAll && rejectCount && rejectCount.count > 0 && (
            <button
              onClick={() => setClearRejectedDialogOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-sm font-medium rounded-lg hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Clear Rejected ({rejectCount.count})
            </button>
          )}
        </div>
      </div>

      {filteredContributions.length === 0 ? (
        <div className="p-8 text-center">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-gray-500 dark:text-gray-400">
            {showAll && !showReversed ? "No active contributions" : "No contributions yet"}
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            {showAll ? "No contribution requests from members" : "Start contributing to your savings!"}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {filteredContributions.map((contribution) => (
            <div
              key={contribution._id}
              className="p-3 sm:p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

                <div className="flex items-start space-x-4">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center ${
                    contribution.reversed
                      ? "bg-gray-200 dark:bg-gray-600"
                      : contribution.status === "approved"
                      ? "bg-green-100 dark:bg-green-900/30"
                      : contribution.status === "rejected"
                      ? "bg-red-100 dark:bg-red-900/30"
                      : "bg-yellow-100 dark:bg-yellow-900/30"
                  }`}>
                    <svg className={`w-5 h-5 sm:w-6 sm:h-6 ${
                      contribution.reversed
                        ? "text-gray-500 dark:text-gray-400"
                        : contribution.status === "approved"
                        ? "text-green-600 dark:text-green-400"
                        : contribution.status === "rejected"
                        ? "text-red-600 dark:text-red-400"
                        : "text-yellow-600 dark:text-yellow-400"
                    }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-base sm:text-lg text-gray-900 dark:text-white">
                        MWK {formatCurrency(contribution.amount)}
                      </span>
                      {contribution.reversed ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">
                          Completely Reversed
                        </span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          contribution.status === "approved"
                            ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400"
                            : contribution.status === "rejected"
                            ? "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400"
                            : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400"
                        }`}>
                          {contribution.status.charAt(0).toUpperCase() + contribution.status.slice(1)}
                        </span>
                      )}
                    </div>

                  {(showAll || ((currentMember as any)?.role === "sudoAccountant")) && contribution.memberName && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {contribution.memberName} (@{contribution.memberUsername})
                      </p>
                    )}
                    {contribution.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{contribution.description}</p>
                    )}
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      {formatDate(contribution.submittedAt ?? contribution.approvedAt)}
                    </p>
                  </div>
                </div>

                {showAll && contribution.status === "pending" && (
                  <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 sm:ml-4">
                    <button
                      onClick={() => { void handleApprove(contribution._id); }}
                      className="w-full sm:w-auto px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1 justify-center"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Approve
                    </button>
                    <button
                      onClick={() => openRejectDialog(contribution._id)}
                      className="w-full sm:w-auto px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1 justify-center"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Reject
                    </button>
                  </div>
                )}

                {/* Admin actions for approved, non-reversed contributions */}
                {showAll && showReversed && contribution.status === "approved" && !contribution.reversed && (
                  <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 sm:ml-4">
                    <button
                      onClick={() => {
                        setReversalItem(contribution);
                        setReversalDialogOpen(true);
                      }}
                      className="w-full sm:w-auto px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1 justify-center"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Completely Reverse
                    </button>
                  </div>
                )}


                {/* Show reversed badge (only when toggle is on) */}
                {showAll && showReversed && contribution.reversed && (
                  <div className="flex flex-col items-start mt-2 sm:mt-0">
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-bold rounded-full">
                      <RotateCcw className="w-3 h-3" />
                      Completely Reversed
                    </span>
                    {contribution.reversalReason && (
                      <span className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-[150px] truncate" title={contribution.reversalReason}>
                        Reason: {contribution.reversalReason}
                      </span>
                    )}
                  </div>
                )}

                {!showAll && (
                  <div className="flex flex-col items-start sm:items-end gap-2 mt-2 sm:mt-0">
                    {contribution.reversed ? (
                      <div className="flex flex-col items-end">
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-bold rounded-full">
                          <RotateCcw className="w-3 h-3" />
                          Completely Reversed
                        </span>
                        {contribution.reversalReason && (
                          <span className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-[150px] truncate" title={contribution.reversalReason}>
                            Reason: {contribution.reversalReason}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {contribution.status === "pending" 
                          ? "Awaiting approval" 
                          : contribution.status === "approved"
                          ? "Approved"
                          : "Rejected"}
                      </p>
                    )}
                    {contribution.status === "rejected" && !contribution.reversed && (
                      <button
                        onClick={() => void handleDeleteRejected(contribution._id)}
                        className="flex items-center gap-1 px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-medium rounded hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    )}
                  </div>
                )}

              </div>
            </div>
          ))}
        </div>
      )}
      
      {/* Reject Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={rejectDialogOpen}
        title="Reject Contribution"
        message="Are you sure you want to reject this contribution? This action will record the rejection."
        confirmText="Reject"
        cancelText="Keep"
        confirmVariant="danger"
        icon={
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        }
        onConfirm={() => void handleRejectConfirm()}
        onCancel={() => {
          setRejectDialogOpen(false);
          setPendingContributionId(null);
        }}
      />

      {/* Clear Rejected Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={clearRejectedDialogOpen}
        title="Clear Rejected Contributions"
        message={`Are you sure you want to clear ${rejectCount?.count || 0} rejected contribution${rejectCount?.count !== 1 ? 's' : ''}? This will permanently delete them and you can submit new contributions.`}
        confirmText="Clear All"
        cancelText="Cancel"
        confirmVariant="danger"
        icon={
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        }
        onConfirm={() => void handleClearRejected()}
        onCancel={() => {
          setClearRejectedDialogOpen(false);
        }}
      />

      {/* Reversal Dialog for contributions */}
      <ReversalDialog
        isOpen={reversalDialogOpen}
        onClose={() => {
          setReversalDialogOpen(false);
          setReversalItem(null);
        }}
        type="contribution"
        item={reversalItem || {}}
        onReversed={() => {
          // Data will automatically refresh via Convex reactivity
        }}
      />
    </div>
  );
}


