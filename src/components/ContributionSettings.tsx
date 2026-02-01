import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { 
  Calendar, 
  DollarSign, 
  Clock, 
  History, 
  Settings,
  CheckCircle,
  XCircle,
  AlertCircle,
  Plus,
  Timer
} from "lucide-react";

// Helper function to get days in a month
function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Helper function to get the valid deadline day for a given month
function getValidDeadlineDay(year: number, month: number, preferredDay: number): number {
  const daysInMonth = getDaysInMonth(year, month);
  return Math.min(preferredDay, daysInMonth);
}

export default function ContributionSettings() {
  const { user } = useUser();
  const userEmail = user?.emailAddresses?.[0]?.emailAddress || "";

  // All hooks must be at the top level - no conditional hooks allowed
  const [activeTab, setActiveTab] = useState<"submit" | "history" | "settings">("submit");
  const [amount, setAmount] = useState("");
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [description, setDescription] = useState("");
  const [defaultAmount, setDefaultAmount] = useState(5000);
  const [isAutoSubmitEnabled, setIsAutoSubmitEnabled] = useState(true);
  const [preferredDay, setPreferredDay] = useState(28);

  // Always call useQuery at the top level
  const calendarSettings = useQuery(
    api.contributionCalendar.getContributionCalendarSettings, 
    userEmail ? { email: userEmail } : undefined
  );
  const contributionHistory = useQuery(api.contributionCalendar.getMyContributionHistory);
  const checkContribution = useQuery(api.contributionCalendar.checkContributionForMonth, { month });
  
  const updateSettings = useMutation(api.contributionCalendar.updateContributionCalendarSettings);
  const submitManualContribution = useMutation(api.contributionCalendar.submitManualContribution);

  // Check if user is authenticated after all hooks
  if (!user || !userEmail) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold text-red-600 dark:text-red-400 mb-4">Authentication Required</h2>
          <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm">Please sign in to access contribution settings.</p>
        </div>
      </div>
    );
  }

  const isLoading = calendarSettings === undefined || contributionHistory === undefined || checkContribution === undefined;

  // Calculate days remaining until next contribution deadline
  const nextDeadline = useMemo(() => {
    if (!calendarSettings) return null;
    
    const now = new Date();
    const currentDay = now.getDate();
    const preferredDayOfMonth = calendarSettings.preferredDayOfMonth || 28;
    
    // Find the next deadline date with proper day handling for each month
    let deadlineDate: Date;
    if (currentDay <= preferredDayOfMonth) {
      deadlineDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        getValidDeadlineDay(now.getFullYear(), now.getMonth(), preferredDayOfMonth)
      );
    } else {
      deadlineDate = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        getValidDeadlineDay(now.getFullYear(), now.getMonth() + 1, preferredDayOfMonth)
      );
    }
    
    // Calculate days remaining
    const timeDiff = deadlineDate.getTime() - now.getTime();
    const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
    
    return {
      date: deadlineDate,
      daysRemaining: Math.max(0, daysRemaining),
      month: `${deadlineDate.getFullYear()}-${String(deadlineDate.getMonth() + 1).padStart(2, '0')}`
    };
  }, [calendarSettings]);

  // Find the latest approved contribution
  const latestApprovedContribution = useMemo(() => {
    if (!contributionHistory) return null;
    return contributionHistory.find((c: any) => c.status === "approved");
  }, [contributionHistory]);

  // Check if user has an approved contribution for current/next period
  const hasActiveContribution = useMemo(() => {
    if (!contributionHistory || !nextDeadline) return false;
    
    // Check if there's an approved contribution for this month or next month
    const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const nextMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 2).padStart(2, '0')}`;
    
    return contributionHistory.some((c: any) => 
      c.status === "approved" && (c.month === currentMonth || c.month === nextMonth)
    );
  }, [contributionHistory, nextDeadline]);

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitManualContribution({
        email: userEmail || undefined,
        amount: parseFloat(amount),
        month,
        description: description || undefined,
      });
      toast.success("Contribution submitted successfully! Waiting for admin approval.");
      setAmount("");
      setDescription("");
    } catch (error: any) {
      toast.error(error?.message || "Failed to submit contribution");
    }
  };

  const handleSaveSettings = async () => {
    try {
      await updateSettings({
        email: userEmail,
        defaultAmount: parseFloat(String(defaultAmount)),
        isAutoSubmitEnabled,
        preferredDayOfMonth: preferredDay,
      });
      toast.success("Settings saved successfully!");
    } catch (error: any) {
      toast.error(error?.message || "Failed to save settings. Please try again.");
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-MW', {
      style: 'currency',
      currency: 'MWK',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle className="w-3 h-3" />
            Approved
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="w-3 h-3" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400">
            {status}
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
        <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
        <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Next Contribution Deadline Banner */}
      {nextDeadline && calendarSettings?.hasSettings && (
        <div className={`p-4 rounded-lg border ${
          hasActiveContribution 
            ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800" 
            : "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800"
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {hasActiveContribution ? (
                <div className="p-2 bg-green-500 rounded-full">
                  <CheckCircle className="w-5 h-5 text-white" />
                </div>
              ) : (
                <div className="p-2 bg-blue-500 rounded-full">
                  <Timer className="w-5 h-5 text-white" />
                </div>
              )}
              <div>
                {hasActiveContribution ? (
                  <>
                    <p className="font-medium text-green-900 dark:text-green-100">
                      You're all set for this period!
                    </p>
                    <p className="text-sm text-green-700 dark:text-green-400">
                      Your contribution for {latestApprovedContribution?.month} has been approved.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-blue-900 dark:text-blue-100">
                      Next contribution due in {nextDeadline.daysRemaining} days
                    </p>
                    <p className="text-sm text-blue-700 dark:text-blue-400">
                      Deadline: {nextDeadline.date.toLocaleDateString('en-US', { 
                        month: 'long', 
                        day: 'numeric', 
                        year: 'numeric' 
                      })}
                    </p>
                  </>
                )}
              </div>
            </div>
            <div className={`text-2xl font-bold ${
              hasActiveContribution 
                ? "text-green-600 dark:text-green-400" 
                : "text-blue-600 dark:text-blue-400"
            }`}>
              {hasActiveContribution ? "✓" : `${nextDeadline.daysRemaining}d`}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Contributions</h3>
        <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
          <button
            onClick={() => setActiveTab("submit")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === "submit"
                ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            Submit
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === "history"
                ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            History
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === "settings"
                ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            Settings
          </button>
        </div>
      </div>

      {/* Submit Contribution Tab */}
      {activeTab === "submit" && (
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-100">Manual Contribution</h4>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  Submit a contribution manually. This will be pending until admin approval.
                </p>
              </div>
            </div>
          </div>

          {checkContribution?.hasContribution && checkContribution?.contribution && (
            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                <div>
                  <h4 className="font-medium text-yellow-900 dark:text-yellow-100">Contribution Already Exists</h4>
                  <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                    You already have a contribution for {month}: {formatCurrency(checkContribution.contribution.amount)} ({checkContribution.contribution.status})
                  </p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitManual} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Contribution Amount (MWK)
              </label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  min="100"
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Month
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a note about this contribution..."
                rows={2}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={checkContribution?.hasContribution}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Submit Contribution
            </button>
          </form>
        </div>
      )}

      {/* History Tab */}
      {activeTab === "history" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <History className="w-4 h-4" />
            <span>{contributionHistory.length} contribution(s) found</span>
          </div>

          {contributionHistory.length === 0 ? (
            <div className="text-center py-8">
              <History className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400">No contributions yet</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                Submit your first contribution using the Submit tab
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {contributionHistory.map((contribution: any) => (
                <div
                  key={contribution.id}
                  className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                        <DollarSign className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {formatCurrency(contribution.amount)}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {contribution.month}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {getStatusBadge(contribution.status)}
                    </div>
                  </div>
                  {contribution.description && (
                    <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                      {contribution.description}
                    </p>
                  )}
                  <div className="mt-2 flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                    <span>Submitted: {formatDate(contribution.submittedAt)}</span>
                    {contribution.approvedAt && (
                      <span>Approved: {formatDate(contribution.approvedAt)}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === "settings" && (
        <div className="space-y-4">
          <div className="p-4 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div className="flex items-start gap-3">
              <Settings className="w-5 h-5 text-gray-600 dark:text-gray-400 mt-0.5" />
              <div>
                <h4 className="font-medium text-gray-900 dark:text-white">Contribution Calendar Settings</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Configure your automatic contribution schedule
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Default Contribution Amount (MWK)
              </label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="number"
                  value={defaultAmount}
                  onChange={(e) => setDefaultAmount(parseFloat(e.target.value))}
                  min="100"
                  step="100"
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Minimum amount is MWK 100
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Preferred Day of Month
              </label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <select
                  value={preferredDay}
                  onChange={(e) => setPreferredDay(parseInt(e.target.value))}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>
                      Day {day}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Auto-submit will trigger on this day each month
              </p>
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800">
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">Auto-Submit</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Automatically submit contributions on your preferred day
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAutoSubmitEnabled(!isAutoSubmitEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  isAutoSubmitEnabled ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    isAutoSubmitEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <button
              onClick={() => { void handleSaveSettings(); }}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
            >
              Save Settings
            </button>
          </div>

          {/* Current Settings Summary */}
          {calendarSettings?.hasSettings && (
            <div className="mt-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <h4 className="font-medium text-green-900 dark:text-green-100 mb-2">Current Settings</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-green-700 dark:text-green-400">Default Amount</p>
                  <p className="font-medium text-green-900 dark:text-green-100">
                    {formatCurrency(calendarSettings.defaultAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-green-700 dark:text-green-400">Auto-Submit</p>
                  <p className="font-medium text-green-900 dark:text-green-100">
                    {calendarSettings.isAutoSubmitEnabled ? "Enabled" : "Disabled"}
                  </p>
                </div>
                <div>
                  <p className="text-green-700 dark:text-green-400">Preferred Day</p>
                  <p className="font-medium text-green-900 dark:text-green-100">
                    Day {calendarSettings.preferredDayOfMonth}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

