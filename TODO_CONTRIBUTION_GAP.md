# TODO: Implement Unpaid Month Gap Filling Logic

## Task
If user has not made any contribution, any contribution made must first go to fill the gap of unpaid month. For example, if user did not contribute for month of January and he pays in February, that amount of 6000 (base amount) must go for January. Then he can make a contribution for February.

## Implementation Plan

### Step 1: Update ContributionForm.tsx
- [ ] Add query to fetch missed months using `api.contributions.getMissedMonths`
- [ ] Display missed months info with visual indicator
- [ ] Create allocation preview function to show how contribution will be split
- [ ] Update form UI to show:
    - Number of unpaid months
    - Total amount owed for unpaid months
    - Allocation preview when user enters amount
- [ ] Modify submit handler to:
    - Check if contribution covers unpaid months first
    - Use smart allocation logic for proper distribution
    - Show confirmation dialog with allocation breakdown

### Step 2: Update ContributionsList.tsx
- [ ] Add missed months query
- [ ] Show missed months count in the contribution info dropdown
- [ ] Display which months are unpaid
- [ ] Show payment progress for each month

### Step 3: Create new backend mutation (if needed)
- [ ] Create `submitContributionWithGapFilling` mutation that:
    - Finds all unpaid months for the member
    - Allocates contribution to oldest unpaid months first
    - Allocates remaining to current month
    - Creates contribution records with proper month designation

### Step 4: Testing
- [ ] Test with user who has 1 unpaid month
- [ ] Test with user who has multiple unpaid months
- [ ] Test partial payment (paying less than total owed)
- [ ] Test payment that exceeds unpaid months (excess goes to current month)
- [ ] Test edge case: user with no unpaid months

## Files to Modify
1. `src/components/ContributionForm.tsx` - Main implementation
2. `src/components/ContributionsList.tsx` - Display unpaid months in list
3. `convex/contributions.ts` - Add new mutation if needed

## Expected Behavior
1. User submits MWK 6000 in February
2. System checks for unpaid months
3. If January is unpaid, MWK 6000 is allocated to January
4. User can then submit another contribution for February
5. If user submits MWK 12000 in February with January unpaid:
   - MWK 6000 goes to January
   - MWK 6000 goes to February
6. If user submits MWK 18000 in February with January unpaid:
   - MWK 6000 goes to January
   - MWK 6000 goes to February
   - MWK 6000 becomes credit balance for next month

