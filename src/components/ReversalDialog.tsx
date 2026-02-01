import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface ReversalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  type: "contribution" | "loan" | "loanPayment";
  item: {
    _id: any;
    amount?: number;
    month?: string;
    status?: string;
    borrowerName?: string;
    borrowerUsername?: string;
    memberName?: string;
    memberUsername?: string;
  };
  onReversed?: () => void;
}

export function ReversalDialog({
  isOpen,
  onClose,
  type,
  item,
  onReversed,
}: ReversalDialogProps) {
  const [reason, setReason] = useState("");
  const [isReversing, setIsReversing] = useState(false);

  const reverseContribution = useMutation(api.contributions.reverseContribution);
  const reverseLoan = useMutation(api.loans.reverseLoan);
  const reverseLoanPayment = useMutation(api.loans.reverseLoanPayment);

  const handleReverse = async () => {
    if (!reason.trim()) {
      toast.error("Please provide a reason for reversal");
      return;
    }

    setIsReversing(true);
    try {
      let result;
      
      if (type === "contribution") {
        result = await reverseContribution({
          contributionId: item._id,
          reason: reason.trim(),
        });
      } else if (type === "loan") {
        result = await reverseLoan({
          loanId: item._id,
          reason: reason.trim(),
        });
      } else if (type === "loanPayment") {
        result = await reverseLoanPayment({
          paymentId: item._id,
          reason: reason.trim(),
        });
      }

      toast.success(
        type === "contribution" 
          ? "Contribution completely reversed!"
          : type === "loan"
          ? "Loan completely reversed!"
          : "Payment completely reversed!"
      );
      
      onReversed?.();
      onClose();
      setReason("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reverse");
    } finally {
      setIsReversing(false);
    }
  };

  if (!isOpen) return null;

  const itemName = type === "contribution" 
    ? `contribution for ${item.month}`
    : type === "loan"
    ? `loan for ${item.borrowerName || item.borrowerUsername || "member"}`
    : `payment of MWK ${item.amount?.toLocaleString()}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fadeIn"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scaleIn m-4">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-red-700 p-4 sm:p-6">
          <div className="flex items-center">
            <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center mr-4 flex-shrink-0">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Completely Reverse Transaction</h3>
              <p className="text-red-100 text-sm mt-0.5">This action cannot be undone</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-6">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <h4 className="font-bold text-red-800 dark:text-red-200 mb-1">⚠️ Irreversible Action</h4>
                <p className="text-sm text-red-700 dark:text-red-300">
                  You are about to <strong>completely reverse</strong> {itemName}. This will update member balances and exclude this transaction from reports.
                </p>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
              Reason for reversal <span className="text-red-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter the reason why this transaction is being completely reversed..."
              className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-900 dark:text-white resize-none"
              rows={4}
            />
            {reason && reason.trim().length < 10 && (
              <p className="text-red-500 text-xs mt-1">Please provide at least 10 characters for the reason</p>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isReversing}
              className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleReverse}
              disabled={isReversing || reason.trim().length < 10}
              className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-colors flex items-center justify-center"
            >
              {isReversing ? (
                <>
                  <svg className="animate-spin w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Reversing...
                </>
              ) : (
                "Completely Reverse"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

