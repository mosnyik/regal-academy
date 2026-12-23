# Setting up the database, sign-in and video

The academy shares one Supabase project with the marketing site
(`regal-landing`). The marketing site owns `enrollments` (paid applications,
with each student's login), `inquiries`, `waitlist` and `settings`. The
academy adds everything in `migrations/`.

## 1. Environment

Copy `.env.example` to `.env.local` and fill it in. Use the same Supabase
project, and the same Resend key, as the marketing site.

## 2. Database

Apply the marketing site's `supabase/schema.sql` first. The academy's
migration refers to its `enrollments` table. Then, in the Supabase SQL editor
or with the CLI, run these in order:

```
supabase/migrations/20261208000000_schema.sql
supabase/migrations/20261217000000_welcome_email_controls.sql
supabase/migrations/20261223000000_reactions_broadcast.sql
supabase/migrations/20261223010000_chat_broadcast.sql
supabase/migrations/20261223020000_recordings_after_class.sql
```

They turn on Row Level Security for every academy table, and set up
Realtime. Live chat and reactions use private Broadcast channels, one of each
per class. Leave "Allow public access" on in Realtime Settings: raised hands and
the class going live still need it (Row Level Security guards their data).

## 3. Supabase Auth settings

In Dashboard → Authentication:

- **Sign In / Providers → Email:** turn off "Allow new users to sign up".
  Accounts are made only by the server: students on their first sign-in,
  and staff through invitations.
- **Emails → Magic Link template:** staff get a 6-digit code to finish
  signing in. Put `{{ .Token }}` in the template, for example
  "Your Regal sign-in code is {{ .Token }}".
- **SMTP:** Supabase's built-in email only sends to your project's team
  members, and only a few emails an hour. Before real staff sign in, set
  custom SMTP (Resend offers it) under Authentication → Emails → SMTP
  Settings.

## 4. Mux (live classes, recordings, DRM)

In dashboard.mux.com:

1. **Settings → Access Tokens:** make a token with Mux Video read and write.
   Put it in `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET`.
2. **Settings → Signing Keys:** make a key. Put its ID in
   `MUX_SIGNING_KEY_ID`, and the base64 private key (shown once) in
   `MUX_SIGNING_KEY`. The app signs short-lived playback tokens with it.
3. **Settings → Webhooks:** add `<APP_URL>/api/mux/webhook` and put the
   signing secret in `MUX_WEBHOOK_SECRET`. Mux must be able to reach the URL.
   In development, use a tunnel such as ngrok.
4. **Settings → Digital Rights Management:** request DRM. It's a paid
   add-on, and Apple devices (FairPlay) need your own certificate from
   Apple. Once Mux enables it, put the configuration ID in
   `MUX_DRM_CONFIGURATION_ID`. Classes created after that use DRM.
   Without the ID, video still plays only with signed tokens, but has no DRM.

What DRM blocks, according to Mux: screenshots and screen recordings show a
black picture on iPhone and iPad, usually on modern Android, and only
sometimes in desktop Chrome and Edge. The watermark, the blanking when the
window loses focus, and the capture alerts cover the rest.

How a class runs:

1. The instructor opens the live room (Staff → Live room), clicks "Show
   stream settings", and pastes the server and stream key into OBS
   (Settings → Stream → Custom).
2. They start streaming in OBS. Mux tells the app (webhook), the class
   turns live, and students see the video, a few seconds behind.
3. The chat works like Google Meet's: students see it from when they join, it
   closes when class ends, and it's kept only with the recording. If there's
   no recording, it's deleted. Community posts are separate and are kept.
4. "End class" stops the stream. Mux finishes the recording, and it
   opens to the cohort's students by itself, usually within minutes. This
   depends on the webhook reaching the app.

## 5. Demo data (optional)

```
pnpm db:seed --yes
```

This writes to the project in `.env.local`. **That is the marketing site's
project, and it may be production.** The seed makes a "Demo Cohort <year>",
an owner (`SEED_OWNER_EMAIL`), an instructor at the same address plus
`+instructor`, and a test student login in `enrollments`. Running it again
updates the same rows. To remove it later, delete the demo cohort (its
classes, posts and members go with it), the seed users, and the test
student's `enrollments` row.
