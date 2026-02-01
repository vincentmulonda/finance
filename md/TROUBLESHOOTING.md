# Troubleshooting Guide - Clerk Authentication

## Common Issues & Solutions

### 🔴 Sign-In Modal Doesn't Appear

**Symptoms:**
- Click "Sign In" button but nothing happens
- No Clerk modal opens
- Console shows errors related to Clerk

**Solutions:**

1. **Check Publishable Key**
   ```bash
   cat .env.local | grep VITE_CLERK_PUBLISHABLE_KEY
   ```
   - Should be: `pk_test_...` or `pk_live_...`
   - If empty or missing, add it from Clerk dashboard

2. **Verify Clerk Domain**
   - Go to: https://dashboard.clerk.com → Settings → API Keys
   - Copy your "Clerk Frontend API" URL
   - Use the domain part (e.g., `gratefully-marten-5.clerk.accounts.dev`)

3. **Check Browser Console**
   - Press F12 in browser
   - Look for error messages in Console tab
   - Common error: "Clerk publishable key not found"

4. **Reload and Clear Cache**
   ```bash
   # Hard refresh in browser
   Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
   ```

5. **Verify ClerkProvider Wraps App**
   - In `src/App.tsx`, first thing should be:
   ```tsx
   <ClerkProvider publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY}>
   ```

---

### 🔴 "Publishable Key Not Initialized" Error

**Symptoms:**
- Console error: "The Clerk publishable key is not initialized"
- Modal doesn't appear

**Solutions:**

1. **Restart Dev Server**
   ```bash
   npm run dev
   ```

2. **Verify Environment Variable Loaded**
   ```bash
   # Check if env var is set
   echo $VITE_CLERK_PUBLISHABLE_KEY
   ```

3. **Update .env.local**
   - Remove extra quotes or spaces
   - Should be exactly: `VITE_CLERK_PUBLISHABLE_KEY=pk_test_...`

4. **Check vite.config.ts**
   - Ensure environment variables are exposed:
   ```tsx
   export default defineConfig({
     plugins: [react()],
   })
   ```

---

### 🔴 Sign Up Works But Sign In Fails

**Symptoms:**
- Can sign up successfully
- But can't sign in with same credentials
- Error: "No account found" or "Invalid password"

**Solutions:**

1. **Wait for Webhook Processing**
   - After sign up, wait 5-10 seconds before signing in
   - Webhook may be syncing user to database

2. **Check Webhook Configuration** (if set up)
   - Go to: https://dashboard.clerk.com → Webhooks
   - Verify endpoint is correct
   - Check webhook delivery status

3. **Without Webhook**
   - Users are synced on first successful authentication
   - May need to wait and retry

4. **Check in Clerk Dashboard**
   - https://dashboard.clerk.com → Users
   - Your test account should appear there
   - Check email and user ID

---

### 🔴 "No Users in Database" After Sign Up

**Symptoms:**
- User signs up successfully
- User doesn't appear in Convex dashboard
- Dashboard shows empty users table

**Solutions:**

1. **Webhook Not Configured**
   - This is expected behavior
   - Without webhook, users are synced on first auth attempt
   - Sign in with the account (not sign up again)
   - User should appear after successful sign in

2. **Webhook Configured But Not Working**
   - Check webhook delivery in Clerk dashboard
   - Look for errors or failed attempts
   - Verify endpoint URL is accessible
   - Check Convex logs: `npx convex logs`

3. **Enable Webhook Verification**
   - If webhook keeps failing, verify it's signed correctly
   - Check webhook signing secret in Clerk dashboard

4. **Manually Check Users Table**
   ```bash
   # In Convex dashboard
   # Go to your project → Data
   # Look for "users" table
   ```

---

### 🔴 Convex Queries Return null for User

**Symptoms:**
- Signed in to Clerk
- But Convex queries can't find user
- Dashboard shows "No user found"

**Solutions:**

1. **Verify Convex Configuration**
   - Check `convex/convex.json` has Clerk provider:
   ```json
   {
     "authProviders": [
       {
         "type": "clerk",
         "domain": "https://your-clerk-domain.clerk.accounts.dev"
       }
     ]
   }
   ```

2. **Redeploy Convex**
   ```bash
   npx convex deploy
   ```

3. **Check Token Flow**
   - Open browser DevTools (F12)
   - Go to Application → Local Storage
   - Look for key starting with `clerk-db`
   - Should contain auth token

4. **Verify loggedInUser Query**
   - In `convex/auth.ts`, check:
   ```tsx
   export const loggedInUser = query({
     handler: async (ctx) => {
       const userId = await getAuthUserId(ctx);
       // ...
     },
   });
   ```

---

### 🔴 TypeScript Errors about Clerk

**Symptoms:**
- Build fails with TypeScript errors
- Errors mention Clerk types or imports
- `Cannot find module '@clerk/clerk-react'`

**Solutions:**

1. **Reinstall Clerk Packages**
   ```bash
   npm install @clerk/clerk-react @clerk/types --save
   ```

2. **Clear Node Modules and Reinstall**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Check TypeScript Config**
   - `tsconfig.json` should include paths for @clerk

4. **Restart IDE**
   - Sometimes TypeScript language server needs restart
   - Close and reopen VS Code

---

### 🔴 Webhook Returns 401 Unauthorized

**Symptoms:**
- Webhook keeps failing
- Clerk logs show 401 responses
- Users not syncing to database

**Solutions:**

1. **Remove Signature Verification (for now)**
   - If using signature verification, comment it out temporarily
   - Current code doesn't verify signatures strictly

2. **Verify Endpoint URL**
   - Should be: `https://your-convex-url/clerkWebhook`
   - Replace `your-convex-url` with actual deployment URL
   - Test in Postman: `curl -X POST https://your-url/clerkWebhook`

