import {
  getDaysInMonth,
  getMonthName,
  formatDeadlineDate,
  getCurrentDeadline,
} from "../lib/calendarUtils";

// Helper function to add ordinal suffix to day
function formatDayWithOrdinal(day: number): string {
  if (day > 3 && day < 21) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
}

interface ContributionCalendarProps {
  defaultAmount?: number;
  isAutoSubmitEnabled?: boolean;
  hasCurrentMonthContribution?: boolean;
}

export function ContributionCalendar({
  defaultAmount = 5000,
  isAutoSubmitEnabled = true,
  hasCurrentMonthContribution = false,
}: ContributionCalendarProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12
  const currentMonthName = getMonthName(currentMonth);
  const daysInCurrentMonth = getDaysInMonth(currentYear, currentMonth);

  // Next month info
  const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
  const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear;
  const nextMonthName = getMonthName(nextMonth);
  const daysInNextMonth = getDaysInMonth(nextMonthYear, nextMonth);
  const nextDeadlineDate = formatDayWithOrdinal(daysInNextMonth);
  const nextDeadlineMonth = nextMonthName;

  // Calculate days until next deadline
  const deadlineTimestamp = new Date(nextMonthYear, nextMonth, 0).getTime();
  const daysUntilDeadline = Math.ceil(
    (deadlineTimestamp - now.getTime()) / (1000 * 60 * 60 * 24)
  );

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 p-4 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/30">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Contribution Calendar
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {currentYear} Calendar
            </p>
          </div>
        </div>
        {/* Auto-submit indicator */}
        <div
          className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium ${
            isAutoSubmitEnabled
              ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
              : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isAutoSubmitEnabled ? "bg-green-500" : "bg-gray-400"
            }`}
          ></span>
          {isAutoSubmitEnabled ? "Auto-submit ON" : "Auto-submit OFF"}
        </div>
      </div>

      {/* Current Month Status */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Current Month
          </span>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              hasCurrentMonthContribution
                ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400"
            }`}
          >
            {hasCurrentMonthContribution ? "✓ Completed" : "Pending"}
          </span>
        </div>
        <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {currentMonthName} {currentYear}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-500">
              {daysInCurrentMonth} days • Deadline: {formatDayWithOrdinal(daysInCurrentMonth)} {currentMonthName}
            </span>
          </div>
        </div>
      </div>

      {/* Next Month Info */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Next on: {nextMonthName} {nextMonthYear}
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium">
            Open
          </span>
        </div>
        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800/30">
          <div className="flex items-center justify-between">
            <span className="text-sm text-blue-700 dark:text-blue-300">
              {nextMonthName} {nextMonthYear}
            </span>
            <span className="text-xs text-blue-600 dark:text-blue-400">
              {daysInNextMonth} days
            </span>
          </div>
        </div>
      </div>

      {/* Next Deadline */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Next Deadline
          </span>
        </div>
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800/30">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
              {nextDeadlineDate} {nextDeadlineMonth}
            </span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                daysUntilDeadline <= 7
                  ? "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
                  : "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
              }`}
            >
              {daysUntilDeadline} days
            </span>
          </div>
        </div>
      </div>

      {/* Default Amount */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Default Amount
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium">
            Auto-submit
          </span>
        </div>
        <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold text-gray-900 dark:text-white">
              MWK {defaultAmount.toLocaleString()}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-500">
              per month
            </span>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          {currentYear} Calendar (all deadlines are month-end)
        </p>
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 12 }, (_, i) => {
            const month = i + 1;
            const days = getDaysInMonth(currentYear, month);
            const isCurrentMonth = month === currentMonth;
            const isNextMonth = month === nextMonth;

            return (
              <div
                key={month}
                className={`p-2 rounded-lg text-center ${
                  isCurrentMonth
                    ? "bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700"
                    : isNextMonth
                    ? "bg-blue-100 dark:bg-blue-900/30 border border-blue-300 dark:border-blue-700"
                    : "bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600"
                }`}
              >
                <div
                  className={`text-[10px] font-medium ${
                    isCurrentMonth
                      ? "text-green-700 dark:text-green-400"
                      : isNextMonth
                      ? "text-blue-700 dark:text-blue-400"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {getMonthName(month).substring(0, 3)}
                </div>
                <div
                  className={`text-sm font-bold ${
                    isCurrentMonth
                      ? "text-green-800 dark:text-green-300"
                      : isNextMonth
                      ? "text-blue-800 dark:text-blue-300"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  {days}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Note */}
      <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          Auto-submit follows actual calendar deadlines • Contributions due by{" "}
          <span className="font-medium text-amber-600 dark:text-amber-400">
            last day of each month
          </span>
        </p>
      </div>
    </div>
  );
}

// Compact version for dashboard
export function CompactContributionCalendar({
  defaultAmount = 5000,
  hasCurrentMonthContribution = false,
}: {
  defaultAmount?: number;
  hasCurrentMonthContribution?: boolean;
}) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
  const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear;
  const daysInNextMonth = getDaysInMonth(nextMonthYear, nextMonth);
  const nextDeadlineDate = formatDayWithOrdinal(daysInNextMonth);
  const nextDeadlineMonth = getMonthName(nextMonth);

  const deadlineTimestamp = new Date(nextMonthYear, nextMonth, 0).getTime();
  const daysUntilDeadline = Math.ceil(
    (deadlineTimestamp - now.getTime()) / (1000 * 60 * 60 * 24)
  );

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          Contribution Status
        </h4>
        <span
          className={`text-xs px-2 py-0.5 rounded-full ${
            hasCurrentMonthContribution
              ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
              : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400"
          }`}
        >
          {hasCurrentMonthContribution ? "✓ This Month Done" : "Pending"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="text-center p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
          <p className="text-xs text-gray-500 dark:text-gray-400">Next Deadline</p>
          <p className="text-sm font-bold text-amber-600 dark:text-amber-400">
            {nextDeadlineDate} {nextDeadlineMonth}
          </p>
        </div>
        <div className="text-center p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
          <p className="text-xs text-gray-500 dark:text-gray-400">Days Left</p>
          <p
            className={`text-sm font-bold ${
              daysUntilDeadline <= 7
                ? "text-red-600 dark:text-red-400"
                : "text-gray-900 dark:text-white"
            }`}
          >
            {daysUntilDeadline}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700">
        <span className="text-xs text-gray-500 dark:text-gray-400">Default</span>
        <span className="text-sm font-semibold text-gray-900 dark:text-white">
          MWK {defaultAmount.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

