# Poll Feature - Quick Reference

## Files Modified/Created

### New Files
- `convex/polls.ts` - Backend mutations and queries
- `src/components/PollSection.tsx` - React component for poll UI

### Modified Files
- `convex/schema.ts` - Added polls and pollVotes tables
- `src/components/Chat.tsx` - Integrated poll section with toggle

## Key Changes in Chat

```tsx
// Import added
import { PollSection } from "./PollSection";

// New state
const [showPolls, setShowPolls] = useState(false);

// New UI section (before message input)
<button onClick={() => setShowPolls(!showPolls)}>
  {showPolls ? "Hide Polls" : "Show Polls"}
</button>
{showPolls && <PollSection isAdmin={isAdmin} />}
```

## Admin Features

✅ Create polls with custom questions and options
✅ Close polls (members can't vote but see results)
✅ Delete polls (removes poll and all votes)
✅ View real-time vote counts and percentages
✅ See who voted for what (in vote breakdown)

## Member Features

✅ Vote on active polls
✅ Change vote on open polls
✅ View live voting results
✅ See vote percentages and counts
✅ Cannot vote on closed polls

## Database Tables

**polls**
- createdBy: ID of admin creator
- question: Poll question
- options: String array of choices
- isClosed: Boolean
- createdAt, closedAt: Timestamps

**pollVotes**
- pollId: Reference to poll
- memberId: Reference to voter
- selectedOption: Their choice
- votedAt: Vote timestamp

## API Endpoints (Convex)

```typescript
// Queries
api.polls.getActivePolls(email?: string)

// Mutations
api.polls.createPoll(question, options, email)
api.polls.votePoll(pollId, option, email)
api.polls.closePoll(pollId, email)
api.polls.deletePoll(pollId, email)
```

## Authorization

- Only admins (admin/sudoAccountant roles) can create polls
- Only poll creator or admin can close/delete
- Any member can vote on open polls
- Members cannot vote on closed polls

## Styling

- Uses Tailwind CSS with dark mode support
- Responsive design for mobile/tablet/desktop
- Blue gradient buttons for admin actions
- Progress bars showing vote percentages
- Icons for all actions
- Smooth animations and transitions

## Error Handling

- Toast notifications for all operations
- Validation for poll creation (min 2 unique options)
- Permission checks (admin only for creation/deletion)
- Poll state validation (can't vote on closed polls)
- Duplicate vote prevention (updates instead of creating new)

## Testing Checklist

- [ ] Admin can create a poll
- [ ] Admin can see create form
- [ ] Poll appears in list after creation
- [ ] Members can vote on open polls
- [ ] Members can change their vote
- [ ] Vote count updates in real-time
- [ ] Admin can close poll
- [ ] Members cannot vote on closed poll
- [ ] Admin can delete poll
- [ ] Poll disappears after deletion
- [ ] Dark mode works correctly
- [ ] Mobile responsive
- [ ] Toast notifications work
- [ ] Form validation works
