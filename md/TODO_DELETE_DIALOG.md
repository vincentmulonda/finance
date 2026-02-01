# TODO: Custom Delete Confirmation Dialog

## Task
Create a beautiful custom confirmation dialog for deleting users that requires:
1. Copy a text and paste it to confirm
2. Only enable delete button when text matches

## Plan
1. [x] Add state for delete confirmation dialog (show, memberId, memberName, confirmText, copiedText)
2. [x] Create a custom DeleteConfirmationDialog component with:
   - [x] Warning message about irreversible action
   - [x] Text to copy (e.g., "DELETE_MEMBER_CONFIRM")
   - [x] Input field to paste the copied text
   - [x] Copy button for convenience
   - [x] Confirm button that only enables when text matches
   - [x] Red danger color scheme with lock icon
   - [x] Smooth animations
3. [x] Replace browser confirm() with the custom dialog in handleDelete
4. [x] Update UI to show the dialog instead of browser alert

