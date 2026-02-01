# Contribution Settings - Implementation Plan

## Phase 1: Backend (Convex)
- [x] 1.1 Add `contributionCalendar` table to schema
- [x] 1.2 Add mutations for manual contribution submission
- [x] 1.3 Add mutations for contribution settings
- [x] 1.4 Add queries for contribution history and settings
- [x] 1.5 Add credit balance field to schema for excess contributions

## Phase 2: Frontend Component
- [x] 2.1 Create ContributionSettings.tsx component
- [x] 2.2 Build manual contribution form
- [x] 2.3 Build contribution history view
- [x] 2.4 Build contribution settings panel
- [x] 2.5 Build pending contributions view

## Phase 3: Profile Integration
- [x] 3.1 Add "Contributions" sub-tab to ProfileManager
- [x] 3.2 Integrate ContributionSettings component
- [x] 3.3 Style to match existing design

## Phase 4: Polish & Test
- [x] 4.1 Add loading states
- [x] 4.2 Add error handling
- [x] 4.3 Test responsive layout
- [x] 4.4 Dark mode compatibility
- [x] 4.5 Add days remaining countdown banner
- [x] 4.6 Add notification on contribution submission with next deadline info
- [x] 4.7 Add dropdown in ContributionsList showing next contribution deadline when contribution is complete
- [x] 4.8 Update next contribution logic to use 1st of following month (calendar-based)
- [x] 4.9 Add credit balance system - excess contributions applied to future months

