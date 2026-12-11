# WilliamEst Music Library
1. Create a Supabase project. In supabase.sql, replace you@gmail.com with your Google address, then run the file in the SQL Editor.
2. Google Cloud Console: create an OAuth Client ID (Web). Redirect URI: https://YOUR-PROJECT.supabase.co/auth/v1/callback. Publish the consent screen.
3. Supabase > Authentication: enable Google with that ID and secret, disable Email. Set Site URL and redirect URLs to your site and http://localhost:5173.
4. Copy .env.example to .env; add the project URL and anon key (never the service_role key).
5. npm install, then npm run dev. To publish, import into Vercel or Netlify, add the two variables, build `npm run build`, output `dist`.

## Add the recordings
Download each Drive folder (Drive makes a zip), unzip, then Admin > pick day and category > select the files > Upload.
Check your Supabase plan's file-size and storage limits.

## Install on phones
Android Chrome: menu > Install app. iPhone Safari: Share > Add to Home Screen. Download songs from inside the installed app.

## Test before sharing
Sign in as admin and as a second account (no Admin tab), upload, play, download, then switch to airplane mode and reopen.
