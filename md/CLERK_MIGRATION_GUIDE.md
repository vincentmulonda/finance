# Clerk Authentication Migration Guide

This document explains how to update any remaining components that use the old authentication system.

## Old vs New Import Pattern

### Old (Convex Auth)
```tsx
import { useAuthActions } from "@convex-dev/auth/react";
import { Authenticated, Unauthenticated } from "convex/react";

export function MyComponent() {
  const { signIn } = useAuthActions();
  
  return (
    <>
      <Authenticated>
        <p>You are logged in</p>
      </Authenticated>
      <Unauthenticated>
        <p>Please sign in</p>
      </Unauthenticated>
    </>
  );
}
```

### New (Clerk)
```tsx
import { useAuth, SignedIn, SignedOut, UserButton } from "@clerk/clerk-react";
import { useUser } from "@clerk/clerk-react";

export function MyComponent() {
  const { isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  
  return (
    <>
      <SignedIn>
        <p>Welcome, {user?.firstName}!</p>
        <UserButton />
      </SignedIn>
      <SignedOut>
        <p>Please sign in</p>
      </SignedOut>
    </>
  );
}
```

## Component Migration Checklist

### 1. Remove Old Auth Provider
❌ **Remove** from `main.tsx`:
```tsx
import { ConvexAuthProvider } from "@convex-dev/auth/react";

<ConvexAuthProvider client={convex}>
  <App />
</ConvexAuthProvider>
```

✅ **Now handled in** `App.tsx` with `ClerkProvider`

### 2. Replace Auth Wrappers
- **`Authenticated`** → **`SignedIn`**
- **`Unauthenticated`** → **`SignedOut`**

### 3. Update Sign Out
```tsx
// Old
import { SignOutButton } from "./SignOutButton";
<SignOutButton />

// New
import { SignOutButton } from "@clerk/clerk-react";
<SignOutButton />
```

### 4. Get Current User
```tsx
// Old
const user = useQuery(api.auth.loggedInUser);

// New
import { useUser } from "@clerk/clerk-react";
const { user } = useUser();
```

### 5. Sign In/Sign Up
```tsx
// Old
const { signIn } = useAuthActions();
<button onClick={() => signIn("password", formData)}>Sign In</button>

// New
import { SignInButton, SignUpButton } from "@clerk/clerk-react";
<SignInButton />
<SignUpButton />
```

## Components Already Updated

✅ **App.tsx** - Uses new Clerk components
✅ **ClerkLoginForm.tsx** - New Clerk-based login form
✅ **main.tsx** - Removed ConvexAuthProvider

## Components That May Need Updates

Review these files and update if they use old Convex auth:

- [ ] `src/SignInForm.tsx` - May have old auth references
- [ ] `src/SignOutButton.tsx` - Replace with Clerk's SignOutButton
- [ ] `src/components/ProfileSetup.tsx` - Check for auth state checks
- [ ] `src/components/AdminDashboard.tsx` - Check for role-based auth
- [ ] `src/components/MemberDashboard.tsx` - Check for user queries

## Accessing User Information in Convex Queries

Your Convex queries can still access authenticated user info via:

```tsx
// In convex backend
import { getAuthUserId } from "@convex-dev/auth/server";

export const loggedInUser = query({
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return await ctx.db.get(userId);
  },
});
```

This automatically works with Clerk tokens when properly configured.

## Token Synchronization

The Clerk token is automatically available to Convex queries because:

1. `ClerkProvider` wraps the app
2. Clerk's auth token is automatically sent with Convex requests
3. Convex backend verifies the token via your `convex.json` Clerk configuration

## Debugging

### Check if User is Authenticated
```tsx
import { useAuth } from "@clerk/clerk-react";

export function DebugAuth() {
  const { isLoaded, isSignedIn } = useAuth();
  
  if (!isLoaded) return <p>Loading...</p>;
  
  return <p>Signed in: {isSignedIn ? 'Yes' : 'No'}</p>;
}
```

### Check Clerk Session
```tsx
import { useSession } from "@clerk/clerk-react";

export function DebugSession() {
  const { session } = useSession();
  
  return <pre>{JSON.stringify(session?.user, null, 2)}</pre>;
}
```

### View Convex Auth State
```tsx
import { useConvexAuth } from "convex/react";

export function DebugConvexAuth() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  
  return <p>Convex Auth - Loading: {isLoading}, Authenticated: {isAuthenticated}</p>;
}
```

## Rollback (If Needed)

If you need to revert to the old system:

1. Revert `App.tsx` changes
2. Restore `main.tsx` with `ConvexAuthProvider`
3. Use `LoginForm.tsx` instead of `ClerkLoginForm.tsx`
4. Remove Clerk provider wrapping

## Additional Resources

- [Clerk React Documentation](https://clerk.com/docs/sdk/react)
- [Clerk useAuth Hook](https://clerk.com/docs/references/react/use-auth)
- [Clerk useUser Hook](https://clerk.com/docs/references/react/use-user)
- [Convex Clerk Integration](https://docs.convex.dev/auth)
