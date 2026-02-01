/**
 * Malawi Partnership Calendar Utilities
 * Handles actual calendar months and contribution deadlines
 */

// Calendar month data for any year (handles leap years automatically)
export interface CalendarMonth {
  monthNumber: number; // 1-12
  monthName: string;
  shortName: string;
  daysInMonth: number;
  deadlineDay: number; // Last day of month
  isLeapYear: boolean;
}

// Get month name in English
export function getMonthName(monthNumber: number): string {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  return months[monthNumber - 1] || "";
}

// Get short month name
export function getShortMonthName(monthNumber: number): string {
  return getMonthName(monthNumber).substring(0, 3);
}

// Get number of days in a month for a given year
// Uses JavaScript's Date object which handles leap years correctly
export function getDaysInMonth(year: number, monthNumber: number): number {
  // monthNumber is 1-12, Date constructor expects 0-11 for month
  return new Date(year, monthNumber, 0).getDate();
}

// Check if a year is a leap year
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

// Get full calendar for a specific year
export function getCalendarForYear(year: number): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  const leapYear = isLeapYear(year);

  for (let month = 1; month <= 12; month++) {
    const daysInMonth = getDaysInMonth(year, month);
    months.push({
      monthNumber: month,
      monthName: getMonthName(month),
      shortName: getShortMonthName(month),
      daysInMonth,
      deadlineDay: daysInMonth, // Deadline is always the last day of the month
      isLeapYear: leapYear,
    });
  }

  return months;
}

// Get calendar for current year
export function getCurrentYearCalendar(): CalendarMonth[] {
  return getCalendarForYear(new Date().getFullYear());
}

// Get a specific month's data
export function getMonthData(year: number, monthNumber: number): CalendarMonth {
  return {
    monthNumber,
    monthName: getMonthName(monthNumber),
    shortName: getShortMonthName(monthNumber),
    daysInMonth: getDaysInMonth(year, monthNumber),
    deadlineDay: getDaysInMonth(year, monthNumber),
    isLeapYear: isLeapYear(year),
  };
}

// Format month string (YYYY-MM) to readable format
export function formatMonthString(monthString: string): string {
  const [year, month] = monthString.split("-");
  if (!year || !month) return monthString;
  const monthNum = parseInt(month, 10);
  return `${getMonthName(monthNum)} ${year}`;
}

// Format deadline date for display
export function formatDeadlineDate(year: number, monthNumber: number): string {
  const daysInMonth = getDaysInMonth(year, monthNumber);
  const monthName = getMonthName(monthNumber);
  return `${monthName} ${daysInMonth}, ${year}`;
}

// Get deadline timestamp for a specific month
export function getDeadlineTimestamp(year: number, monthNumber: number): number {
  // monthNumber is 1-12, so we use monthNumber as the month to get last day
  return new Date(year, monthNumber, 0).getTime();
}

// Get current contribution deadline
export function getCurrentDeadline(): {
  monthString: string;
  deadlineDate: string;
  deadlineTimestamp: number;
  daysRemaining: number;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-12
  const daysInMonth = getDaysInMonth(year, month);
  const deadlineTimestamp = new Date(year, month, 0).getTime();
  const daysRemaining = Math.ceil((deadlineTimestamp - now.getTime()) / (1000 * 60 * 60 * 24));

  return {
    monthString: `${year}-${String(month).padStart(2, "0")}`,
    deadlineDate: formatDeadlineDate(year, month),
    deadlineTimestamp,
    daysRemaining: Math.max(0, daysRemaining),
  };
}

// Get all months for display with their deadlines
export function getAllMonthsWithDeadlines(year: number): {
  month: string;
  deadline: string;
  days: number;
}[] {
  const calendar = getCalendarForYear(year);
  return calendar.map((m) => ({
    month: `${m.shortName} ${year}`,
    deadline: `${m.monthName} ${m.daysInMonth}`,
    days: m.daysInMonth,
  }));
}

// Contribution deadline info for a specific month
export function getContributionDeadlineInfo(monthString: string): {
  formattedMonth: string;
  deadlineDay: number;
  deadlineDate: string;
  isPast: boolean;
} {
  const [year, month] = monthString.split("-");
  const yearNum = parseInt(year, 10);
  const monthNum = parseInt(month, 10);
  const daysInMonth = getDaysInMonth(yearNum, monthNum);
  const deadlineTimestamp = new Date(yearNum, monthNum, 0).getTime();
  const isPast = Date.now() > deadlineTimestamp;

  return {
    formattedMonth: formatMonthString(monthString),
    deadlineDay: daysInMonth,
    deadlineDate: formatDeadlineDate(yearNum, monthNum),
    isPast,
  };
}

// Calendar summary for display
export interface CalendarSummary {
  year: number;
  isLeapYear: boolean;
  totalDays: number;
  months: CalendarMonth[];
}

// Get full calendar summary for current year
export function getCurrentCalendarSummary(): CalendarSummary {
  const year = new Date().getFullYear();
  const months = getCalendarForYear(year);
  const totalDays = months.reduce((sum, m) => sum + m.daysInMonth, 0);

  return {
    year,
    isLeapYear: isLeapYear(year),
    totalDays,
    months,
  };
}

// Export 2026 calendar as requested
export function get2026Calendar(): CalendarMonth[] {
  return getCalendarForYear(2026);
}

// Export 2025 calendar
export function get2025Calendar(): CalendarMonth[] {
  return getCalendarForYear(2025);
}

