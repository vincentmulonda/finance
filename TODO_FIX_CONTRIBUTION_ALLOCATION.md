# TODO: Fix Contribution Allocation Logic

## Problem
When a user submits a contribution (e.g., 6000), the system should:
- First apply it to unpaid months (starting from oldest)
- NOT automatically apply any remaining to the current month
- User should have full control to make separate transactions for current month

## Changes Required

### 1. Update `convex/contributions.ts`

#### ✅ Change 1.1: `getMissedMonths` query
- ✅ Exclude current month from "missed months" calculation
- ✅ Current month should NOT be considered "missed" - user contributes to it separately
- ✅ Only count actual unpaid past months

#### ✅ Change 1.2: `allocateContributionSmart` mutation
- ✅ Only allocate contributions to unpaid past months (oldest first)
- ✅ NEVER automatically allocate to current month
- ✅ Any remaining amount after covering unpaid months becomes credit balance
- ✅ User controls when to contribute for current month

### 2. Update `src/components/ContributionForm.tsx`

#### ✅ Change 2.1: `allocationPreview` useMemo
- ✅ Remove logic that allocates to current month
- ✅ Only show allocation to unpaid months
- ✅ Show remaining as credit balance

#### ✅ Change 2.2: `handleSubmit` function
- ✅ When calling `allocateSmartContribution`, ensure it only fills unpaid months
- ✅ Never include current month in automatic allocation

#### ✅ Change 2.3: UI text updates
- ✅ Update success messages to reflect new behavior
- ✅ Update help text to explain new allocation logic

## Expected Behavior After Fix

1. User has 1 unpaid month (January)
2. User submits 6000 in February
3. System: 6000 goes to January (past month back-payment)
4. Current month (February) remains unpaid
5. User can later submit another 6000 for February when ready
6. Any excess (if user submits 12000) becomes credit balance

## Files Modified
1. ✅ `convex/contributions.ts` - `getMissedMonths` and `allocateContributionSmart`
2. ✅ `src/components/ContributionForm.tsx` - `allocationPreview`, `handleSubmit`, and UI text

## Summary of Changes

### Backend (convex/contributions.ts):

1. **`getMissedMonths` query**:
   - Now only returns unpaid PAST months
   - Current month is NOT included in the missed months list
   - User has full control to submit for current month when they want

2. **`allocateContributionSmart` mutation**:
   - Only allocates to unpaid past months (oldest first)
   - NO automatic allocation to current month
   - Any remaining amount becomes credit balance
   - Clear success messages explaining the behavior

### Frontend (src/components/ContributionForm.tsx):

1. **`allocationPreview` useMemo**:
   - Only shows allocation to unpaid months
   - Remaining amount shown as credit balance
   - No current month allocation preview

2. **`handleSubmit` function**:
   - Updated success messages to reflect new behavior
   - Reminds user to submit for current month separately

3. **UI Help Text**:
   - Updated to explain that current month is NOT automatically covered
   - Clear instruction to submit separately when ready

