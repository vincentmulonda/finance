# Deactivate Button Fix - Summary

## Issue Fixed
The deactivate button functionality was broken because `getAllMembers` query only returned active members.

## Solution Applied
Modified `convex/members.ts` - Removed the `isActive` filter from `getAllMembers` query:

**Before:**
```javascript
const members = await ctx.db
  .query("members")
  .withIndex("by_active", (q) => q.eq("isActive", true))
  .order("desc")
  .collect();
```

**After:**
```javascript
const members = await ctx.db
  .query("members")
  .order("desc")
  .collect();
```

## Result
- All members (both active and inactive) now appear in the admin member list
- The "Deactivate" button shows for active members
- The "Activate" button shows for inactive members (allowing reactivation)
- The status filter properly shows all members

## Files Modified
- `convex/members.ts`
