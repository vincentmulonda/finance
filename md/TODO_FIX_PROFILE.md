# Fix Profile Section for Inactive Members

## Issue
The profile section doesn't work for both admin and members because:
1. `getMemberByEmail` query returns `null` for inactive members
2. Inactive users see "Complete Your Profile" instead of their dashboard
3. The profile section is inaccessible to deactivated members

## Plan
- [x] Create new query `getMemberByEmailIncludeInactive` in `convex/members.ts`
- [x] Update `App.tsx` to use the new query for proper member handling
- [x] Update `ProfileManager.tsx` to use the new query and fix loading state handling
- [x] Handle inactive members appropriately in the UI

## Files Modified
- `convex/members.ts` - Added new query
- `src/App.tsx` - Updated to handle inactive members
- `src/components/ProfileManager.tsx` - Updated to use new query and fixed loading state

## Changes Made

### `convex/members.ts`
- Added `getMemberByEmailIncludeInactive` query that returns member data regardless of active status
- This allows inactive members to access their profile information

### `src/App.tsx`
- Updated to use `getMemberByEmailIncludeInactive` query
- Added logic to show inactive members a special banner with deactivation notice
- Inactive members now see their profile with a deactivation notice instead of their dashboard
- Active members continue to see their appropriate dashboard (Admin or Member)

### `src/components/ProfileManager.tsx`
- Updated to use `getMemberByEmailIncludeInactive` query
- Added proper loading state check with `isLoadingProfile` variable
- Added proper handling for null member (profile not found)
- Removed duplicate functions and loading checks
- This allows inactive members to view and edit their profile information

