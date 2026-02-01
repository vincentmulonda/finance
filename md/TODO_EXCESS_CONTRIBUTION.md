# TODO: Excess Contribution Handling Implementation

## Task: If one contributes more than 6000 as monthly contribution, that excess amount should be sent to next month and must send a notification that the balance will be considered as part of monthly contribution

### Plan:
1. Update notification message in `approveContribution` to be clearer about excess being carried forward
2. Add credit balance display to `ContributionForm.tsx`
3. Add credit balance information when contribution is submitted

---

## Completed Steps:
- [x] 1. Update `approveContribution` notification message in `convex/contributions.ts`
- [x] 2. Add credit balance display to `ContributionForm.tsx`
- [x] 3. Add credit balance info to submission success message in `ContributionForm.tsx`

---

## Notes:
- The credit balance system is already implemented in the backend
- Excess contributions above 6000 are already being added to `creditBalance`
- This implementation focuses on improving the notification/UI to inform members about the credit balance

