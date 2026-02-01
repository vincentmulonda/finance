# Clerk Authentication Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           USER'S BROWSER                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌────────────────────────────────────────────────────────────────┐   │
│  │                    Your React App                             │   │
│  │                  (src/App.tsx)                                │   │
│  │                                                              │   │
│  │  ┌──────────────────────────────────────────────────────┐   │   │
│  │  │         ClerkProvider                              │   │   │
│  │  │      (Wraps entire app)                            │   │   │
│  │  │                                                    │   │   │
│  │  │  ┌────────────────────────────────────────────┐  │   │   │
│  │  │  │      ConvexProvider                       │  │   │   │
│  │  │  │   (Convex React Client)                   │  │   │   │
│  │  │  │                                           │  │   │   │
│  │  │  │  ┌──────────────────────────────────┐   │  │   │   │
│  │  │  │  │  SignedOut                      │   │  │   │   │
│  │  │  │  │  ├─ ClerkLoginForm             │   │  │   │   │
│  │  │  │  │  │  ├─ SignInButton (modal)   │   │  │   │   │
│  │  │  │  │  │  └─ SignUpButton (modal)   │   │  │   │   │
│  │  │  │  │                                │   │  │   │   │
│  │  │  │  │  SignedIn                      │   │  │   │   │
│  │  │  │  │  ├─ Dashboard                  │   │  │   │   │
│  │  │  │  │  ├─ UserButton (profile)       │   │  │   │   │
│  │  │  │  │  └─ SignOutButton              │   │  │   │   │
│  │  │  │  └──────────────────────────────┘   │  │   │   │
│  │  │  │                                      │  │   │   │
│  │  │  └──────────────────────────────────────┘  │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                         │   │
└─────────────────────────────────────────────────────────────┘
         │                                      │
         │ Clerk Auth Token              Convex Queries
         │ (localStorage)                 & Mutations
         ▼                                      ▼
┌──────────────────────────────┐  ┌─────────────────────────────────┐
│   CLERK AUTHENTICATION       │  │  CONVEX BACKEND                 │
│   (clerk.accounts.dev)       │  │  (tough-raven-522.convex.cloud) │
│                              │  │                                 │
│ ┌──────────────────────────┐ │  │ ┌──────────────────────────────┐
│ │ Sign In / Sign Up Modal  │ │  │ │  Query Functions            │
│ │                          │ │  │ │  ├─ loggedInUser            │
│ │ • Password validation    │ │  │ │  ├─ getCurrentMember        │
│ │ • Email verification     │ │  │ │  └─ ... other queries       │
│ │ • Session management     │ │  │ │                             │
│ └──────────────────────────┘ │  │ │ ┌──────────────────────────┐│
│                              │  │ │ │  Mutation Functions      ││
│ ┌──────────────────────────┐ │  │ │ │  ├─ upsertClerkUser     ││
│ │ User Management          │ │  │ │ │  ├─ deleteClerkUser     ││
│ │                          │ │  │ │ │  └─ ... other mutations  ││
│ │ • Create account         │ │  │ │ │                          ││
│ │ • Update profile         │ │  │ │ │ (auth.ts)              ││
│ │ • Delete account         │ │  │ │ └──────────────────────────┘│
│ │ • Sessions               │ │  │ │                             │
│ └──────────────────────────┘ │  │ │ ┌──────────────────────────┐│
│                              │  │ │ │  Database Tables         ││
│ ┌──────────────────────────┐ │  │ │ │  ├─ users (clerkId)    ││
│ │ Webhooks                 │ │  │ │ │  ├─ members            ││
│ │                          │ │  │ │ │  ├─ contributions       ││
│ │ • user.created           │ │  │ │ │  ├─ loans              ││
│ │ • user.updated           │ │  │ │ │  └─ ... more tables    ││
│ │ • user.deleted           │ │  │ │ │                         ││
│ └──────────────────────────┘ │  │ │ └──────────────────────────┘│
│                              │  │ │                             │
│ Signing Secret:              │  │ │ HTTP Endpoints:             │
│ sk_test_BZdI67zr0WVW...     │  │ │ POST /clerkWebhook          │
│                              │  │ │ (webhook.ts)                │
└──────────────────────────────┘  └─────────────────────────────────┘
         │                                │
         │ Webhook Events                 │ Verify Token
         │ (user.created, etc)            │
         └────────────────────────────────┘
                       │
                       │ HTTP POST
                       │ (webhook handler)
                       │
                       ▼
            ┌──────────────────────┐
            │  Webhook Processing  │
            │  (clerkWebhook.ts)   │
            │                      │
            │ 1. Verify signature  │
            │ 2. Parse event       │
            │ 3. Sync user         │
            │ 4. Update DB         │
            └──────────────────────┘
```

## Authentication Flow

### 1. Sign Up Flow
```
User → Clicks "Sign up"
         │
         ▼
    Clerk Modal Opens
         │
         ▼
User enters email/password
         │
         ▼
Clerk validates & creates account
         │
         ▼
Clerk webhook → POST /clerkWebhook
         │
         ▼
Convex receives event (user.created)
         │
         ▼
upsertClerkUser mutation runs
         │
         ▼
User inserted into 'users' table
         │
         ▼
App redirects to dashboard
         │
         ▼
User sees authenticated content
```

### 2. Sign In Flow
```
User → Clicks "Sign in"
       │
       ▼
   Clerk Modal Opens
       │
       ▼
User enters credentials
       │
       ▼
Clerk authenticates
       │
       ▼
