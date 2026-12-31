# Public Record

A small, anonymous community archive for sharing harmful experiences with government and public administration. The site stores submissions privately in Supabase and displays counts for broad topics. Individual stories are displayed only when the submitter opts in, after a moderator edits a redacted copy (see Moderated public feed). Raw narratives are never public.

## Run locally

This is a static site: open `index.html` in a browser to preview the design. To enable submission and live theme counts, connect a Supabase project as described below. Until configured, the form explains that the archive is not connected.

## Connect Supabase

1. Create a Supabase project and open its **SQL Editor**.
2. Run the contents of [`supabase/schema.sql`](supabase/schema.sql). This creates the submissions table, restrictive row-level security policies, and a public RPC that returns only aggregate topic counts.
3. Set `supabaseUrl` and `supabaseAnonKey` in `config.js` to the project's **Project URL** and **anon/public key** (or inject those values at build/deploy time). The anon key is intended for browser use. **Never use or expose a service-role key.**
4. Host the static files on any HTTPS-capable static host. Configure Supabase Auth URL settings / allowed origins if your deployment requires them, and test a submission and the aggregate counts before launch.

The `experiences` table intentionally has no public `SELECT` policy. Anonymous visitors can insert only the allowed submission fields. The `get_public_theme_counts()` function returns fixed topic labels and totals only; it does not return narratives, agency details, or submission identifiers.

## Privacy and launch checklist

- This is a sensitive-data project. The prompts explicitly discourage names, case numbers, addresses, and identifying details, but free-text content can still contain personal information. Before collecting real submissions, decide who can access the Supabase project, establish a deletion/retention process, and review applicable privacy and data-protection requirements.
- The current starter does not include abuse prevention, moderation, or a deletion-request workflow. Add appropriate controls before public launch; consider CAPTCHA/rate limiting and an operator-only process to remove harmful or identifying content.
- Public counts start at zero and reveal only topic totals. For stronger protection against inference, consider suppressing low counts (for example, totals under 5) before launch.
- The site is not an official complaint channel, legal service, or emergency resource. Add region-appropriate support information before inviting submissions.
- This project does not collect accounts, names, email addresses, or IP addresses in the application code. Hosting providers and Supabase may have their own operational logs and retention settings; review those settings and disclose them clearly.

## Files

- `index.html` — accessible landing page, topic form, and community theme section.
- `styles.css` — responsive visual design.
- `app.js` — validation, private submission, and aggregate theme loading.
- `config.js` — public Supabase URL and anon-key configuration.
- `supabase/schema.sql` — database schema, row-level security, and aggregate-only RPC.

## Moderated public feed

`supabase/moderation.sql` adds a consent-based, human-moderated public feed:

1. Run `supabase/schema.sql`, then `supabase/moderation.sql` in the SQL Editor.
2. Create moderator accounts in Supabase Auth (Authentication → Users), then add each moderator's user UUID to `public.moderators`. Use strong passwords and MFA.
3. Submitters may opt in to publication (`publish_consent`). Without opt-in, a story is counted in topic totals only and never enters the moderation queue.
4. Moderators sign in at `moderate.html`. `screen.js` highlights likely identifiers (emails, phones, SSNs, case numbers, dates, addresses, possible names) — it flags for human review and never redacts automatically. The moderator edits a public version and approves; `approve_story()` copies only the redacted text into `public_stories` and refuses stories without consent.
5. The public site reads `public_stories` only: redacted text, topics, service area, and month/year. No link back to the raw submission is exposed to anonymous visitors.
6. Each submitter gets a random removal code (only its SHA-256 hash is stored). Entering the code on the site deletes the raw submission and, by cascade, its public copy.

Before enabling the feed with real submissions, confirm the project's IRB protocol covers publishing edited narratives, and decide who moderates and how quickly. Consider batching approvals (e.g. weekly) so publication timing cannot identify a submitter. An AI "suggest redaction" step can be added later in the moderation page; it should propose edits for human approval, never publish directly, and sending narratives to an external model API needs consent language and IRB review first.

## Spam protection (Cloudflare Turnstile)

The page ships with the CAPTCHA disabled (`TURNSTILE_SITE_KEY` placeholder in
`index.html`); submissions then go directly to Supabase as before. To enable:

1. Create a Turnstile widget in Cloudflare for the site's domain.
2. Replace `YOUR_TURNSTILE_SITE_KEY` in `index.html` with the site key.
3. In Supabase, add the secret key as the `TURNSTILE_SECRET_KEY` function
   secret. Keep it out of GitHub.
4. Deploy the function: `supabase functions deploy submit-experience --no-verify-jwt`
   (source: `supabase/functions/submit-experience/index.ts`; it verifies the
   Turnstile token, then inserts only the allowed fields, including
   publication consent and the removal-code hash).
5. Publish the page and send a test story.
6. Run `supabase/captcha.sql` last. Until then, bots can bypass the CAPTCHA
   by writing to the database directly.

## Study-modeled fields

The form's optional structured questions mirror the Do No Harm interview
protocol (revised Dec 1, 2026): level of government, person/office vs.
law/policy, interaction channel, timing, impact areas, 0–10 severity,
still-affecting, the participant's own word for the experience,
responsibility attribution, and appeal experience. Run
`supabase/study_fields.sql` BEFORE publishing the updated form.
