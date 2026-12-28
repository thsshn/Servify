# Servify Lead Engine

The Lead Engine backend is deployed to the connected Supabase project and the database schema is installed. The feature branch contains the admin dashboard integration for desktop and the mobile admin app.

## Current discovery scope
- Perak and Selangor, Malaysia.
- Ten service categories per state (20 search queries per manual run).
- Public search result evidence only: business title, snippet, source URL, category and state.
- Discovery does not log into social accounts, scrape private profiles, or send messages.

## Required configuration
- Add `SERPER_API_KEY` to the Supabase Edge Function secrets to enable real discovery. Without it, a run is recorded as failed with a configuration error.
- Keep outreach disabled. The deployed worker intentionally returns a disabled response for send-approved; it does not send email or social messages.
- No scheduled discovery has been configured. Runs are initiated manually from the admin dashboard so activity is visible and controlled.

## Safeguards
- Admin session is verified by Supabase Auth and `public.is_admin()`; Edge Function JWT verification is enabled.
- Prospect, event and run tables have RLS policies restricted to admins.
- Rediscovery updates evidence and last-seen timestamps without overwriting human status decisions.
- Do-not-contact is sticky: database trigger prevents clearing opt-out or changing an opted-out prospect back to a contactable status.
- Status changes and opt-outs are recorded in outreach activity.

## Before any outreach is considered
Verify applicable Malaysian PDPA requirements and lawful basis, sender identity and domain authentication, consent/legitimate-interest assessment, unsubscribe workflow, suppression handling, reply and bounce processing, and a human approval step. Social DMs remain out of scope.
