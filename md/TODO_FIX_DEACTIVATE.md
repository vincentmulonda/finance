# Fix Deactivate/Activate Button Issue

## Issue
The deactivate/activate button functionality was broken because `getAllMembers` query only returned active members, making it impossible to:
1. See inactive members in the list
2. Access the "Activate" button for deactivated members
3. Filter by "inactive" status

## Plan
- [x] Update `getAllMembers` query in `convex/members.ts` to return ALL members
- [x] Test the changes

## Files Modified
- `convex/members.ts` - Updated `getAllMembers` query

## Changes Made

### `convex/members.ts`
- Removed `.withIndex("by_active", (q) => q.eq("isActive", true))` filter from `getAllMembers` query
- The query now returns ALL members (both active and inactive)
- This allows admins to see deactivated members and use the "Activate" button



