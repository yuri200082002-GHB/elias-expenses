# Elias Expenses - Email Invitation Setup Guide

## Overview
This guide explains how to set up the email invitation flow for Elias Expenses. The system allows approved Admins to invite new users via email. Invited users receive a link to set their password and are automatically activated as Viewers.

## Prerequisites
- Supabase project with the initial schema migration applied
- At least one approved Admin account
- Access to Supabase Dashboard

## Step 1: Apply the SQL Migration

1. Go to your Supabase Dashboard
2. Navigate to **SQL Editor**
3. Copy the contents of `supabase/migrations/20240101000000_initial_schema.sql`
4. Paste and run the SQL

This creates:
- `profiles` table with invitation columns (`invited_by`, `invitation_token`, `invitation_expires`)
- RLS policies for Viewer/Admin permissions
- Helper functions for permission checks

## Step 2: Deploy the Edge Function

### Option A: Using Supabase CLI (Recommended)

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Link to your project
supabase link --project-ref YOUR_PROJECT_REF

# Deploy the invite-user function
supabase functions deploy invite-user

# Set environment variables (replace with your values)
supabase secrets set SUPABASE_URL=https://YOUR_PROJECT.supabase.co
supabase secrets set SUPABASE_ANON_KEY=YOUR_ANON_KEY
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
supabase secrets set INVITE_REDIRECT_URL=https://your-app-domain.com/accept-invitation
```

### Option B: Using Supabase Dashboard

1. Go to **Edge Functions** in the Supabase Dashboard
2. Click **Create a new function**
3. Name it `invite-user`
4. Copy the contents of `supabase/functions/invite-user/index.ts`
5. Deploy the function
6. Go to **Settings** → **Edge Functions** and add the environment variables:
   - `SUPABASE_URL`: Your project URL
   - `SUPABASE_ANON_KEY`: Your anon key
   - `SUPABASE_SERVICE_ROLE_KEY`: Your service role key (from Settings → API)
   - `INVITE_REDIRECT_URL`: Your app's accept invitation URL (e.g., `https://your-domain.com/accept-invitation`)

## Step 3: Configure Auth Settings

### 3.1 Redirect URLs

1. Go to **Authentication** → **URL Configuration**
2. Add your app's URLs to **Redirect URLs**:
   - `https://your-app-domain.com/accept-invitation`
   - `https://your-app-domain.com/reset-password`
   - `http://localhost:5173/accept-invitation` (for local development)
   - `http://localhost:5173/reset-password` (for local development)

### 3.2 Email Templates

1. Go to **Authentication** → **Email Templates**
2. Select **Invite user** template
3. Customize the template (optional). The default template includes a link like:
   ```
   {{ .SiteURL }}/accept-invitation?token={{ .Token }}
   ```
   
   Or use the default Supabase template which redirects to your configured URL.

### 3.3 SMTP Settings (Optional but Recommended)

For production, configure custom SMTP to avoid Supabase's rate limits:

1. Go to **Authentication** → **SMTP Settings**
2. Enable custom SMTP
3. Configure your email provider (SendGrid, Mailgun, AWS SES, etc.)

## Step 4: Test the Invitation Flow

### 4.1 As an Admin

1. Sign in as an approved Admin
2. Go to **User Management**
3. Click **Invite User**
4. Enter a test email address
5. Click **Send Invitation**

### 4.2 As the Invited User

1. Check the email inbox for the invitation
2. Click the invitation link
3. You'll be redirected to `/accept-invitation`
4. Set a password (minimum 8 characters)
5. Click **Set Password**
6. You'll be redirected to the login page
7. Sign in with your email and new password

### 4.3 Verify Permissions

As the new Viewer:
- ✅ Can view Dashboard
- ✅ Can view Transactions (read-only)
- ✅ Can view Recipients (read-only)
- ✅ Can use filters
- ❌ Cannot add/edit/delete transactions
- ❌ Cannot add/edit/delete recipients
- ❌ Cannot access User Management

## Step 5: Role Management

Admins can change user roles in User Management:

1. Go to **User Management**
2. Find the user in the **Approved Users** list
3. Click **Make Admin** or **Make Viewer**
4. Confirm the change

**Protection**: The last approved Admin cannot be demoted. The system prevents this to avoid locking out all admin access.

## Security Notes

### RLS Policies

The database enforces permissions at the row level:

| Action | Viewer | Admin | Pending |
|--------|--------|-------|---------|
| Read transactions | ✅ | ✅ | ❌ |
| Read recipients | ✅ | ✅ | ❌ |
| Read settings | ✅ | ✅ | ❌ |
| Insert/update/delete transactions | ❌ | ✅ | ❌ |
| Insert/update/delete recipients | ❌ | ✅ | ❌ |
| Update settings | ❌ | ✅ | ❌ |
| Read all profiles | ❌ | ✅ | ❌ |
| Update profiles (approve/role) | ❌ | ✅ | ❌ |

### Edge Function Security

The `invite-user` Edge Function:
- Verifies the caller is authenticated
- Checks the caller is an approved Admin in the database
- Uses the service role key only on the server
- Validates email format
- Checks for existing users before sending

## Troubleshooting

### "User already exists" Error
- The email is already registered
- Check User Management for the existing account
- If pending, approve it instead of inviting

### "Invitation already sent" Error
- An invitation was recently sent to this email
- Wait for the previous invitation to expire (24 hours)
- Or check if the user already accepted

### Email Not Received
1. Check spam/junk folder
2. Verify SMTP settings in Supabase Dashboard
3. Check Edge Function logs in Supabase Dashboard → Edge Functions → Logs
4. Verify the redirect URL is configured correctly

### Invalid/Expired Link
- Invitation links expire after 24 hours
- Request a new invitation from an Admin
- Ensure the redirect URL matches your app's domain

## Environment Variables

### Frontend (.env)
```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

### Edge Function Secrets
```
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
INVITE_REDIRECT_URL=https://your-app-domain.com/accept-invitation
```

## Testing on Another Device

1. Deploy your app to production (Vercel, Netlify, etc.)
2. Configure the production URL in Supabase Auth redirect URLs
3. Send an invitation to an email you can access on another device
4. Open the invitation link on the other device
5. Complete the password setup
6. Verify you can sign in and access the app

## Support

For issues:
1. Check Supabase Dashboard logs (Edge Functions → Logs)
2. Verify RLS policies are applied correctly
3. Ensure the Admin account has `role='admin'` and `approval_status='approved'` in the profiles table
