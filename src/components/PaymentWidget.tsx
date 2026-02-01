import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface Props {
  loan: any;
  onPaymentSubmitted?: () => void;
}

export default function PaymentWidget({ loan, onPaymentSubmitted }: Props) {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [payAmount, setPayAmount] = useState("");
  const [loading, setLoading] = useState(false);

  const submitLoanPayment = useMutation(api.loans.submitLoanPayment);

  const myPaymentSubmissions = useQuery(
    loan ? (api.loans.getMyPaymentSubmissions as any) : undefined
  );

  const formatCurrency = (value: string) => {
    const num = parseInt(value.replace(/,/g, "")) || 0;
    return new Intl.NumberFormat("en-US").format(num);
  };

  const numeric = () => parseInt(payAmount.replace(/,/g, "")) || 0;
  const remainingAmount = loan.remainingAmount ?? loan.totalPayable ?? loan.amount;

  // Get pending payment for this loan
  const pendingPayment = myPaymentSubmissions?.find(
    (p: any) => p.loanId === loan._id && p.status === "pending"
  );

  // Get recent confirmed/rejected payments for this loan
  const recentPayments = myPaymentSubmissions?.filter(
    (p: any) => p.loanId === loan._id && p.status !== "pending"
  ).slice(0, 3);

  const handleSubmitPayment = async () => {
    const amt = numeric();
    if (amt <= 0) return toast.error("Enter a valid payment amount");
    if (amt > remainingAmount) return toast.error(`Payment cannot exceed remaining balance of MWK ${formatCurrency(String(remainingAmount))}`);

    setLoading(true);
    try {
      await submitLoanPayment({
        email: userEmail,
        loanId: loan._id,
        amount: amt,
        paymentProof: undefined,
      });

      toast.success("Payment submitted! Waiting for admin confirmation.");
      setPayAmount("");
      onPaymentSubmitted?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to submit payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-3 space-y-3">
      {/* Pending Payment Status */}
      {pendingPayment && (
        <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
              Payment of MWK {formatCurrency(String(pendingPayment.amount))} pending confirmation
            </span>
          </div>
          <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
            Submitted: {new Date(pendingPayment.submittedAt).toLocaleString()}
          </p>
        </div>
      )}

      {/* Recent Payment History */}
      {recentPayments && recentPayments.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Recent Payments</p>
          {recentPayments.map((payment: any) => (
            <div key={payment._id} className={`text-xs p-2 rounded ${
              payment.status === "confirmed" 
                ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
                : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
            }`}>
              <div className="flex justify-between">
                <span>MWK {formatCurrency(String(payment.amount))}</span>
                <span className="capitalize">{payment.status}</span>
              </div>
              <div className="flex justify-between text-gray-500 dark:text-gray-400">
                <span>{new Date(payment.submittedAt).toLocaleDateString()}</span>
                {payment.confirmedAt && <span>Confirmed: {new Date(payment.confirmedAt).toLocaleDateString()}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Payment Form - only show if no pending payment */}
      {!pendingPayment && loan.status === "approved" && (
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={payAmount}
              onChange={(e) => setPayAmount(formatCurrency(e.target.value.replace(/\D/g, "")))}
              placeholder={`Max: MWK ${formatCurrency(String(remainingAmount))}`}
              className="w-full sm:w-40 pl-3 pr-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              onClick={handleSubmitPayment}
              disabled={loading || numeric() <= 0}
              className="px-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {loading ? "Submitting..." : "Submit Payment"}
            </button>
          </div>
        </div>
      )}

      {loan.status !== "approved" && !pendingPayment && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Loan must be approved to make payments
        </p>
      )}
    </div>
  );
}

