# Poll Feature Implementation Summary

## Overview
A complete poll feature has been added to the chat section of the Partnership platform. Admins can create polls while all members can vote on them.

## Features

### Admin Capabilities
- **Create Polls**: Admins (admin or sudoAccountant roles) can create polls with multiple options
- **Manage Polls**: Close or delete polls they created
- **View Results**: See real-time voting results and statistics

### Member Capabilities
- **Vote on Polls**: Members can vote on active polls
- **Change Votes**: Members can change their vote at any time while the poll is open
- **View Results**: See live voting results with percentages and vote counts
- **Closed Poll Status**: Can see when a poll is closed

## Technical Implementation

### 1. Database Schema (`convex/schema.ts`)
Added two new tables:

**polls table**:
- `createdBy`: ID of the admin who created the poll
- `question`: The poll question text
- `options`: Array of poll options
- `createdAt`: Timestamp of creation
- `closedAt`: Optional timestamp when poll was closed
- `isClosed`: Boolean status of poll

**pollVotes table**:
- `pollId`: Reference to the poll
- `memberId`: Reference to the member voting
- `selectedOption`: The option they selected
- `votedAt`: Timestamp of the vote

Indexed by: creator, time, poll ID, member ID, and poll-member combo for efficient queries.

### 2. Backend Mutations (`convex/polls.ts`)

**getActivePolls()**
- Retrieves all polls (active and closed)
- Enriches with vote counts, vote distribution, and member's vote
- Returns creator name and member's voting status

**createPoll()**
- Admin only function
- Validates poll has question and at least 2 unique options
- Creates poll in database

**votePoll()**
- Members can vote or change their vote
- Validates poll exists and is open
- Validates selected option is valid
- Updates existing vote or creates new one

**closePoll()**
- Only creator or admin can close poll
- Sets isClosed flag and closedAt timestamp
- Members can still see results but cannot vote

**deletePoll()**
- Only creator or admin can delete
- Cascades delete to all related poll votes

### 3. Frontend Components

**PollSection.tsx** (`src/components/PollSection.tsx`)
- Displays all active and closed polls
- Admin poll creation form with:
  - Poll question input
  - Dynamic option addition/removal
  - Form validation
- Poll voting UI with:
  - Visual progress bars showing vote percentages
  - Vote count display
  - Member vote indicator
  - Voting status message
- Admin controls:
  - Close poll button
  - Delete poll button
- Responsive design with dark mode support

**Chat.tsx** integration
- Added import for PollSection component
- Added `showPolls` state to toggle polls visibility
- Added poll toggle button with smooth animations
- Integrated PollSection with conditional admin check
- Toggle button animates and shows poll/hide state

## User Interface

### Toggle Button
- Located above the message input area
- Shows "Show Polls" / "Hide Polls" with smooth rotation animation
- Changes color when active

### Create Poll (Admin Only)
- "Create Poll" button expands to form
- Input for poll question
- Dynamic options with add/remove buttons
- Create and Cancel buttons
- Form validation with error toast notifications

### Polls Display
- Shows all polls (active and closed)
- Poll creator and vote count
- Visual progress bars for each option
- Vote percentage and count for each option
- Member vote highlight in blue
- Voting status message ("You voted for: Option" or "Click to vote")
- Closed status indicator

### Poll Actions (Admin Only)
- Close button to close voting while keeping poll visible
- Delete button to remove poll entirely
- Confirmation dialog for delete action

## Authentication & Authorization

- Uses Clerk email authentication (with Convex auth fallback)
- Admin check: `role === "admin" || role === "sudoAccountant"`
- Members can only vote, not create/manage polls
- Admin can create, close, and delete any poll
- Users can change their vote on open polls
- Cannot vote on closed polls

## User Experience

- Toast notifications for all actions (success/error)
- Loading states during poll creation and voting
- Real-time vote count updates
- Clean, intuitive UI with dark mode support
- Responsive design for all screen sizes
- Member verification badges in chat context
- Smooth animations and transitions

## How to Use

### For Admins:
1. Click "Show Polls" button in the chat section
2. Click "Create Poll" button
3. Enter the poll question
4. Add options (min 2, can add more)
5. Click "Create Poll"
6. Manage polls with close/delete buttons

### For Members:
1. Click "Show Polls" button to see available polls
2. Click on any option to vote
3. Can change vote by clicking a different option
4. View live results with percentages
5. Cannot vote on closed polls

## Future Enhancement Ideas

- Poll duration/auto-close feature
- Poll result notifications
- Export poll results
- Anonymous polls
- Poll analytics dashboard
- Poll templates
- Multiple choice polls
- Poll comments/discussions
