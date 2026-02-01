import {
  getCurrentCalendarSummary,
  get2026Calendar,
  getDaysInMonth,
  formatDeadlineDate,
  type CalendarMonth,
} from "../lib/calendarUtils";

export function CalendarDisplay() {
  const currentYear = new Date().getFullYear();
  const calendar = getCurrentCalendarSummary();
  const calendar2026 = get2026Calendar();
  const currentDeadline = getDaysInMonth(
    currentYear,
    new Date().getMonth() + 1
  );
  const now = new Date();
  const currentMonth = now.getMonth() + 1;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
          <svg
            className="w-6 h-6 text-white"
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
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Deadlines are at the end of each month
          </p>
        </div>
      </div>

      {/* Current Year Calendar */}
      <div className="mb-8">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
          {calendar.year} Calendar {calendar.isLeapYear && "(Leap Year)"}
        </h4>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {calendar.months.map((month) => (
            <div
              key={month.monthNumber}
              className={`p-3 rounded-lg border transition-all duration-200 ${
                month.monthNumber === currentMonth
                  ? "bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700"
                  : "bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-600 hover:border-blue-300 dark:hover:border-blue-600"
              }`}
            >
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {month.shortName}
              </div>
              <div className="text-sm font-semibold text-gray-900 dark:text-white mt-1">
                {month.daysInMonth} days
              </div>
              <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Deadline: {month.daysInMonth}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          Total days in {calendar.year}: {calendar.totalDays}
        </div>
      </div>

      {/* 2026 Calendar Reference */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-green-500 rounded-full"></span>
          2026 Calendar (Reference)
        </h4>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {calendar2026.map((month) => (
            <div
              key={month.monthNumber}
              className="p-3 rounded-lg border bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-600"
            >
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {month.shortName}
              </div>
              <div className="text-sm font-semibold text-gray-900 dark:text-white mt-1">
                {month.daysInMonth} days
              </div>
              <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Deadline: {month.daysInMonth}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contribution Deadline Info */}
      <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800/30">
        <div className="flex items-start space-x-3">
          <svg
            className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div>
            <h4 className="text-sm font-medium text-amber-800 dark:text-amber-300">
              Current Deadline
            </h4>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
              All contributions for {getMonthName(currentMonth)} {currentYear} must
              be submitted by {formatDeadlineDate(currentYear, currentMonth)}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Compact calendar widget for dashboard
export function CompactCalendar() {
  const calendar = getCurrentCalendarSummary();
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const daysInCurrentMonth = getDaysInMonth(
    now.getFullYear(),
    currentMonth
  );

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          Contribution Deadlines
        </h4>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {calendar.year}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {calendar.months.slice(0, 6).map((month) => (
          <div
            key={month.monthNumber}
            className={`text-center p-1.5 rounded ${
              month.monthNumber === currentMonth
                ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                : "bg-gray-50 dark:bg-gray-700/50 text-gray-600 dark:text-gray-400"
            }`}
          >
            <div className="text-[10px] font-medium">{month.shortName}</div>
            <div className="text-xs font-bold">{month.daysInMonth}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
        <p className="text-xs text-center text-amber-600 dark:text-amber-400">
          Current deadline: {daysInCurrentMonth} {getMonthName(currentMonth)}
        </p>
      </div>
    </div>
  );
}

// Simple calendar info for contribution form
export function CalendarInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const daysInMonth = getDaysInMonth(year, month);
  const monthName = getMonthName(month);

  return (
    <div className="text-xs text-gray-500 dark:text-gray-400">
      <span className="font-medium text-amber-600 dark:text-amber-400">
        Deadline: {monthName} {daysInMonth}, {year}
      </span>
      <span className="mx-2">•</span>
      <span>
        {daysInMonth} days in {monthName}
      </span>
    </div>
  );
}

// Helper function for component usage
function getMonthName(monthNumber: number): string {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  return months[monthNumber - 1] || "";
}

