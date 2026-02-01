# TODO: Enable Log Access for Admin Users

## Task
Allow anyone with admin role (including Clerk users like vinmulonda@gmail.com) to access the log section in the admin dashboard.

## Changes Required

### 1. Update `convex/schema.ts`
- [x] Add `admin` role to the member roles union

### 2. Update `convex/logs.ts`
- [x] Add `email` parameter to `getAllLogs` query
- [x] Add `email` parameter to `getLogCountsByType` query
- [x] Update member lookup to try `clerkEmail` if `userId` lookup fails
- [x] Update role check to allow both `sudoAccountant` and `admin` roles
- [x] Update `clearAllLogs` mutation to also accept email parameter and support admin role

### 3. Update `src/lib/utils.ts`
- [x] Update `formatRole` function to recognize `admin` role

### 4. Update `src/components/SystemLogs.tsx`
- [x] Pass `userEmail` to the `getAllLogs` query
- [x] Pass `userEmail` to the `getLogCountsByType` query

### 5. Create `convex/logging.ts`
- [x] Create logging utility functions for common actions

### 6. Add logging to `convex/contributions.ts`
- [x] Log contribution submissions
- [x] Log contribution approvals/rejections

### 7. Add logging to `convex/loans.ts`
- [x] Log loan requests

## Status
- [x] Plan approved by user
- [x] All code changes completed
- [x] System logs are now working!
- [x] Logs are automatically created for:
  - Contribution submissions
  - Contribution approvals/rejections
  - Loan requests

## How to Access Logs
1. Log in as an admin user (vinmulonda@gmail.com or any user with `admin` or `sudoAccountant` role)
2. Go to Admin Dashboard
3. Click on "Settings" tab
4. Click on "Logs" sub-tab
5. View, filter, search, and export system logs

