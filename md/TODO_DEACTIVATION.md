# TODO: Enhanced Member Deactivation

## Task
Add deactivation features:
1. Require admin to enter reason for deactivation
2. Show deactivation reason on member's profile
3. Allow scheduling auto-activation at a specific date/time

## Plan
1. [x] Update schema.ts - Add deactivation fields to members table
2. [x] Update members.ts - Modify deactivateMember mutation with new fields
3. [x] Update MemberManagement.tsx - Create deactivation dialog with reason and scheduled activation
4. [x] Update member display - Show deactivation info on member card
5. [x] Add scheduled activation - Auto-reactivate on member query

