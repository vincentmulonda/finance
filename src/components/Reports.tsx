import { useState } from "react";
import { useQuery } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { exportCashBookToWord, CashBookData } from "../lib/docxExport";

export function Reports() {
  const { user } = useUser();
  const userEmail = user?.primaryEmailAddress?.emailAddress || "";

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [activeTab, setActiveTab] = useState<"cashbook" | "interest" | "comprehensive">("cashbook");

// Always call useQuery at the top level
  const currentMember = useQuery(
    api.members.getMemberByEmailIncludeInactive,
    userEmail ? { email: userEmail } : "skip"
  ) as { role: string } | null | undefined;

  const reportsVisibility = useQuery((api.settings as any).getReportsVisibility);
  
  // Cast to any to avoid TypeScript issues with role checking
  const memberRole = currentMember?.role;
  const isAdmin = memberRole === "sudoAccountant" || memberRole === "accountant";
  const reportsEnabled = reportsVisibility?.enabled !== false;
  const showReports = isAdmin || reportsEnabled;

  // These queries should only run if showReports is true
  const reportArgs = showReports ? (userEmail ? { month: selectedMonth, email: userEmail } : { month: selectedMonth }) : "skip";
  const cashbookReport = useQuery(api.reports.getCashbookReport as any, reportArgs);
  const interestReport = useQuery(api.reports.getInterestAccumulationReport as any, reportArgs);
  const comprehensiveReport = useQuery(api.reports.getComprehensiveReport as any, reportArgs);





  // Show loading state while member is being fetched
  if (currentMember === undefined) {
    return (
      <div className="space-y-8">
        <h3 className="text-lg font-semibold">Reports & Downloads</h3>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
          <div className="flex justify-center items-center py-12">
            <p className="text-gray-600 dark:text-gray-400">Loading reports...</p>
          </div>
        </div>
      </div>
    );
  }

  // If user is not authenticated, show access denied
  if (!currentMember) {
    return (
      <div className="space-y-8">
        <h3 className="text-lg font-semibold">Reports & Downloads</h3>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
          <p className="text-gray-600 dark:text-gray-400">Access denied. Please log in.</p>
        </div>
      </div>
    );
  }

  const generateCashbookText = (report: NonNullable<typeof cashbookReport>) => {
    let text = `CASH BOOK REPORT - ${report.month}\n`;
    text += `Generated: ${new Date(report.generatedAt).toLocaleString()}\n`;
    text += `${"=".repeat(65)}\n\n`;

    text += `Date        | Particulars                    |     DR      |     CR      |    Balance\n`;
    text += `${"-".repeat(65)}\n`;
    
    (report.entries as any[]).forEach((entry: any) => {
      const date = new Date(entry.date).toLocaleDateString();
      const particulars = entry.particulars.substring(0, 28).padEnd(28);
      const dr = entry.dr > 0 ? entry.dr.toLocaleString().padStart(10) : "".padStart(10);
      const cr = entry.cr > 0 ? entry.cr.toLocaleString().padStart(10) : "".padStart(10);
      const balance = entry.balance.toLocaleString().padStart(10);
      text += `${date.padEnd(10)} | ${particulars} | ${dr} | ${cr} | ${balance}\n`;
    });

    text += `${"-".repeat(65)}\n`;
    text += `\nTOTALS:\n`;
    text += `Total DR:  MWK ${report.summary.totalDebits.toLocaleString()}\n`;
    text += `Total CR:  MWK ${report.summary.totalCredits.toLocaleString()}\n`;
    text += `Balance:   MWK ${report.summary.netPosition.toLocaleString()}\n`;
    return text;
  };

  const generateInterestText = (report: NonNullable<typeof interestReport>) => {
    let text = `INTEREST ACCUMULATION REPORT - ${report.month}\n`;
    text += `Generated: ${new Date(report.generatedAt).toLocaleString()}\n\n`;

    text += `MONTHLY SUMMARY\n`;
    text += `${"-".repeat(40)}\n`;
    text += `Loans Issued: ${report.monthlySummary.loansIssued}\n`;
    text += `Interest Accrued: MWK ${report.monthlySummary.interestAccrued.toLocaleString()}\n`;
    text += `Interest Collected: MWK ${report.monthlySummary.interestCollected.toLocaleString()}\n`;
    text += `Net Interest: MWK ${report.monthlySummary.netInterest.toLocaleString()}\n\n`;

    text += `CUMULATIVE SUMMARY\n`;
    text += `${"-".repeat(40)}\n`;
    text += `Total Principal Loand: MWK ${report.cumulativeSummary.totalPrincipalLoaned.toLocaleString()}\n`;
    text += `Total Interest Earned: MWK ${report.cumulativeSummary.totalInterestEarned.toLocaleString()}\n`;
    text += `Total Interest Collected: MWK ${report.cumulativeSummary.totalInterestCollected.toLocaleString()}\n`;
    text += `Pending Interest: MWK ${report.cumulativeSummary.totalInterestPending.toLocaleString()}\n`;
    text += `Recovery Rate: ${report.cumulativeSummary.recoveryRate.toFixed(1)}%\n\n`;

    text += `LOAN DETAILS\n`;
    text += `${"-".repeat(40)}\n`;
    (report.loans as any[]).forEach((loan: any) => {
      text += `\n${loan.borrowerName} (@${loan.borrowerUsername})\n`;
      text += `  Principal: MWK ${loan.principal.toLocaleString()}\n`;
      text += `  Interest: MWK ${loan.totalInterest.toLocaleString()}\n`;
      text += `  Status: ${loan.status}\n`;
    });
    return text;
  };

  const downloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCashBookWord = async (report: NonNullable<typeof cashbookReport>) => {
    const entries = (report.entries as any[]).map((entry: any) => ({
      date: entry.date,
      description: entry.particulars,
      amount: entry.dr > 0 ? entry.dr : entry.cr,
      type: entry.dr > 0 ? "loan_issued" as const : "contribution" as const,
      balance: entry.balance
    }));

    const cashBookData: CashBookData = {
      entries,
      totalContributions: report.summary.contributions,
      totalLoans: report.summary.totalDebits,
      totalRepayments: report.summary.loanPayments,
      finalBalance: report.summary.netPosition,
      dateRange: {
        start: report.month,
        end: report.month
      }
    };

    await exportCashBookToWord(cashBookData);
  };

  if (!showReports) {
    return (
      <div className="space-y-8">
        <h3 className="text-lg font-semibold">Reports & Downloads</h3>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
          <p className="text-gray-600 dark:text-gray-400">Reports are hidden for members.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h3 className="text-lg font-semibold">Reports & Downloads</h3>

      <div className="flex items-center space-x-4">
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-md"
        />
      </div>

      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          <button
            onClick={() => setActiveTab("cashbook")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "cashbook"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 dark:text-gray-400"
            }`}
          >
            Cash Book (DR/CR)
          </button>
          <button
            onClick={() => setActiveTab("interest")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "interest"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 dark:text-gray-400"
            }`}
          >
            Interest Accumulation
          </button>
          <button
            onClick={() => setActiveTab("comprehensive")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "comprehensive"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 dark:text-gray-400"
            }`}
          >
            Comprehensive
          </button>
        </nav>
      </div>

      {activeTab === "cashbook" && cashbookReport && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => downloadCashBookWord(cashbookReport)}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export Word Document
            </button>
            <button
              onClick={() => downloadText(`cashbook-${cashbookReport.month}.txt`, generateCashbookText(cashbookReport))}
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors font-medium flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              Export Text
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 border border-red-200 dark:border-red-800/30">
              <p className="text-sm text-red-700 dark:text-red-400 font-medium">Total DR (Loans Issued)</p>
              <p className="text-2xl font-bold text-red-800 dark:text-red-300">MWK {cashbookReport.summary.totalDebits.toLocaleString()}</p>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 border border-green-200 dark:border-green-800/30">
              <p className="text-sm text-green-700 dark:text-green-400 font-medium">Total CR (Contributions)</p>
              <p className="text-2xl font-bold text-green-800 dark:text-green-300">MWK {cashbookReport.summary.contributions.toLocaleString()}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800/30">
              <p className="text-sm text-blue-700 dark:text-blue-400 font-medium">Total CR (Loan Payments)</p>
              <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">MWK {cashbookReport.summary.loanPayments.toLocaleString()}</p>
            </div>
            <div className={`rounded-lg p-4 border ${
              cashbookReport.summary.netPosition >= 0
                ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/30"
                : "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800/30"
            }`}>
              <p className={`text-sm font-medium ${
                cashbookReport.summary.netPosition >= 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-orange-700 dark:text-orange-400"
              }`}>Net Position (CR - DR)</p>
              <p className={`text-2xl font-bold ${
                cashbookReport.summary.netPosition >= 0
                  ? "text-emerald-800 dark:text-emerald-300"
                  : "text-orange-800 dark:text-orange-300"
              }`}>MWK {cashbookReport.summary.netPosition.toLocaleString()}</p>
            </div>
          </div>

          <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800/30">
            <h5 className="font-medium text-purple-800 dark:text-purple-300 mb-3">Interest Summary</h5>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-purple-600 dark:text-purple-400">Earned</p>
                <p className="text-xl font-bold text-purple-700 dark:text-purple-400">MWK {cashbookReport.summary.totalInterestEarned.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-purple-600 dark:text-purple-400">Collected</p>
                <p className="text-xl font-bold text-purple-700 dark:text-purple-400">MWK {cashbookReport.summary.totalInterestCollected.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-purple-600 dark:text-purple-400">Pending</p>
                <p className="text-xl font-bold text-orange-700 dark:text-orange-400">MWK {cashbookReport.summary.pendingInterest.toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Traditional Cash Book Table */}
          {cashbookReport.entries.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="p-4 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                <h5 className="font-semibold text-gray-800 dark:text-gray-200">Cash Book Ledger</h5>
                <p className="text-sm text-gray-500 dark:text-gray-400">Traditional accounting format with DR, CR, and Balance columns</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100 dark:bg-gray-700/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Date</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Particulars</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-red-700 dark:text-red-400 uppercase">DR (MWK)</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-green-700 dark:text-green-400 uppercase">CR (MWK)</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Balance (MWK)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {(cashbookReport.entries as any[]).map((entry: any) => (
                      <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                          {new Date(entry.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                          {entry.particulars}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-medium text-red-700 dark:text-red-400">
                          {entry.dr > 0 ? entry.dr.toLocaleString() : "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-medium text-green-700 dark:text-green-400">
                          {entry.cr > 0 ? entry.cr.toLocaleString() : "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-medium text-gray-900 dark:text-white">
                          {entry.balance.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                    {/* Totals Row */}
                    <tr className="bg-gray-100 dark:bg-gray-700 font-bold">
                      <td colSpan={2} className="px-4 py-3 text-right text-sm text-gray-700 dark:text-gray-300">TOTALS</td>
                      <td className="px-4 py-3 text-right text-sm text-red-700 dark:text-red-400">
                        {cashbookReport.summary.totalDebits.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-green-700 dark:text-green-400">
                        {cashbookReport.summary.totalCredits.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-700 dark:text-gray-300">
                        {cashbookReport.summary.netPosition.toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "interest" && interestReport && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h4 className="font-medium">Interest Accumulation Report</h4>
            <button
              onClick={() => downloadText(`interest-report-${interestReport.month}.txt`, generateInterestText(interestReport))}
              className="bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700 transition-colors font-medium"
            >
              Download Interest Report
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800/30">
              <p className="text-sm text-blue-600 dark:text-blue-400">Loans Issued</p>
              <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{interestReport.monthlySummary.loansIssued}</p>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 border border-green-200 dark:border-green-800/30">
              <p className="text-sm text-green-600 dark:text-green-400">Interest Accrued</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-400">MWK {interestReport.monthlySummary.interestAccrued.toLocaleString()}</p>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800/30">
              <p className="text-sm text-purple-600 dark:text-purple-400">Interest Collected</p>
              <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">MWK {interestReport.monthlySummary.interestCollected.toLocaleString()}</p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-4 border border-emerald-200 dark:border-emerald-800/30">
              <p className="text-sm text-emerald-600 dark:text-emerald-400">Recovery Rate</p>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{interestReport.cumulativeSummary.recoveryRate.toFixed(1)}%</p>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Member</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Principal</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Interest</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Paid</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Pending</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {(interestReport.loans as any[]).map((loan: any) => (
                  <tr key={loan.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                      {loan.borrowerName} (@{loan.borrowerUsername})
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium text-gray-900 dark:text-white">
                      MWK {loan.principal.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium text-purple-700 dark:text-purple-400">
                      MWK {loan.totalInterest.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-green-600 dark:text-green-400">
                      MWK {loan.interestPaid.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-orange-600 dark:text-orange-400">
                      MWK {loan.interestRemaining.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        loan.status === "paid"
                          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                          : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                      }`}>
                        {loan.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "comprehensive" && comprehensiveReport && (
        <div className="space-y-6">
          <h4 className="font-medium">Comprehensive Monthly Report - {comprehensiveReport.month}</h4>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 border border-green-200 dark:border-green-800/30">
              <p className="text-sm text-green-600 dark:text-green-400">Contributions</p>
              <p className="text-xl font-bold text-green-700 dark:text-green-400">MWK {comprehensiveReport.summary.totalContributions.toLocaleString()}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800/30">
              <p className="text-sm text-blue-600 dark:text-blue-400">Loans Provided</p>
              <p className="text-xl font-bold text-blue-700 dark:text-blue-400">MWK {comprehensiveReport.summary.totalLoansProvided.toLocaleString()}</p>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800/30">
              <p className="text-sm text-purple-600 dark:text-purple-400">Total Payable</p>
              <p className="text-xl font-bold text-purple-700 dark:text-purple-400">MWK {comprehensiveReport.summary.totalPayable.toLocaleString()}</p>
            </div>
            <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-4 border border-orange-200 dark:border-orange-800/30">
              <p className="text-sm text-orange-600 dark:text-orange-400">Outstanding</p>
              <p className="text-xl font-bold text-orange-700 dark:text-orange-400">MWK {comprehensiveReport.summary.totalOutstanding.toLocaleString()}</p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-4 border border-emerald-200 dark:border-emerald-800/30">
              <p className="text-sm text-emerald-600 dark:text-emerald-400">Payments</p>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">MWK {comprehensiveReport.summary.totalLoanPayments.toLocaleString()}</p>
            </div>
            <div className={`rounded-lg p-4 border ${
              comprehensiveReport.summary.netPosition >= 0
                ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/30"
                : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/30"
            }`}>
              <p className={`text-sm ${
                comprehensiveReport.summary.netPosition >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400"
              }`}>Net Position</p>
              <p className={`text-xl font-bold ${
                comprehensiveReport.summary.netPosition >= 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-red-700 dark:text-red-400"
              }`}>MWK {comprehensiveReport.summary.netPosition.toLocaleString()}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


