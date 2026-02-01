import { useState, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function LoanRequest() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [repaymentPeriod, setRepaymentPeriod] = useState("1");
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const requestLoan = useMutation(api.loans.requestLoan);
  // Always call useQuery at the top level
  const currentMemberQuery = useQuery(
    api.members.getMemberByEmail,
    userEmail ? { email: userEmail } : undefined
  );
  const currentMember = currentMemberQuery as { totalContributed: number } | null | undefined;
  // Only call getMyLoans query when user has email
  const myLoans = useQuery(
    userEmail ? api.loans.getMyLoans : undefined,
    userEmail ? { email: userEmail } : undefined
  ) || [];

  const outstanding = useMemo(() => {
    return (myLoans || []).reduce((s: number, l: any) => {
      // Only count active (non-reversed) loans
      if (l.reversed) return s;
      const rem = (l.remainingAmount ?? l.totalPayable ?? l.amount) || 0;
      return s + rem;
    }, 0);
  }, [myLoans]);

  const available = useMemo(() => {
    return Math.max(0, (currentMember?.totalContributed ?? 0) - outstanding);
  }, [currentMember, outstanding]);

  const quickAmounts = [6000, 8000, 10000, 12000];
  // Restrict repayment period to 1 month only
  const repaymentOptions = [
    { value: "1", label: "1 month" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseInt(amount.replace(/,/g, ""));

    if (!amountNum || amountNum <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    if (amountNum < 3000) {
      toast.error("Minimum loan amount is MWK 3,000");
      return;
    }

    if (amountNum > available) {
      toast.error(`Requested amount exceeds available balance of MWK ${available.toLocaleString()}`);
      return;
    }

    setIsLoading(true);
    try {
      await requestLoan({
        email: userEmail,
        amount: amountNum,
        repaymentPeriodMonths: parseInt(repaymentPeriod),
        reason: reason || undefined,
      });
      toast.success("Loan request submitted successfully! Awaiting admin approval.");
      setAmount("");
      setReason("");
      setRepaymentPeriod("1");
      setShowAdvanced(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to request loan");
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
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-12 h-12 bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/30">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Request a Loan</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">Get financial support when you need it</p>
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Quick Amounts
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {quickAmounts.map((quickAmount) => (
            <button
              key={quickAmount}
              type="button"
              onClick={() => setAmount(formatCurrency(String(quickAmount)))}
              className={`py-2 px-1 sm:px-3 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200 ${
                parseInt(amount.replace(/,/g, "")) === quickAmount
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            >
              MWK {(quickAmount / 1000).toFixed(0)}K
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void handleSubmit(e); }} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Loan Amount (MWK)
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <span className="text-gray-500 dark:text-gray-400 font-medium">MK</span>
            </div>
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(formatCurrency(e.target.value.replace(/\D/g, "")))}
              placeholder="Enter loan amount"
              className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-lg font-semibold text-gray-900 dark:text-white"
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-gray-400 text-sm">.00</span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Repayment Period
          </label>
          <select
            value={repaymentPeriod}
            onChange={(e) => setRepaymentPeriod(e.target.value)}
            className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-gray-900 dark:text-white"
          >
            {repaymentOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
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
            {showAdvanced ? "Hide" : "Show"} reason for loan
          </button>
        </div>

        {showAdvanced && (
          <div className="animate-fadeIn">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Reason for Loan (Optional)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you need this loan..."
              rows={3}
              className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none text-gray-900 dark:text-white placeholder-gray-400"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || ((parseInt(amount.replace(/,/g, "")) || 0) < 3000) || (parseInt(amount.replace(/,/g, "")) || 0) > available}
          className="w-full bg-gradient-to-r from-amber-600 to-orange-600 text-white py-4 px-6 rounded-xl hover:from-amber-700 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Submitting Request...</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Submit Loan Request</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-3 text-sm text-gray-700 dark:text-gray-300">
        Available balance: <span className="font-medium">MWK {new Intl.NumberFormat("en-US").format(available)}</span>
      </div>

      <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800/30">
        <div className="flex items-start space-x-3">
          <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <h4 className="text-sm font-medium text-amber-800 dark:text-amber-300">Approval Required</h4>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
              All loan requests require admin approval. Interest rates and terms apply. Please ensure you can meet the repayment schedule.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

