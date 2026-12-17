# KME CRM

Customer relationship management workspace for small and medium businesses: deals and pipeline, shared with the other KME apps through one sign-in.

**Live demo:** https://masukundani-png.github.io/CRM/ (sample data in your browser)  
**Portfolio:** https://masukundani-png.github.io/

## Live mode with Supabase (real accounts and server storage)

With no keys this app runs as a demo: data and sign-in live in the browser. With a Supabase project it uses real accounts and keeps data on the server, so everyone sees the same pipeline.

**Not yet tested against a real Supabase project.** The SQL (tables, row-level security, triggers) is tested locally against Postgres in `supabase/tests/policies.check.mjs`; the browser code is unit-tested with a fake client. Try it with test data first.

1. Create a project at supabase.com. In Authentication, turn on email sign-in and set the Site URL to `https://masukundani-png.github.io`.
2. In the SQL editor run, in order: `supabase/migrations/0001_profiles.sql`, then `supabase/migrations/0002_crm.sql`. Both are safe to run again. Use the same Supabase project as the other KME apps so one account works everywhere.
3. In Authentication, add the users. Everyone starts as **Manager**. Make the first Owner in the SQL editor:
   `update public.profiles set role = 'Owner' where email = 'you@example.com';`
4. In this repository open Settings, Secrets and variables, Actions, Variables, and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the anon / publishable key). Re-run the Pages workflow.
5. The anon key is meant to be public: what each person can do is decided by row-level security. Never put the service_role key in this app or in GitHub variables.

In live mode the workspace is shared by all signed-in staff. What the database enforces whatever the browser sends: only signed-in staff can read or write; the person who made a record is set by the server; deal stage, value (not negative) and probability (0 to 100), task status and contact status are checked; activity history cannot be edited; only the maker of a record or the Owner can delete it; only the Owner can change workspace settings (currency, names).

The sample dataset button is hidden in live mode so demo data does not land in a real workspace. Records are stored as JSON, one table per kind, so adding a field to the app needs no migration.
