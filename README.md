# Public Record

A small, anonymous community archive for sharing harmful experiences with government and public administration. The site stores submissions privately in Supabase and displays only counts for broad topics—never individual narratives.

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
