# Quick Start Checklist - Clerk Authentication

## ✅ Already Completed

- [x] Installed Clerk packages (@clerk/clerk-react, @clerk/types)
- [x] Updated src/App.tsx with ClerkProvider
- [x] Created src/components/ClerkLoginForm.tsx
- [x] Updated convex/auth.ts with user sync mutations
- [x] Created convex/clerkWebhook.ts for webhook handling
- [x] Updated src/main.tsx (removed old auth provider)
- [x] Created documentation files

## 📋 Before Running the App

### Step 1: Verify Environment Variables (2 min)
- [ ] Check `.env.local` has `VITE_CLERK_PUBLISHABLE_KEY`
- [ ] Check `.env.local` has `CLERK_SECRET_KEY`
- [ ] Check `.env.local` has `VITE_CONVEX_URL`

```bash
# View your .env.local
cat .env.local | grep CLERK
cat .env.local | grep CONVEX
```

### Step 2: Install Dependencies (1 min)
```bash
cd /home/hp/Documents/code/backupcode/partnersh-final
npm install
```

### Step 3: Update Convex Configuration (5 min)
Create or update `convex/convex.json`:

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

Get the domain from: https://dashboard.clerk.com → Settings → API Keys

### Step 4: Update Database Schema (5 min)
In `convex/schema.ts`, add the `users` table:

```tsx
import { authTables } from "@convex-dev/auth/server";

export default defineSchema({
  ...authTables,
  
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    role: v.string(),
    createdAt: v.string(),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_email", ["email"]),

  // ... rest of your tables
});
```

### Step 5: Deploy Convex (3 min)
```bash
npx convex deploy
```

This will prompt you to authenticate and deploy your backend changes.

### Step 6: Set Up Clerk Webhooks (5 min) - OPTIONAL but RECOMMENDED
1. Go to https://dashboard.clerk.com
2. Select your application
3. Go to **Webhooks** (left sidebar)
4. Click **Create** webhook
5. Set the endpoint:
   ```
   https://your-convex-deployment.convex.cloud/clerkWebhook
   ```
   (Replace `your-convex-deployment` with your actual deployment URL)
6. Subscribe to events:
   - user.created
   - user.updated  
   - user.deleted
7. Copy the **Signing Secret** and save it (you may need it later for signature verification)

## 🚀 Start Development Server

```bash
npm run dev
```

This command runs:
- Frontend: `vite --open` (opens http://localhost:5173)
- Backend: `convex dev` (starts local Convex server)

## ✨ Test the Login Flow

### Test Sign Up
1. Click "Partnership Member" (or Partnership Management portal)
2. Click "Sign up"
3. In the Clerk modal, fill in:
   - Email: test@example.com
   - Password: TestPassword123!
4. Should redirect to app and show loading

### Test Sign In
1. Go back to login
2. Click "Sign in"
3. Use the credentials you just created
4. Should show authenticated dashboard

### Verify Database Sync
1. Open Convex dashboard: https://dashboard.convex.dev
2. Go to your project
3. Check the database - your test user should be there

## 🔧 If Something Doesn't Work

### Issue: Clerk modal doesn't appear
**Solution:**
- Check that `VITE_CLERK_PUBLISHABLE_KEY` is correct
- Check browser console for errors (F12)
- Verify Clerk domain in `.env.local` matches your Clerk app

### Issue: Can't sign in after sign up
**Solution:**
- Check Convex logs: `npx convex logs`
- Verify webhook is configured (if you set it up)
- Try clearing browser cache and cookies
- Make sure `convex.json` has Clerk provider configured

### Issue: "No account found" after sign up
**Solution:**
- This means user wasn't synced to Convex
- Check if webhook is configured
- Without webhook, users are synced on first successful auth attempt
- Give it a few seconds and try signing in again

### Issue: TypeScript errors about Clerk
**Solution:**
```bash
npm install @clerk/clerk-react @clerk/types --save
npm run build
```

## 📖 Documentation Available

- **CLERK_SETUP_GUIDE.md** - Complete setup instructions
- **CLERK_MIGRATION_GUIDE.md** - How to update components  
- **CLERK_IMPLEMENTATION_SUMMARY.md** - All changes made
- **.env.local.example** - Environment variables reference

## 🎯 Next Steps After Getting It Working

1. Test on a real device (not just localhost)
2. Add password reset functionality (Clerk provides this)
3. Configure social login (Google, Apple, etc.) in Clerk dashboard
4. Set up custom branding in Clerk dashboard
5. Configure webhook signature verification for production
6. Remove old auth components if no longer needed:
   - src/SignInForm.tsx
   - src/SignOutButton.tsx
   - src/components/LoginForm.tsx

## 🆘 Need Help?

- **Clerk Issues**: https://support.clerk.com
- **Convex Issues**: https://discord.gg/convex
- **Documentation**: 
  - Clerk: https://clerk.com/docs
  - Convex: https://docs.convex.dev

---

**Estimated time to fully working:** 15-20 minutes
**Difficulty level:** Easy

You're ready to go! 🎉
