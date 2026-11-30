# Portfolio: Trevor Adam Bulayima

Personal website: AI & Network Engineer, Data Analyst, Full-Stack Developer (Kinshasa, DR Congo).

Live site: https://trevoradambulayima-prog.github.io

## Files

- `index.html` – the website (French / English, dark mode, projects, contact form)
- `photo.jpg` – profile photo (square works best)
- `supabase/setup.sql` – the database (already applied to the Supabase project `portfolio`)
- `supabase/functions/notify-message/index.ts` – sends you an email and a WhatsApp message for each new contact message (already deployed)
- `supabase/functions/upload-photo/index.ts` – lets you change your profile photo from the site, with a password (already deployed)

## Database (Supabase project `portfolio`)

- Messages are saved in the table `messages`. Read them in Supabase → **Table Editor → messages**.
- Visitors can only send messages; nobody can read them from the website.
- Free plan: the project is paused after a week without activity. Data is kept; open the project in the Supabase dashboard to restore it.

## Turn on instant alerts (one time)

In Supabase → project `portfolio` → **Edge Functions → Secrets**, add:

| Name | Value |
|---|---|
| `NOTIFY_EMAIL` | the email you used to sign up to Resend |
| `RESEND_API_KEY` | your Resend API key (resend.com → API Keys) |
| `CALLMEBOT_PHONE` | your WhatsApp number with country code, e.g. `+243...` |
| `CALLMEBOT_APIKEY` | the key CallMeBot sends you on WhatsApp |

Get the CallMeBot key: add **+34 644 97 54 14** to your contacts, send it on WhatsApp the message
`I allow callmebot to send me messages`, and wait for the reply with your API key.
(Check callmebot.com for the current number before adding it.)

No redeploy is needed: alerts start with the next message.

## Change your profile photo

1. One time: in Supabase → **Edge Functions → Secrets**, add `ADMIN_PASSWORD` with a strong password only you know.
2. On your site, scroll to the bottom and click **Admin** (next to the copyright).
3. Choose a photo, type your admin password, and click **Upload**. Everyone sees the new photo within about a minute.

The photo is stored in Supabase Storage (bucket `site`, file `profile.jpg`).

Shortcut: open https://trevoradambulayima-prog.github.io/#admin to go straight to the "Change photo" window.
