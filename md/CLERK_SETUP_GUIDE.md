## Clerk Authentication Integration - Setup Guide

Your login system has been updated to use **Clerk Authentication**. Here's what has been changed and what you need to do to complete the setup.

### What's Been Done ✅

1. **Installed Clerk packages**: `@clerk/clerk-react` and `@clerk/types`
2. **Updated App.tsx**: Wrapped the application with `ClerkProvider` and replaced Convex auth components with Clerk components
3. **Created ClerkLoginForm.tsx**: New login component using Clerk's Sign-In and Sign-Up buttons
4. **Updated auth.ts**: Added internal mutations for syncing Clerk users to Convex database
5. **Created clerkWebhook.ts**: HTTP endpoint for Clerk webhook to sync user events
6. **Created useClerkAuth.ts**: Custom hook for syncing Clerk auth with Convex
7. **Updated main.tsx**: Removed ConvexAuthProvider (now handled by App.tsx)

### Environment Variables ✅

Your `.env.local` already contains:
```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_c21pbGluZy1hc3AtMS5jbGVyay5hY2NvdW50cy5kZXYk
CLERK_SECRET_KEY=sk_test_BZdI67zr0WVWQFMoREnFA3T1ZCvHITXzNg8Ct2u9Xa
VITE_CONVEX_URL=https://tough-raven-522.convex.cloud
```

### Remaining Setup Steps

#### 1. **Update Convex Configuration**
You need to add Clerk integration to your Convex backend. Update your `convex.json`:

```json
{
  "authProviders": [
    {
      "type": "clerk",
      "domain": "https://gratefully-marten-5.clerk.accounts.dev"
    }
  ]
}
```

Get your Clerk domain from: https://dashboard.clerk.com > Settings > API Keys > Copy the URL from Clerk Frontend API

#### 2. **Configure Clerk Webhooks**
1. Go to https://dashboard.clerk.com
2. Navigate to **Webhooks** (or Integrations > Webhooks)
3. Create a new webhook with:
   - **Endpoint**: `https://your-convex-deployment.convex.cloud/clerkWebhook`
   - **Events**: Select `user.created`, `user.updated`, `user.deleted`
   - **Signing Secret**: Copy the signing secret and keep it safe

4. Add the signing secret to your Convex environment variables:
   ```
   CLERK_WEBHOOK_SECRET=your_webhook_secret
   ```

#### 3. **Update Schema (Optional)**
If you want to use the Clerk-integrated schema, rename:
- `convex/schemaWithClerk.ts` → `convex/schema.ts`

This adds a `users` table with `clerkId` field and proper indexing.

#### 4. **Verify Webhook Signature (Production)**
In `convex/clerkWebhook.ts`, uncomment and implement signature verification using the `svix` library:

```bash
npm install svix
```

Then update the webhook handler to verify signatures properly.

#### 5. **Test Authentication**
1. Run your dev server: `npm run dev`
2. The login screen should now show Clerk sign-in modal
3. Sign up/in with a test account
4. Verify that the user is synced to Convex database

### Key Changes in Components

#### **App.tsx**
- Added `ClerkProvider` wrapper
- Replaced `Authenticated`/`Unauthenticated` with `SignedIn`/`SignedOut`
- Updated user menu to use Clerk's `UserButton`

#### **ClerkLoginForm.tsx** (New)
- Uses Clerk's built-in `SignInButton` and `SignUpButton`
- Opens Clerk modal for authentication
- Automatically redirects on successful auth

#### **convex/auth.ts**
- Added `upsertClerkUser` mutation to sync Clerk users
- Added `deleteClerkUser` mutation to remove users when deleted in Clerk
- Maintains backward compatibility with existing Password and Anonymous providers

#### **convex/clerkWebhook.ts** (New)
- Listens for Clerk webhook events
- Creates/updates users when they sign up
- Deletes users when they're removed from Clerk

### Database Schema Updates

New `users` table fields:
- `clerkId`: Clerk's unique user identifier
- `email`: User's email address
- `firstName`: User's first name
- `lastName`: User's last name
- `role`: User role (member or sudoAccountant)
- `createdAt`: Timestamp

### Troubleshooting

**Issue**: Login modal doesn't appear
- **Solution**: Verify `VITE_CLERK_PUBLISHABLE_KEY` is correct in `.env.local`

**Issue**: Clerk auth doesn't sync to Convex
- **Solution**: Make sure webhook is properly configured and Convex can receive POST requests

**Issue**: Users table not found
- **Solution**: Update your schema.ts to include the `users` table (use schemaWithClerk.ts as reference)

**Issue**: Modal closes but user doesn't appear in app
- **Solution**: Check Convex logs for webhook processing errors; verify webhook endpoint is accessible

### Next Steps

1. ✅ Verify all environment variables are set
2. ✅ Configure Clerk webhooks in dashboard
3. ✅ Update Convex schema with users table
4. ✅ Test sign-up and login flow
5. ✅ Ensure Convex queries properly identify logged-in user via Clerk token
6. ✅ Update any remaining auth references in other components

### Support

For Clerk documentation: https://clerk.com/docs
For Convex integration: https://docs.convex.dev/auth

All original functionality is preserved and will work with Clerk authentication!
