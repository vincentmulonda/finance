# TODO: Fix Reports Visibility for Members

## Task
The toggle button in AdminDashboard controls reports visibility for members, but Reports.tsx doesn't respect this setting. It always shows reports to all users.

## Plan
1. [x] Read and understand the current Reports.tsx implementation
2. [x] Read AdminDashboard.tsx to understand how the toggle works
3. [x] Read MemberDashboard.tsx to understand member context
4. [x] Modify Reports.tsx to:
   - [x] Fetch reports visibility setting using useQuery(api.settings.getReportsVisibility)
   - [x] Check if user is a member (not admin) and visibility is disabled
   - [x] Show "Reports are hidden by admin" message instead of reports when disabled
   - [x] Show full reports when enabled OR for admin users

## Implementation Details
- Need to import useQuery and api from convex
- Add visibility check at the start of Reports component
- Add conditional rendering based on visibility and user role
- Admin users (sudoAccountant) should always see full reports
- Regular members should only see reports when enabled

