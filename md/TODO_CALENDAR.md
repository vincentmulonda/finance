# Calendar Implementation for Contribution Deadlines

## Task
The system must know actual calendars - contribution deadlines are at the end of each month based on the actual calendar.

## Implementation

### 1. Calendar Utilities (`src/lib/calendarUtils.ts`)
Created comprehensive calendar utilities that:
- Get days in any month using JavaScript's Date object (handles leap years automatically)
- Generate full year calendars with month names and day counts
- Calculate contribution deadlines (last day of each month)
- Support any year (2025, 2026, etc.)

### 2. Calendar Display Component (`src/components/CalendarDisplay.tsx`)
Created three display components:
- **CalendarDisplay**: Full calendar view showing all months with days and deadlines
- **CompactCalendar**: Small widget for dashboards
- **CalendarInfo**: Simple deadline info for forms

### 3. Updated Contribution Form (`src/components/ContributionForm.tsx`)
Added CalendarInfo to show the current month's deadline

### 4. Updated Member Dashboard (`src/components/MemberDashboard.tsx`)
Added CalendarDisplay to the contributions tab

## 2026 Calendar Reference
```
January – 31 days
February – 28 days (2026 is NOT a leap year)
March – 31 days
April – 30 days
May – 31 days
June – 30 days
July – 31 days
August – 31 days
September – 30 days
October – 31 days
November – 30 days
December – 31 days
```

All months have their deadline at the last day of the month.

## Files Created
- `src/lib/calendarUtils.ts` - Calendar utilities
- `src/components/CalendarDisplay.tsx` - Display components

## Files Modified
- `src/components/ContributionForm.tsx` - Added deadline info
- `src/components/MemberDashboard.tsx` - Added calendar display