Clerk token issued
       │
       ▼
Token stored in localStorage
       │
       ▼
App redirects to dashboard
       │
       ▼
SignedIn wrapper shows content
       │
       ▼
Convex queries get token from Clerk
       │
       ▼
Backend verifies token via Clerk
       │
       ▼
User can access protected data
```

## Component Architecture

```
App.tsx (Root)
├── ClerkProvider
│   └── ConvexProvider
│       ├── Header
│       │   ├── Logo
│       │   ├── ThemeToggle
│       │   └── SignedIn
│       │       └── UserButton (Clerk)
│       │
│       ├── Main Content
│       │   └── Content()
│       │       ├── SignedOut
│       │       │   └── ClerkLoginForm
│       │       │       ├── SignInButton
│       │       │       └── SignUpButton
│       │       │
│       │       └── SignedIn
│       │           ├── ProfileSetup (if new)
│       │           ├── AdminDashboard (if admin)
│       │           └── MemberDashboard (if member)
│       │
│       └── Toaster (sonner notifications)
```

## Data Flow

### Frontend to Backend
```
ClerkLoginForm
       ↓
User signs in/up
       ↓
Clerk issues token
       ↓
Token stored (Clerk handles this)
       ↓
useAuth() hook gets token
       ↓
Convex queries include token
       ↓
Convex backend receives query
       ↓
getAuthUserId(ctx) verifies token with Clerk
       ↓
Query executes for authenticated user
```

### Backend to Frontend (Webhook)
```
User signs up in Clerk
       ↓
Clerk generates user.created event
       ↓
Clerk posts to /clerkWebhook
       ↓
clerkWebhook.ts receives event
       ↓
Parses user data (clerkId, email, etc)
       ↓
Calls upsertClerkUser mutation
       ↓
User synced to Convex 'users' table
       ↓
App now recognizes user in database
       ↓
User can access full features
```

## Security Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    Security Measures                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Layer 1: Frontend                                          │
│  ├─ ClerkProvider validates user state                      │
│  ├─ SignedIn/SignedOut conditionally render                │
│  └─ UserButton handles sign out securely                    │
│                                                             │
│  Layer 2: Transport                                         │
│  ├─ All requests use HTTPS                                 │
│  ├─ Clerk token sent in Authorization header               │
│  └─ CORS configured for allowed origins                    │
│                                                             │
│  Layer 3: Webhooks                                          │
│  ├─ Signed with webhook secret (svix)                      │
│  ├─ Signature verified on receipt                          │
│  └─ Prevents unauthorized event injection                  │
│                                                             │
│  Layer 4: Backend                                           │
│  ├─ getAuthUserId(ctx) verifies token                      │
│  ├─ getAuthUserId checks Clerk backend                     │
│  ├─ Database queries scoped to user                        │
│  └─ Mutations validate user permissions                    │
│                                                             │
│  Layer 5: Database                                          │
│  ├─ Users table has clerkId index                          │
│  ├─ Foreign key constraints                                │
│  └─ Row-level access control (optional)                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Environment Configuration

```
┌─────────────────────────────────────────────────┐
│          Environment Variables                  │
├─────────────────────────────────────────────────┤
│                                                 │
│  Frontend (.env.local)                          │
│  ├─ VITE_CLERK_PUBLISHABLE_KEY                 │
│  │  (public, safe to expose)                   │
│  └─ VITE_CONVEX_URL                            │
│     (Convex deployment URL)                    │
│                                                 │
│  Backend (convex.json, secrets)                │
│  ├─ CLERK_SECRET_KEY                           │
│  │  (private, never expose)                    │
│  ├─ CLERK_WEBHOOK_SECRET                       │
│  │  (for signature verification)               │
│  └─ Clerk Domain                               │
│     (for token verification)                   │
│                                                 │
└─────────────────────────────────────────────────┘
```

## Error Handling

```
┌────────────────────────────────────────────────┐
│        Error Handling Flow                     │
├────────────────────────────────────────────────┤
│                                                │
│  Sign Up Error                                 │
│  ├─ Email already taken                       │
│  │  → Clerk shows error in modal               │
│  │  → User prompted to sign in                │
│  │                                             │
│  ├─ Weak password                             │
│  │  → Clerk validates & shows feedback        │
│  │  → User updates password                   │
│  │                                             │
│  └─ Network error                             │
│     → Clerk retries automatically              │
│     → User sees retry message                 │
│                                                │
│  Webhook Error                                 │
│  ├─ Invalid signature                         │
│  │  → Handler returns 401                     │
│  │  → Clerk retries with backoff              │
│  │                                             │
│  ├─ Database error                            │
│  │  → Mutation fails                          │
│  │  → Clerk retries webhook                   │
│  │                                             │
│  └─ User already exists                       │
│     → upsert updates existing record           │
│     → No duplicate created                    │
│                                                │
│  Query Error                                   │
│  ├─ Invalid token                             │
│  │  → getAuthUserId returns null              │
│  │  → Query returns null                      │
│  │  → App shows login page                    │
│  │                                             │
│  └─ Permission denied                         │
│     → Query enforces user ownership            │
│     → Returns empty or null                   │
│                                                │
└────────────────────────────────────────────────┘
```

---

**Key Points:**
- ✅ Clerk handles all authentication logic
- ✅ Convex backend verifies tokens
- ✅ Webhooks keep databases in sync
- ✅ Multiple security layers
- ✅ Built for scale and reliability

This architecture is production-ready! 🚀
