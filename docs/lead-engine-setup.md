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

## v3 (28 Dec 2026)
- Source: Serper Places (Google Maps) - real businesses with phone, address, rating. 10 towns (Ipoh, Taiping, Teluk Intan, Sitiawan, Kampar, Shah Alam, Petaling Jaya, Klang, Subang Jaya, Kajang) x 12 Servify categories. One state per run (60 searches).
- Skips businesses already on Servify (name or phone). De-duplicates by Google Maps id, phone, then name+town.
- Weekly cron 'weekly-lead-discovery' (Mon 10:23 MYT), authenticated with private.app_secrets 'lead_cron_token' via lead_engine_cron_ok().
- No automatic sending. Admin invites one business at a time with the WhatsApp button (opens WhatsApp with a prefilled EN/BM invite incl. STOP opt-out); it is recorded as contacted.
- Needs Edge Function secret SERPER_API_KEY (added by the owner).
