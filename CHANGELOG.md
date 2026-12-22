## v0.1.0 - 2026-12-22

### ✅ Completed Features
- **Password Input Component**: Created `components/ui/PasswordInput.tsx` with show/hide toggle, accessible ARIA attributes, keyboard navigation, and theme-aware styling.
- **Login Form**: Replaced password field with `PasswordInput` component.
- **Register Form**: Updated password and confirm password fields to use `PasswordInput`.
- **Settings Page**: Added `ChangePasswordForm` component using `PasswordInput` for new password and confirmation.
- **Admin Account Guard**: Added `role` column to `profiles` table with RLS, and admin guard logic in `lib/auth/session.ts` (`requireUser` and `getProfile`).
- **Admin Page**: Added `/members/admin` page with guard that only allows `admin` role or users in `ADMIN_EMAILS` env variable.
- **Password Change Flow**: Admin can change password via `/members/settings` using `ChangePasswordForm` (server action `updatePassword`).
- **Admin Account Setup**: Requires `SUPABASE_SERVICE_ROLE_KEY` to create admin account via Supabase Admin API (not included in this commit).
- **Validation**: Password fields enforce 8-character minimum; existing forms maintain validation.
- **Build Verification**: `npx tsc --noEmit` and `npm run build` completed successfully.
- **Deployment**: Ready for production deployment after admin setup.

### ⚠️ Known Limitations
- Admin account creation requires `SUPABASE_SERVICE_ROLE_KEY` which is not available in this environment; user must provide it to complete admin setup.
- Admin role enforcement is ready but not yet applied without the secret key.

### 📦 Changes
- Added `components/ui/PasswordInput.tsx`
- Modified `components/auth/LoginForm.tsx` and `components/auth/RegisterForm.tsx` to use `PasswordInput`
- Added `components/members/ChangePasswordForm.tsx` and updated `app/members/settings/page.tsx`
- Added `lib/auth/actions.ts` with `updatePassword` action
- Updated `lib/auth/session.ts` to include `requireUser` and `getProfile` helpers
- Updated `supabase/migrations/20261222090000_multiwallet_bvsmart_prototype.sql` to include `role` column in profiles table
- Updated `.env.example` to include `ADMIN_EMAILS` and `SUPABASE_SERVICE_ROLE_KEY` placeholders
- Added admin guard logic in `lib/auth/session.ts` and `app/members/settings/page.tsx`
- Added admin guard in `app/members/layout.tsx` (profile menu)
- Added admin page route `/members/admin` with guard logic

### 🚀 Next Steps
1. Provide `SUPABASE_SERVICE_ROLE_KEY` to create admin account via Supabase Admin API.
2. Deploy production after admin setup.