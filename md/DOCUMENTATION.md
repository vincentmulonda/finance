# Partnership Management System - Documentation

## Table of Contents
1. [Overview](#overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [User Roles](#user-roles)
5. [Getting Started](#getting-started)
6. [Core Modules](#core-modules)
7. [User Interface](#user-interface)
8. [Database Schema](#database-schema)
9. [API Reference](#api-reference)
10. [Configuration](#configuration)
11. [Security](#security)
12. [Troubleshooting](#troubleshooting)

---

## Overview

The **Partnership Management System** is a web application designed to help manage group savings, contributions, and loans within a partnership or group setting. It provides tools for members to track their contributions, request loans, communicate with other members, and view financial reports.

### Key Concepts

- **Monthly Contribution**: Each member contributes a minimum of MWK 6,000 per month
- **Contribution Deadline**: Contributions are due by the last day of each month
- **Group Total**: Sum of all members' contributions
- **Credit Balance**: Excess contributions carried forward to future months
- **Loans**: Members can borrow against their contributions with interest

---

## Features

### For All Users
- 🔐 Secure authentication via Clerk
- 📊 Real-time contribution tracking
- 💬 Group chat functionality
- 🔔 Notification system
- 🌙 Dark/light theme support
- 📱 Responsive mobile design

### For Members
- 📝 Submit monthly contributions
- 💰 View personal contribution history
- 🏦 Request loans
- 💳 Track credit balance
- 📈 View personal financial summary
- 📅 Contribution calendar with deadlines

### For Administrators
- 👥 Member management (add, deactivate, reactivate)
- ✅ Approve/reject contributions
- 📋 Approve/reject loan requests
- 📊 Generate financial reports
- 💸 Manage loan payments
- ⚙️ System settings configuration
- 📋 System logs and audit trail

---

## Technology Stack

### Frontend
- **React 19** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **Lucide React** - Icons
- **Sonner** - Toast notifications
- **Clerk React** - Authentication

### Backend
- **Convex** - Backend-as-a-Service
  - Serverless functions
  - Real-time database
  - File storage
  - Authentication integration

### External Services
- **Clerk** - User authentication
- **DocX** - Document export

---

## User Roles

### Member
Default role for all users. Can:
- Submit contributions
- Request loans
- Chat with other members
- View reports (if enabled by admin)

### Admin
Can perform all member actions plus:
- Approve/reject contributions
- Approve/reject loans
- View all member data
- Generate reports

### Sudo Accountant (Super Admin)
Highest permission level. Can:
- Perform all admin actions
- Access system settings
- View system logs
- Clear data (danger zone)
- Manage all aspects of the system

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- Convex account
- Clerk account

### Installation

```bash
# Clone the repository
cd partnersh-final

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your credentials

# Start development servers
npm run dev
```

### Environment Variables

```env
# Convex
VITE_CONVEX_URL=https://your-deployment.convex.cloud

# Clerk
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key
```

---

## Core Modules

### 1. Contributions Module

#### Submitting a Contribution
1. Navigate to the Contributions tab
2. Click "Submit Contribution"
3. Select a quick amount (6K, 8K, 10K, 12K) or enter custom amount
4. Add description (optional)
5. Click "Submit Contribution"
6. Wait for admin approval

#### Contribution Status
- **Pending**: Submitted but not yet reviewed
- **Approved**: Accepted by admin
- **Rejected**: Declined by admin

### 2. Loans Module

#### Requesting a Loan
1. Navigate to the Loans tab
2. Click "Request Loan"
3. Enter loan amount
4. Specify repayment period (months)
5. Provide reason for loan
6. Submit for admin approval

#### Loan Repayment
1. Loan payments require admin confirmation
2. Submit payment with proof
3. Admin verifies and confirms
4. Remaining balance updated

### 3. Chat Module

#### Sending Messages
1. Navigate to Chat tab
2. Type message in input field
3. Press Enter or click Send
4. Messages appear in real-time for all members

### 4. Reports Module

#### Available Reports
- **Monthly Report**: Contributions for a specific month
- **Yearly Report**: Annual contribution summary
- **Loans Report**: Outstanding and paid loans
- **Comprehensive Report**: Full financial overview

---

## User Interface

### Dashboard Layout

```
┌─────────────────────────────────────────────────────────┐
│  Header                                                  │
│  ├─ Logo                              ┌──────────────┐  │
│  │                                    │🔔 Notifications││
│  │                                    │🌙 Theme Toggle││
│  │                                    │👤 User Menu   ││
│  └────────────────────────────────────┴──────────────┘  │
├─────────────────────────────────────────────────────────┤
│  Welcome Card                                            │
│  ├─ User greeting with name                             │
│  ├─ Total Contributed                                   │
│  ├─ Balance                                             │
│  └─ Group Total (with progress bar)                     │
├─────────────────────────────────────────────────────────┤
│  Quick Stats                                             │
│  ├─ Contributions Status                                │
│  ├─ Loan Status                                         │
│  └─ Active Members                                      │
├─────────────────────────────────────────────────────────┤
│  Tabs Navigation                                         │
│  ├─ Contributions  │ Loans │ Chat │ Profile │ Reports   │
├─────────────────────────────────────────────────────────┤
│  Tab Content Area                                        │
└─────────────────────────────────────────────────────────┘
```

### Contribution Calendar

The contribution calendar shows:
- Current month status (completed/pending)
- Next deadline with days remaining
- Monthly contribution goals
- All deadlines for the year

**Deadline Format**: Deadlines are displayed as "31st January", "28th February", etc., with proper ordinal suffixes.

### Progress Bar

The green progress bar shows group contribution progress:
- Grows when contributions increase
- Shrinks when loans are disbursed
- Based on: `(totalContributed / (activeMembers × 6000)) × 100`

---

## Database Schema

### Members Table
| Field | Type | Description |
|-------|------|-------------|
| userId | id | Reference to auth user |
| username | string | Unique username |
| clerkEmail | string | Email from Clerk |
| fullName | string | Member's full name |
| phone | string | Phone number |
| role | string | member/admin/sudoAccountant |
| isActive | boolean | Account active status |
| isVerified | boolean | Verification status |
| totalContributed | number | Lifetime contributions |
| joinedAt | number | Timestamp when joined |

### Contributions Table
| Field | Type | Description |
|-------|------|-------------|
| memberId | id | Reference to member |
| amount | number | Contribution amount |
| month | string | "YYYY-MM" format |
| year | number | Full year |
| status | string | pending/approved/rejected |
| submittedAt | number | Submission timestamp |
| approvedAt | number | Approval timestamp |
| approvedBy | id | Admin who approved |

### Loans Table
| Field | Type | Description |
|-------|------|-------------|
| borrowerId | id | Reference to member |
| amount | number | Loan principal |
| remainingAmount | number | Outstanding balance |
| totalPayable | number | Principal + interest |
| status | string | pending/approved/rejected/paid |
| requestedAt | number | Request timestamp |
| approvedAt | number | Approval timestamp |

### Messages Table
| Field | Type | Description |
|-------|------|-------------|
| senderId | id | Reference to member |
| recipientId | id | Optional direct message |
| content | string | Message text |
| sentAt | number | Timestamp |
| isEdited | boolean | Edit status |

### Notifications Table
| Field | Type | Description |
|-------|------|-------------|
| recipientId | id | Target member |
| type | string | Notification type |
| title | string | Notification title |
| message | string | Notification body |
| readAt | number | Read timestamp |

---

## API Reference

### Query Functions

#### Members
- `getMemberByEmail` - Get member by email
- `getAllMembers` - List all members
- `getActiveMembers` - List active members only

#### Contributions
- `getMyContributions` - Get current user's contributions
- `getAllContributions` - List all contributions
- `getGroupTotalContributed` - Get total contributions

#### Loans
- `getMyLoans` - Get current user's loans
- `getAllLoans` - List all loans
- `getPendingLoans` - List pending loans

#### Reports
- `getMonthlyReport` - Monthly contribution report
- `getYearlyReport` - Yearly contribution summary
- `getLoansReport` - Loans summary
- `getFinancialSummary` - Overall financial status

### Mutation Functions

#### Contributions
- `submitContribution` - Submit new contribution
- `approveContribution` - Admin approves contribution
- `rejectContribution` - Admin rejects contribution

#### Loans
- `requestLoan` - Request a new loan
- `approveLoan` - Admin approves loan
- `rejectLoan` - Admin rejects loan

#### Members
- `updateProfile` - Update member profile
- `deactivateMember` - Deactivate member account
- `reactivateMember` - Reactivate member account

---

## Configuration

### Contribution Settings
- **Default Amount**: MWK 6,000 per month
- **Deadline**: Last day of each month
- **Auto-submit**: Optional automatic submission

### Reports Visibility
Admins can toggle whether members can view reports:
- `Settings` tab → Toggle reports visibility

### Theme Settings
- System preference (default)
- Light mode
- Dark mode

---

## Security

### Authentication
- Powered by Clerk
- Email/password authentication
- Session management
- Password requirements enforced

### Authorization
- Role-based access control (RBAC)
- Members can only access their own data
- Admins have elevated permissions
- Super admin has full access

### Data Protection
- HTTPS encryption
- Secure webhook signatures
- Input validation
- XSS protection via React

### Audit Logging
All actions are logged:
- Logins and logouts
- Contribution submissions
- Loan requests
- Admin approvals/rejections
- Member management actions

---

## Troubleshooting

### Common Issues

#### "User not found" after sign up
**Cause**: Webhook not processed yet
**Solution**: Wait a few seconds for webhook to sync, or contact admin

#### Contribution not appearing
**Cause**: Still pending approval
**Solution**: Contact admin to approve the contribution

#### Loan request stuck pending
**Cause**: Waiting for admin review
**Solution**: Contact admin for approval

#### Can't view reports
**Cause**: Reports visibility disabled
**Solution**: Contact admin to enable reports

### Error Messages

| Message | Solution |
|---------|----------|
| "Minimum contribution is MWK 6,000" | Increase amount to at least 6,000 |
| "Already submitted this month" | Wait for next month or contact admin |
| "Loans unavailable" | Pay off existing loans first |
| "Admin access denied" | Sign in with admin account |

### Getting Help

1. Check system logs (Admin → Settings → Logs)
2. Contact system administrator
3. Review this documentation

---

## Development

### Project Structure

```
partnersh-final/
├── convex/                 # Backend code
│   ├── auth.ts            # Authentication
│   ├── members.ts         # Member queries/mutations
│   ├── contributions.ts   # Contribution logic
│   ├── loans.ts           # Loan logic
│   ├── messages.ts        # Chat logic
│   ├── reports.ts         # Report generation
│   ├── schema.ts          # Database schema
│   └── http.ts            # HTTP endpoints
├── src/                    # Frontend code
│   ├── components/        # React components
│   │   ├── AdminDashboard.tsx
│   │   ├── MemberDashboard.tsx
│   │   ├── ContributionForm.tsx
│   │   ├── LoanRequest.tsx
│   │   ├── Chat.tsx
│   │   └── ...
│   ├── lib/               # Utility functions
│   │   ├── utils.ts
│   │   ├── calendarUtils.ts
│   │   └── securityUtils.ts
│   ├── App.tsx            # Root component
│   └── main.tsx           # Entry point
├── package.json
└── vite.config.ts
```

### Running Tests
```bash
npm run test
```

### Building for Production
```bash
npm run build
```

### Deployment
The app is deployed using Convex Chef:
```bash
npx convex deploy
```

---

## Version History

### v1.0.0
- Initial release
- Basic contribution tracking
- Loan management
- Chat functionality
- Admin dashboard
- Reports generation

### v1.1.0
- Added Clerk authentication
- Dark mode support
- Mobile responsiveness
- Real-time updates
- Credit balance tracking

### v1.2.0
- Improved deadline display
- Dynamic progress bars
- Enhanced admin tools
- System logging
- Advanced reports

---

## License

This project is proprietary software. All rights reserved.

---

## Support

For technical support, contact the system administrator or refer to the troubleshooting section above.

