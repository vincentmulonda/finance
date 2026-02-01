# Contribution Verification Feature

## Requirements

1. **Verify Contributions**: Check if all users received their contributed amounts correctly
2. **Show Discrepancies**: Display users who received more or less than their contribution amount
3. **Delete Incorrect Contributions**: Allow admin to delete wrong transactions
4. **Preserve Loan Payments/Interest**: When deleting a contribution, keep loan payments and interest intact

## Implementation Plan

### Backend (convex/contributions.ts)
- [x] Add `verifyContributions` query to check if member received correct amounts
- [x] Add `deleteContributionPreserveInterest` mutation
  - Delete the contribution
  - Recalculate `totalContributed` based on: all approved contributions + all confirmed loan payments
- [x] Add `recalculateMemberTotalCorrectly` mutation for single member
- [x] Add `recalculateAllMembersTotalsCorrectly` mutation for all members

### Frontend
- [x] Create `ContributionVerification` component
- [x] Add "Verify" tab in AdminDashboard
- [x] Show discrepancies with option to delete and re-enter

## How It Works

### CORRECTED Formula for `totalContributed`:
```
totalContributed = (all approved contributions) + (all confirmed loan payments)
```

**Loan transactions remain unchanged, only contributions are corrected.**

This formula ensures:
- Loan payments are always added to the total (they are money received)
- Active loan principal is NOT subtracted (loans are separate from contribution totals)
- Deleting a contribution only affects the contributions part, NOT the loan payments

### Example Scenario:
1. User contributes MWK 6,000 → totalContributed = 6,000
2. User takes loan of MWK 6,000 → loan record created, totalContributed unchanged = 6,000
3. User pays loan MWK 7,200 (6,000 principal + 1,200 interest) → totalContributed = 6,000 + 7,200 = 13,200
4. Admin discovers the 6,000 contribution was entered as 20,000 by mistake
5. Admin deletes the 20,000 contribution
6. New calculation: 6,000 (actual contributions) + 7,200 (payments) = 13,200 ✓
7. The loan payment of 7,200 and interest of 1,200 are preserved!

