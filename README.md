# Servify

> Services, Simplified — connecting customers with trusted local service providers in Malaysia.

## Project Structure

```
servify/
├── index.html              # Homepage + auth modals + listings
├── dashboard.html          # User dashboard (provider & seeker)
├── provider-profile.html   # Provider profile (edit + public seeker view)
├── auth-callback.html      # Supabase OAuth / magic-link callback handler
├── 404.html                # 404 page
├── _redirects              # Netlify SPA redirect rules
├── vercel.json             # Vercel SPA rewrite rules
└── supabase/
    └── functions/
        ├── admin-users/        # Edge function: list all users (admin only)
        ├── admin-ban-user/     # Edge function: ban/unban a user (admin only)
        └── delete-account/     # Edge function: PDPA-compliant account deletion
```

## Deployment and backend notes

The current repository contains the public website, the `/app` client, legal pages, and a starter `supabase-setup.sql`. The starter SQL does **not** describe every table, RPC, storage bucket, policy, or Edge Function used by the current app. Treat the live Supabase schema as a separate deployment artifact and keep its migrations in version control before relying on this project for production.

`vercel.json` response headers are not a Vercel Firewall configuration. Vercel WAF rules are managed in the Vercel project dashboard (or supported CLI), and they only filter requests that reach Vercel. This app calls Supabase directly from the browser, so WAF rules on the website do not protect Supabase Auth, Data API, Realtime, or Storage. Configure and verify Supabase-side rate limits and RLS separately; route abuse-sensitive public writes through a server-side control where practical.

Before deploying a backend change:
1. Inspect the live Supabase tables, functions, grants, RLS policies, and Storage policies.
2. Apply migrations to a staging project first, then exercise signup, provider verification, listing moderation, reviews, reports, account export, and deletion with test accounts.
3. Keep the Supabase service-role key only in Supabase Edge Function secrets. Never put it in browser code or Git.
4. Confirm Auth URL allow-lists and the signup email template in Supabase Dashboard → Authentication.
5. Confirm the actual deployed deletion and admin Edge Function source is available and reviewed. Those function sources are not present in this repository.

`security-hardening.sql` adds database triggers that block users from assigning themselves privileged roles or approving their own listings. It is a proposed migration for the current known tables, not a complete security review. Review it against the live schema and existing policies before applying it. It does not remove unknown permissive policies or configure all KYC access controls.

The signup email template is in `email-templates/confirm-signup.html`. Paste its HTML into Supabase Dashboard → Authentication → Email Templates → Confirm signup, then send a test email to check the link and logo rendering. This repository file does not change the hosted Supabase template automatically.

## Deploy the site
- **Vercel**: connect the repository; `vercel.json` contains the site's routing and response headers.
- **Netlify**: connect the repository; `_redirects` contains the SPA route fallback.

## Tech Stack
- Pure HTML/CSS/JS — no build step required
- [Supabase](https://supabase.com) — auth, database, storage, edge functions
- Google Fonts — Syne + DM Sans
