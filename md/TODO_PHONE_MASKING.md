# Phone Number Masking and Uniqueness Validation

## Task
Mask phone numbers as `099*****` for display while keeping functionality intact. Ensure phone numbers are unique and cannot be reused by other users. Make components responsive. Disable file upload in certain areas. Ensure loan payments are separate from contributions.

## Progress
- [x] Plan approved
- [x] Add `formatPhoneMask` function in `phoneUtils.ts`
- [x] Update `MemberDetailsModal.tsx` to use masked format
- [x] Update `MemberManagement.tsx` to use masked format
- [x] Update `ProfileManager.tsx` to use masked format
- [x] Update placeholders to `099******`
- [x] Add `by_phone` index to schema
- [x] Add phone uniqueness validation in `convex/members.ts`
- [x] Make MemberDetailsModal responsive
- [x] Make MemberManagement responsive
- [x] Improve Notifications responsiveness
- [x] Add Clear All button to Notifications
- [x] Remove picture upload from Chat component
- [x] Disable file upload in loan PaymentWidget
- [x] Remove "View Payment Proof" button from LoansList
- [x] Verify loan payments are separate from contributions

## Summary of Changes

### Phone Number Masking

#### `src/lib/phoneUtils.ts`
Added `formatPhoneMask` function that converts `+265XXXXXXXXX` to `099*****` format for display.

#### Display Components Updated:
- `src/components/MemberDetailsModal.tsx` - Phone display now shows masked format with `font-mono`
- `src/components/MemberManagement.tsx` - Member cards show masked phone format with `font-mono`
- `src/components/ProfileManager.tsx` - Profile information shows masked phone format with `font-mono`

#### Placeholders Updated:
- `src/components/ProfileSetup.tsx` - Changed placeholder from `0990513770` to `099******`
- `src/components/ProfileManager.tsx` - Changed placeholder from `0990513770` to `099******`
- Help text also updated to show `099******` as example

### Phone Number Uniqueness Validation

#### `convex/schema.ts`
Added `by_phone` index to the members table for efficient lookup.

#### `convex/members.ts`
- Added uniqueness check in `createMemberProfile` - throws error "This phone number is already in use by another member"
- Added uniqueness check in `updateProfile` - throws same error if trying to use another member's phone number

### Responsiveness Improvements

#### `src/components/MemberDetailsModal.tsx`
- Added `m-4` margin for small screens
- Made padding responsive (`p-4 sm:p-6`)
- Made profile image size responsive (`w-16 h-16 sm:w-20 sm:h-20`)
- Made text sizes responsive (`text-sm sm:text-base`)
- Added `break-all` for email display
- Made stats grid padding responsive (`p-3 sm:p-4`)
- Made input fields responsive (`px-3 sm:px-4`)

#### `src/components/MemberManagement.tsx`
- Made spacing responsive (`space-y-4 sm:space-y-6`)
- Made filters responsive (`gap-3 sm:gap-4`, `px-3 sm:px-4`)
- Made settings card padding responsive (`p-4 sm:p-5`)
- Made member card padding responsive (`p-4 sm:p-6`)
- Made profile images responsive (`w-12 h-12 sm:w-14 sm:h-14`)
- Made status indicators responsive (`w-4 h-4 sm:w-5 sm:h-5`)
- Made text sizes responsive (`text-xs sm:text-sm`)
- Made action buttons responsive with `flex-1 sm:flex-none` and `whitespace-nowrap`

### Notifications Improvements

#### `convex/notifications.ts`
Added `clearAllNotifications` mutation that deletes all notifications for the current user.

#### `src/components/Notifications.tsx`
- Added Clear All button with trash icon
- Improved responsiveness with better padding and sizing
- Added notification type icons (password, loan, temp password)
- Made dropdown wider on medium screens (`md:w-96`)
- Added visual indicators for unread notifications (blue dot)
- Improved empty state with icon and message
- Added footer with notification count
- Made badge show "99+" for more than 99 notifications
- Added timestamp with time on desktop (`hour: '2-digit', minute: '2-digit'`)
- Added confirm dialog before clearing all notifications
- Added smooth transitions on all interactive elements

### Disabled File Upload

#### `src/components/Chat.tsx`
- Removed image upload functionality
- Removed file input, upload URL mutation, and image preview
- Messages are now text-only
- Removed image attachment button
- Updated validation to require message text

#### `src/components/PaymentWidget.tsx`
- Removed file upload for loan payments
- Removed file input, upload URL mutation, and file selection handlers
- Payment submissions no longer include proof of payment
- Simplified the payment form to only include amount input

#### `src/components/LoansList.tsx`
- Removed "View Payment Proof" button from pending payment confirmations
- Admin can no longer view payment proof images

### Loan Payments vs Contributions Separation

#### Data Structure (Verified)
The system maintains clear separation between loan payments and contributions:

**Contributions Table (`contributions`):**
- Stores member savings/contributions
- Fields: memberId, amount, month, year, status, submittedAt, approvedAt, approvedBy
- Displayed in `ContributionsList.tsx` component

**Loan Payments Table (`loanPayments`):**
- Stores loan repayment transactions
- Fields: loanId, memberId, amount, status, submittedAt, confirmedAt
- Displayed in `LoansList.tsx` component under each loan

**Key Points:**
1. Loan payments are stored in a separate `loanPayments` table (not in `contributions`)
2. `ContributionsList.tsx` only queries from `contributions` table
3. Loan payments appear in `LoansList.tsx` under each loan's payment history
4. When loan payment is confirmed, it updates `totalContributed` (because member is paying back borrowed money)
5. The contribution section only shows savings, not loan repayments

## Result
- Phone numbers display as `099*****` (showing first 3 digits, masking the rest)
- Placeholders show `099******` as example format
- Users cannot register with or update to phone numbers already used by other members
- Original phone numbers remain stored in database for full functionality
- All components are fully responsive and work well on small screens
- Users can now clear all notifications with a single click
- Notifications have improved visual design with icons and better layout
- Chat only supports text messages (no image uploads)
- Loan payments do not require file uploads
- Payment proof viewing is no longer available
- Loan payments are stored separately from contributions and displayed in the Loans section only

