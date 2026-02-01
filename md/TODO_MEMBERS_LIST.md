# TODO: Partnership Chat Members List Feature

## Task
On Partnership Chat, when user clicks it must show all the list of members participating in the group.

## Implementation Steps

### Step 1: Add Members Button to Chat Header ✅
- Add a "Members" button with icon in the chat header
- Display member count badge on the button

### Step 2: Implement Members List Panel ✅
- Create a panel showing all members
- Display member names with online/offline indicators
- Sort by online status (online first)
- Display member count stats
- Show verification status for each member

### Step 3: Styling ✅
- Style the members list with proper spacing and colors
- Add hover effects
- Ensure dark mode compatibility

## Status
- [x] Add Members button to header
- [x] Implement members list panel
- [x] Add styling
- [x] Show verification status
- [ ] Test functionality

## Files Modified
- src/components/Chat.tsx
- convex/messages.ts (added isVerified field to getMembersWithOnlineStatus query)