3. **Check CORS**
   - Clerk should be able to POST to Convex
   - Verify CORS isn't blocking the request

4. **Check Convex Logs**
   ```bash
   npx convex logs
   ```
   - Look for errors in webhook handler

5. **Enable Signature Verification Properly** (Production)
   - Install svix: `npm install svix`
   - Implement verification in `clerkWebhook.ts`
   - Test webhook delivery

---

### 🔴 "VITE_CONVEX_URL is undefined"

**Symptoms:**
- Error when app loads
- Console: "Cannot read properties of undefined"
- Related to VITE_CONVEX_URL

**Solutions:**

1. **Check .env.local**
   ```bash
   grep VITE_CONVEX_URL .env.local
   ```

2. **Format Should Be**
   ```
   VITE_CONVEX_URL=https://your-deployment.convex.cloud
   ```
   - Without trailing slash
   - HTTPS not HTTP

3. **Restart Dev Server**
   ```bash
   npm run dev
   ```

4. **Clear Browser Cache**
   - Hard refresh: Ctrl+Shift+R

---

### 🔴 Login Works Locally But Not on Deployed Site

**Symptoms:**
- Works on localhost:5173
- Doesn't work on deployed URL
- Clerk modal opens but auth fails

**Solutions:**

1. **Add Deployed URL to Clerk**
   - Clerk Dashboard → Settings → Domains
   - Add your deployed domain
   - Examples: `partnership-app.vercel.app`, `myapp.com`

2. **Update Redirects**
   - In Clerk: Settings → Paths
   - Set "Sign in URL" to your deployed domain
   - Set "Sign up URL" to your deployed domain

3. **Check CORS Settings**
   - Clerk Dashboard → API Keys
   - Verify domain whitelist includes your deployment

4. **Build and Deploy**
   ```bash
   npm run build
   # Deploy the dist folder
   ```

5. **Check Environment Variables on Deployment**
   - Deployed app needs same `.env.local` values
   - On Vercel: Add to project settings
   - On Netlify: Add to build environment variables
   - Key: `VITE_CLERK_PUBLISHABLE_KEY`

---

### 🔴 Multiple Clerk Instances/Conflicts

**Symptoms:**
- "Multiple Clerk instances detected" warning
- Unexpected auth behavior
- Issues with sign out

**Solutions:**

1. **Verify Single ClerkProvider**
   - Only one `<ClerkProvider>` in app
   - Check `src/App.tsx` and `src/main.tsx`
   - Remove duplicate providers

2. **Check for Old Auth Code**
   - Search for `@convex-dev/auth` imports
   - Search for `ConvexAuthProvider`
   - Remove if present

3. **Clear Old Imports**
   - Remove: `import { Authenticated, Unauthenticated } from "convex/react"`
   - Remove: `import { useAuthActions } from "@convex-dev/auth/react"`

---

### 🔴 UserButton Disappears or Doesn't Update

**Symptoms:**
- UserButton doesn't show after login
- Profile picture not showing
- UserButton doesn't work on sign out

**Solutions:**

1. **Check SignedIn Wrapper**
   - UserButton should be inside `<SignedIn>` component
   - In `src/App.tsx` header

2. **Clear Clerk Cache**
   - localStorage contains Clerk session
   - Hard refresh browser: Ctrl+Shift+R

3. **Verify Clerk UI Loaded**
   - Check browser console
   - Look for Clerk library loaded message

4. **Update UserButton Appearance** (optional)
   ```tsx
   <UserButton 
     appearance={{
       elements: {
         userButtonAvatarBox: "w-10 h-10 rounded-lg",
       },
     }}
   />
   ```

---

### 🟡 Performance: Slow Sign In

**Symptoms:**
- Sign in/up modal takes long to load
- Slow redirect after auth

**Solutions:**

1. **Check Network**
   - Open DevTools (F12)
   - Network tab
   - Look for slow requests to clerk.com

2. **Optimize Convex Client**
   - Lazy load Convex provider if large bundle
   - Only initialize when needed

3. **Use Clerk Cache**
   - Clerk caches in localStorage
   - Subsequent sign-ins are faster

4. **Check CDN Performance**
   - Clerk is served via CDN
   - Slow regions might be affected
   - Usually not an issue

---

### 🟡 Testing: Mock Clerk for Unit Tests

**Example:**
```tsx
// Mock Clerk for testing
jest.mock('@clerk/clerk-react', () => ({
  useAuth: () => ({
    isSignedIn: true,
    userId: 'test-user-123',
  }),
  SignedIn: ({ children }) => children,
  SignedOut: () => null,
}));
```

---

## Debug Mode

Enable verbose logging:

```tsx
// In App.tsx
const clerkConfig = {
  publishableKey: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
  logComponentStateInDev: true,
};

<ClerkProvider {...clerkConfig}>
```

---

## Getting Help

### Check These First:
1. ✅ Environment variables are set correctly
2. ✅ Dev server is running (`npm run dev`)
3. ✅ Browser cache is cleared
4. ✅ Console has no errors (F12)

### Debugging Commands:
```bash
# Check env vars
cat .env.local

# Restart dev server
npm run dev

# Check Convex logs
npx convex logs

# Clear and reinstall
rm -rf node_modules && npm install
```

### Documentation:
- Clerk: https://clerk.com/docs
- Convex: https://docs.convex.dev
- Troubleshooting: CLERK_SETUP_GUIDE.md

### Community:
- Clerk Support: https://support.clerk.com
- Convex Discord: https://discord.gg/convex

---

**Still stuck?** Check:
1. Browser console for actual errors
2. Convex logs for backend issues
3. Clerk dashboard for account/domain issues
4. This guide for your specific symptom

Most issues resolve with a server restart or cache clear! 🔄
