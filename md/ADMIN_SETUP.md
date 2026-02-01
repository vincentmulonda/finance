# Admin User Setup Guide

## Your Admin Account

**Email:** vincentmulonda00@gmail.com  
**Password:** mulonda123##  
**Role:** sudoAccountant (Admin)

## How to Set Up Admin Access

### Option 1: Sign Up as Admin (Recommended)

1. **Start the app**: `npm run dev`
2. **Go to login page**: http://localhost:5174
3. **Click "Sign up"** in the ClerkLoginForm
4. **Enter credentials:**
   - Email: `vincentmulonda00@gmail.com`
   - Password: `mulonda123##`
5. **Complete profile setup:**
   - Name: Vincent Mulonda
   - Phone: (optional)
6. **Access admin dashboard**

Once you sign up with these credentials, the system will automatically create you as the first member. In this system, **the first member is automatically promoted to `sudoAccountant` (Admin) role**.

### Option 2: Promote Existing User to Admin

If you already have an account and want to make it admin:

1. Sign in with your existing account
2. The first user to create a profile becomes admin automatically
3. If you need to change an existing user to admin, you can:
   - Use the Admin Dashboard (once logged in as admin)
   - Or manually update the database

### Option 3: Use Admin Initialization (Advanced)

There's an `ensureAdminUserExists` mutation in `convex/admin.ts` that can:
- Verify the admin user exists
- Create the admin profile if needed
- Ensure the sudoAccountant role is set

This is called programmatically when needed.

## Admin Dashboard Features

Once logged in as admin (sudoAccountant), you get access to:

✅ **Admin Dashboard** - See all members and system stats  
✅ **Member Management** - Add, edit, deactivate members  
✅ **Contribution Approvals** - Approve/reject member contributions  
✅ **Loan Management** - Approve/reject member loans  
✅ **Reports** - Generate financial and member reports  
✅ **System Settings** - Configure partnership settings  
✅ **Advanced Tools** - Manage data and system operations

## How Admin Role Works

The system uses a `role` field with two values:

- **`"member"`** - Regular partnership member  
  - Can submit contributions
  - Can request loans
  - Can chat with others
  - Can view own data

- **`"sudoAccountant"`** - Admin user  
  - Can do everything a member can
  - Can approve/reject contributions
  - Can approve/reject loans
  - Can manage all members
  - Can generate reports
  - Can modify system settings
  - Can deactivate members
  - Can delete members

## Role Permissions

The app checks `currentMember.role === "sudoAccountant"` to:
- Display the AdminDashboard instead of MemberDashboard
- Enable admin-only buttons and features
- Restrict access to sensitive operations

## What Happens on First Sign In

1. **You sign in** → Clerk authenticates you
2. **App loads** → Checks if you have a member profile
3. **First sign in** → Redirects to ProfileSetup page
4. **You create profile** → Member record created in database
5. **Auto-promotion** → Since you're the first member → Role set to "sudoAccountant"
6. **Dashboard loads** → Shows AdminDashboard (because role === "sudoAccountant")

## Testing the Setup

```bash
# Start dev server
npm run dev

# In another terminal, you can check if admin exists
npx convex run admin.ensureAdminUserExists

# Or check the database
# Go to https://dashboard.convex.dev
# View the 'members' table
# Should see: username="vincentmulonda00@gmail.com", role="sudoAccountant"
```

## Password Management

⚠️ **Important:**
- The password `mulonda123##` is used for authentication via Clerk
- It's hashed and secured by Clerk
- Never share this password
- Change it in Clerk dashboard if needed

To change admin password later:
1. Go to Clerk Dashboard (https://dashboard.clerk.com)
2. Find the user: vincentmulonda00@gmail.com
3. Update password in user settings

## If Admin User Isn't Created

If you sign up but don't see the admin dashboard:

1. **Check the role in database:**
   - Go to Convex Dashboard
   - View "members" table
   - Find your entry
   - Check the "role" field

2. **If role is "member":**
   - Update it to "sudoAccountant"
   - Or sign out and start fresh

3. **If member doesn't exist:**
   - Complete the ProfileSetup page
   - This will create the member record

4. **Need help:**
   - Check TROUBLESHOOTING.md
   - Review ERROR_FIXES.md
   - Check Convex logs

## Summary

✅ Email: vincentmulonda00@gmail.com  
✅ Password: mulonda123##  
✅ Sign up → First member → Auto-admin  
✅ Access admin dashboard  
✅ Manage entire partnership  

You're all set! 🎉
