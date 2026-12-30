# LCCB Church App

Face-scan attendance, members, follow-up and reports.
Hosting: GitHub Pages. Database and login: Supabase. No build step.

## Files
- `index.html`: page layout
- `css/styles.css`: base layout
- `css/theme.css`: colors, navigation and components
- `js/config.js`: Supabase URL and publishable key
- `js/app.js`: app logic
- `js/ui.js`: interface helpers
- `supabase/`: database scripts, run in order in the SQL Editor

## Making a change
1. Create a branch, for example `feature/birthday-list`.
2. Test locally: `python -m http.server 8000`, then open http://localhost:8000
3. Open a pull request and wait for the check to pass.
4. Test again, then merge into `main`. GitHub Pages publishes `main`.

The local copy uses the live database, so use clearly named test records and delete them.

## Before using a new database
- Turn off new user sign-ups in Supabase Authentication.
- Add staff accounts yourself, and add their emails to `app_admins`.
- Add your Pages and localhost addresses to the Auth redirect URLs (for password reset).

## Backup
Export members and attendance to CSV from the app regularly and keep the files private.
Never commit member data to this repository.
