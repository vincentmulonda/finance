import { useState, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import PaymentWidget from "./PaymentWidget";
import { toast } from "sonner";
import { ConfirmationDialog } from "./ConfirmationDialog";
import { ReversalDialog } from "./ReversalDialog";
import { RotateCcw } from "lucide-react";

interface LoansListProps {
  showAll?: boolean;
}

interface Loan {
  _id: string;
  amount: number;
  status: "pending" | "approved" | "rejected" | "paid";
  remainingAmount?: number;
  reversed?: boolean;
  reversalReason?: string;
  borrowerId: string;
  borrowerName?: string;
  borrowerUsername?: string;
  requestedAt: number;
  pendingPayment?: {
    amount: number;
  };
}

interface Member {
  _id: string;
  role: string;
}

interface Payment {
  _id: string;
  amount: number;
  borrowerName: string;
  borrowerUsername: string;
  loanAmount: number;
  loanRemaining: number;
  status: string;
  submittedAt: number;
}

export function LoansList({ showAll = false }: LoansListProps) {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  // Always call useQuery at the top level - use dummy args when conditions not met
  const currentMemberQuery = useQuery(
    api.members.getMemberByEmail,
    userEmail ? { email: userEmail } : { email: "" }
  ) as Member | null | undefined;
  
  // Cast to any to avoid TypeScript issues with role checking
  const currentMemberRole = currentMemberQuery?.role;
  const isAdmin = currentMemberRole === "sudoAccountant";
  
  // Only call getAllLoans when showAll is true AND user is admin
  const allLoans = useQuery(
    api.loans.getAllLoans,
    (showAll && isAdmin && userEmail) ? { email: userEmail } : { email: "" }
  );
  
  // Only call getMyLoans when user has email
  const myLoans = useQuery(
    api.loans.getMyLoans,
    userEmail ? { email: userEmail } : { email: "" }
  );
  
  // Only call getPendingPaymentConfirmations when admin
  const pendingConfirmations = useQuery(
    api.loans.getPendingPaymentConfirmations,
    (isAdmin && userEmail) ? { email: userEmail } : { email: "" }
  );

  const approveLoan = useMutation(api.loans.approveLoan);
  const deleteLoanRequest = useMutation(api.loans.deleteLoanRequest);
  const confirmLoanPayment = useMutation((api.loans as any).confirmLoanPayment);
  const rejectLoanPayment = useMutation((api.loans as any).rejectLoanPayment);

  const loans = showAll ? allLoans : myLoans;

  // Toggle to show reversed transactions (must be declared before filteredLoans)
  const [showReversed, setShowReversed] = useState(false);

  // Filter loans based on showReversed toggle (admin only)
  // When showReversed is false, hide reversed loans and hide reverse buttons
  // When showReversed is true, show reversed loans and show reverse buttons
  const filteredLoans = loans?.filter((loan: any) => {
    if (!showAll) return true; // Non-admin users see all their loans
    if (!isAdmin) return true; // Non-admin users see all loans
    // Admin view: filter based on toggle
    if (!showReversed && loan.reversed) return false; // Hide reversed when toggle is off
    return true;
  });

  // Loading states for button protection
  const [confirmingPayment, setConfirmingPayment] = useState<string | null>(null);
  const [rejectingPayment, setRejectingPayment] = useState<string | null>(null);
  const [approvingLoan, setApprovingLoan] = useState<string | null>(null);

  // Dialog state
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmPaymentDialogOpen, setConfirmPaymentDialogOpen] = useState(false);
  const [rejectPaymentDialogOpen, setRejectPaymentDialogOpen] = useState(false);
  const [pendingItem, setPendingItem] = useState<any>(null);
  
  // Reversal dialog state
  const [reversalDialogOpen, setReversalDialogOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any>(null);
  
  // Use ref to track the current pending item for dialog callbacks
  const pendingItemRef = useRef<any>(null);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US").format(amount);
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleApprove = async (loanId: string) => {
    try {
      await approveLoan({ loanId: loanId as any, approved: true, email: userEmail || undefined });
      toast.success("Loan approved successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to approve loan");
    }
  };

  const openRejectDialog = (loanId: string) => {
    setPendingItem({ type: "loan", id: loanId });
    setRejectDialogOpen(true);
  };

  const handleRejectConfirm = async () => {
    if (!pendingItem || pendingItem.type !== "loan") return;
    
    try {
      await approveLoan({ loanId: pendingItem.id, approved: false, email: userEmail || undefined });
      toast.success("Loan request rejected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reject loan");
    } finally {
      setRejectDialogOpen(false);
      setPendingItem(null);
    }
  };

  const openDeleteDialog = (loanId: string) => {
    setPendingItem({ type: "loan", id: loanId });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!pendingItem || pendingItem.type !== "loan") return;

    try {
      await deleteLoanRequest({ loanId: pendingItem.id, email: userEmail || undefined });
      toast.success("Loan request deleted");
      // Convex reactive queries will auto-refresh the data, no page reload needed
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete loan request");
    } finally {
      setDeleteDialogOpen(false);
      setPendingItem(null);
    }
  };

  const handleConfirmPayment = (payment: any) => {
    pendingItemRef.current = { type: "payment", data: payment };
    setPendingItem({ type: "payment", data: payment });
    setConfirmPaymentDialogOpen(true);
  };

  const handleRejectPayment = (payment: any) => {
    pendingItemRef.current = { type: "payment", data: payment };
    setPendingItem({ type: "payment", data: payment });
    setRejectPaymentDialogOpen(true);
  };

  const handleApproveWithLoading = async (loanId: string) => {
    setApprovingLoan(loanId);
    try {
      await approveLoan({ loanId: loanId as any, approved: true, email: userEmail || undefined });
      toast.success("Loan approved successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to approve loan");
    } finally {
      setApprovingLoan(null);
    }
  };

  if (!loans) {
    return (
      <div className="flex justify-center items-center h-48">
        <div className="w-8 h-8 border-4 border-blue-200 dark:border-blue-800 rounded-full border-t-blue-600 animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Pending Payment Confirmations */}
      {showAll && isAdmin && pendingConfirmations && pendingConfirmations.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-yellow-200 dark:border-yellow-800 overflow-hidden">
          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border-b border-yellow-200 dark:border-yellow-800">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200">
                Pending Payment Confirmations
              </h3>
              <span className="ml-auto px-2 py-1 bg-yellow-200 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200 text-xs font-medium rounded-full">
                {pendingConfirmations.length}
              </span>
            </div>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {pendingConfirmations.map((payment: any) => (
              <div key={payment._id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900 dark:text-white">
                          MWK {formatCurrency(payment.amount)}
                        </span>
                        <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400 text-xs font-medium rounded-full">
                          Pending
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        From: {payment.borrowerName} (@{payment.borrowerUsername})
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Loan: MWK {formatCurrency(payment.loanAmount)}
                        {["pending", "approved"].includes(payment.status) && payment.loanRemaining > 0 && (
                          <> | Remaining: MWK {formatCurrency(payment.loanRemaining)}</>
                        )}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        Submitted: {formatDate(payment.submittedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex space-x-2 sm:ml-4">
                    <button
                      onClick={() => handleConfirmPayment(payment)}
                      disabled={confirmingPayment === payment._id || rejectingPayment === payment._id}
                      className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                    >
                      {confirmingPayment === payment._id ? (
                        <>
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Processing...
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Confirm
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => handleRejectPayment(payment)}
                      disabled={confirmingPayment === payment._id || rejectingPayment === payment._id}
                      className="px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                    >
                      {rejectingPayment === payment._id ? (
                        <>
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Processing...
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                          Reject
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Loans List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {showAll ? "All Loans" : "My Loans"}
              </h3>

            <p className="text-sm text-gray-500 dark:text-gray-400">
                {filteredLoans?.length ?? 0} loan{(filteredLoans?.length ?? 0) !== 1 ? "s" : ""}
              </p>
            </div>
            
            {/* Toggle to show reversed transactions (admin only) */}
            {showAll && isAdmin && (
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
          </div>
        </div>

        {(!filteredLoans || filteredLoans.length === 0) ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-gray-500 dark:text-gray-400">
              {showAll && isAdmin && !showReversed ? "No active loans" : "No loans yet"}
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
              {showAll ? "No loan requests from members" : "Request a loan when you need financial support"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {filteredLoans.map((loan: any) => (
              <div
                key={loan._id}
                className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

                  <div className="flex items-start space-x-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      loan.reversed
                        ? "bg-gray-200 dark:bg-gray-600"
                        : loan.status === "approved"
                        ? "bg-green-100 dark:bg-green-900/30"
                        : loan.status === "rejected"
                        ? "bg-red-100 dark:bg-red-900/30"
                        : loan.status === "paid"
                        ? "bg-blue-100 dark:bg-blue-900/30"
                        : "bg-yellow-100 dark:bg-yellow-900/30"
                    }`}>
                      <svg className={`w-6 h-6 ${
                        loan.reversed
                          ? "text-gray-500 dark:text-gray-400"
                          : loan.status === "approved"
                          ? "text-green-600 dark:text-green-400"
                          : loan.status === "rejected"
                          ? "text-red-600 dark:text-red-400"
                          : loan.status === "paid"
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-yellow-600 dark:text-yellow-400"
                      }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900 dark:text-white">
                          MWK {formatCurrency(loan.amount)}
                        </span>
                        {loan.status === "approved" && loan.remainingAmount > 0 && !loan.reversed && (
                          <span className="text-sm ml-2 text-red-600 dark:text-red-400">
                            Remaining: MWK {formatCurrency(loan.remainingAmount)}
                          </span>
                        )}
                        {loan.reversed ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">
                            Completely Reversed
                          </span>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            loan.status === "approved"
                              ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400"
                              : loan.status === "rejected"
                              ? "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400"
                              : loan.status === "paid"
                              ? "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400"
                              : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400"
                          }`}>
                            {loan.status.charAt(0).toUpperCase() + loan.status.slice(1)}
                          </span>
                        )}
                      </div>

                      
                      {/* Pending Payment Alert */}
                      {loan.pendingPayment && (
                        <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                          <p className="text-xs text-yellow-800 dark:text-yellow-200">
                            <strong>Pending Payment:</strong> MWK {formatCurrency(loan.pendingPayment.amount)} from member
                          </p>
                        </div>
                      )}
                      
                      {/* Payment UI for borrower on approved loans */}
                      {loan.status === "approved" && currentMemberQuery && loan.borrowerId === currentMemberQuery._id && (
                        <PaymentWidget
                          loan={loan}
                          onPaymentSubmitted={() => {
                            // Trigger refresh
                          }}
                        />
                      )}
                      
                      {showAll && loan.borrowerName && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                          {loan.borrowerName} (@{loan.borrowerUsername})
                        </p>
                      )}
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        Requested: {formatDate(loan.requestedAt)}
                      </p>
                    </div>
                  </div>

                  {showAll && loan.status === "pending" && (
                    <div className="flex space-x-2 sm:ml-4">
                      <button
                        onClick={() => { void handleApproveWithLoading(loan._id); }}
                        disabled={approvingLoan === loan._id}
                        className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                      >
                        {approvingLoan === loan._id ? (
                          <>
                            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Approving...
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Approve
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => openRejectDialog(loan._id)}
                        className="px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Reject
                      </button>
                    </div>
                  )}
                  {currentMemberQuery && currentMemberRole === "sudoAccountant" && loan.status === "rejected" && (
                    <div className="flex space-x-2 sm:ml-4">
                      <button
                        onClick={() => openDeleteDialog(loan._id)}
                        className="px-3 py-1.5 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors flex items-center gap-1"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Delete
                      </button>
                    </div>
                  )}
                  
                  
                  
                  {/* Show reverse button for approved loans only (admin only, when toggle is on) - hide for paid loans */}
                  {showAll && isAdmin && showReversed && loan.status === "approved" && !loan.reversed && (
                    <button
                      onClick={() => {
                        setSelectedLoan(loan);
                        setReversalDialogOpen(true);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 text-sm font-medium rounded-lg hover:bg-orange-200 dark:hover:bg-orange-900/50 transition-colors mt-2 sm:mt-0"
                      title="Reverse this loan"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reverse
                    </button>
                  )}
                  
                  
                  {/* Show reversed badge (only when toggle is on) */}
                  {loan.reversed && showReversed && (
                    <div className="flex flex-col items-start mt-2 sm:mt-0">
                      <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-bold rounded-full">
                        <RotateCcw className="w-3 h-3" />
                        Completely Reversed
                      </span>
                      {loan.reversalReason && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xs truncate" title={loan.reversalReason}>
                          Reason: {loan.reversalReason}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reject Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={rejectDialogOpen}
        title="Reject Loan Request"
        message="Are you sure you want to reject this loan request? This action will record the rejection."
        confirmText="Reject"
        cancelText="Keep"
        confirmVariant="danger"
        icon={
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        }
        onConfirm={handleRejectConfirm}
        onCancel={() => {
          setRejectDialogOpen(false);
          setPendingItem(null);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={deleteDialogOpen}
        title="Delete Loan Request"
        message="Are you sure you want to permanently delete this rejected loan request? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
        icon={
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        }
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setPendingItem(null);
        }}
      />

      {/* Confirm Payment Dialog */}
      <ConfirmationDialog
        isOpen={confirmPaymentDialogOpen}
        title="Confirm Payment"
        message={`Are you sure you want to confirm this payment of MWK ${formatCurrency(pendingItem?.data?.amount || 0)}? This will update the loan balance and member contributions.`}
        confirmText="Confirm Payment"
        cancelText="Cancel"
        confirmVariant="primary"
        icon={
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
        onConfirm={async () => {
          // Use ref to get the current pending item (avoids stale closure)
          const currentPendingItem = pendingItemRef.current;
          
          if (!currentPendingItem || currentPendingItem.type !== "payment") {
            toast.error("No payment selected");
            setConfirmPaymentDialogOpen(false);
            return;
          }
          
          const paymentId = currentPendingItem.data._id;
          setConfirmingPayment(paymentId);
          try {
            await confirmLoanPayment({ paymentId, email: userEmail || undefined });
            toast.success("Payment confirmed successfully");
            setConfirmPaymentDialogOpen(false);
            setPendingItem(null);
            pendingItemRef.current = null;
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to confirm payment");
          } finally {
            setConfirmingPayment(null);
          }
        }}
        onCancel={() => {
          setConfirmPaymentDialogOpen(false);
          setPendingItem(null);
          pendingItemRef.current = null;
        }}
      />

      {/* Reject Payment Dialog */}
      <ConfirmationDialog
        isOpen={rejectPaymentDialogOpen}
        title="Reject Payment"
        message="Are you sure you want to reject this payment? The member will be notified."
        confirmText="Reject Payment"
        cancelText="Keep Pending"
        confirmVariant="danger"
        icon={
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
        onConfirm={async () => {
          // Use ref to get the current pending item (avoids stale closure)
          const currentPendingItem = pendingItemRef.current;
          if (!currentPendingItem || currentPendingItem.type !== "payment") return;
          const paymentId = currentPendingItem.data._id;
          setRejectingPayment(paymentId);
          try {
            await rejectLoanPayment({ paymentId, email: userEmail || undefined });
            toast.success("Payment rejected");
            setRejectPaymentDialogOpen(false);
            setPendingItem(null);
            pendingItemRef.current = null;
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to reject payment");
          } finally {
            setRejectingPayment(null);
          }
        }}
        onCancel={() => {
          setRejectPaymentDialogOpen(false);
          setPendingItem(null);
          pendingItemRef.current = null;
        }}
      />

      {/* Reversal Dialog for Loans */}
      <ReversalDialog
        isOpen={reversalDialogOpen}
        onClose={() => {
          setReversalDialogOpen(false);
          setSelectedLoan(null);
        }}
        type="loan"
        item={selectedLoan || {}}
        onReversed={() => {
          // Loans will auto-refetch due to Convex reactive queries
        }}
      />
    </div>
  );
}

