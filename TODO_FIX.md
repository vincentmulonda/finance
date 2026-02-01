# Plan: Fix TypeScript Redlines in Contribution Files

## Files Fixed:
1. `src/components/ContributionForm.tsx` - ✅ COMPLETED
2. `src/components/ContributionsList.tsx` - ✅ COMPLETED
3. `src/components/LoansList.tsx` - ✅ COMPLETED

## Changes Made:

### ContributionForm.tsx:
- Added `Contribution`, `MissedMonth`, and `Member` interfaces
- Changed type cast from `as { role: string }` to `as Member`
- Replaced `(c: any)` with `(c: Contribution)` in callbacks
- Added optional chaining throughout

### ContributionsList.tsx:
- Added interfaces: `Contribution`, `Member`, `CalendarSettings`, `RejectedCount`, `MissedMonthsData`
- Removed `queryArgs` import to use simpler pattern
- Changed type cast from `as { role: string }` to `as Member`
- Replaced all `(c: any)` implicit types with proper annotations

### LoansList.tsx:
- Added interfaces: `Loan`, `Member`, `Payment`
- Removed `queryArgs` import to use simpler pattern
- Added proper type casting for `currentMemberQuery`
- Fixed page refresh issue - removed `window.location.reload()` on delete
- Data now refreshes automatically via Convex reactive queries

## Status: ✅ ALL COMPLETED

All files are now type-safe and should have no redlines in VSCode.

