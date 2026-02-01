# Phone Number Validation Implementation

## Task: Allow Malawian phone numbers (TNM or Airtel) with default +265 prefix

## Steps

### Step 1: Create phone utility functions
- [x] Create `src/lib/phoneUtils.ts` with Malawian phone validation logic
  - Validate TNM prefixes: 088, 099, 077
  - Validate Airtel prefixes: 091, 099
  - Auto-add +265 prefix if missing
  - Normalize to format: +265XXXXXXXXX

### Step 2: Update ProfileSetup.tsx
- [x] Import phone utilities
- [x] Add phone validation state and error messages
- [x] Validate phone on submit and auto-format
- [x] Update placeholder - +265 shown as prefix, user enters 9 digits

### Step 3: Update ProfileManager.tsx
- [x] Import phone utilities
- [x] Add phone validation on profile update submit
- [x] Update placeholder - +265 shown as prefix, user enters 9 digits

### Step 4: Update convex/members.ts
- [x] Normalize phone numbers in createMemberProfile mutation
- [x] Normalize phone numbers in updateProfile mutation

## Implementation Details

### Malawian Phone Format
- UI displays "+265" as prefix, user enters 9 digits
- Stored as: +265XXXXXXXXX
- TNM: 088XXXXXXX, 099XXXXXXX, 077XXXXXXX
- Airtel: 091XXXXXXX, 099XXXXXXX

