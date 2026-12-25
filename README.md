# PixelForge Automation — starter dashboard

A mobile-friendly React + Vite dashboard for managing PixelForge Web prospects. It includes lead management, search/filter, CSV export, message drafts, consent-record entry, and Supabase-backed sign-in/storage.

## Important scope

This is a working dashboard starter, not a deployed service and not an automatic lead scraper or WhatsApp sender. The daily target of 50 is a workflow target, not a guarantee of 50 verified prospects. The app deliberately does not send WhatsApp messages. Add a server-side workflow only after the official WhatsApp Business Platform account, approved templates, opt-in capture, and opt-out handling are configured.

## 1. Create Supabase project

1. Create a project at https://supabase.com (choose the free plan).
2. In Project Settings → API, copy the Project URL and the publishable/anon client key.
3. In Authentication → URL Configuration, add your eventual dashboard URL to Site URL / Redirect URLs. For local testing add `http://localhost:5173`.
4. Open SQL Editor and run the entire `supabase-schema.sql` file.
5. In Authentication → Providers, enable Email. Magic-link sign-in is used by this app.

## 2. Run locally

You need Node.js 20+ on a computer for the initial setup.

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Then run:

```bash
npm run dev
```

Open the local address printed by Vite. Without Supabase environment values, the app opens in local demo mode; demo entries are examples only and remain in that browser.

## 3. Deploy to a free subdomain

Recommended: Cloudflare Pages.

1. Create a GitHub repository and upload the project files (do not upload `.env.local`).
2. In Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Select the repository. Framework preset: Vite. Build command: `npm run build`. Build output directory: `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under project Settings → Environment variables for Production and Preview.
5. Deploy. Cloudflare provides a `*.pages.dev` subdomain.
6. Add that exact URL to Supabase Authentication → URL Configuration → Redirect URLs and Site URL.

## 4. Use on Android

Open the deployed `pages.dev` address in Chrome. Use Chrome menu → Add to Home screen (or Install app if offered). It will open like an app. The dashboard is responsive for phone screens.

## 5. Data and privacy

- Never expose a Supabase `service_role` key in browser code.
- Never put an OpenAI API secret or WhatsApp access token in a `VITE_` variable.
- Keep AI and WhatsApp secrets in server-side environment secrets (for example, a Supabase Edge Function or Make connection).
- A public business phone number is not proof of permission to send marketing messages.
- Store the exact opt-in wording, time, method, and evidence. Respect opt-outs and maintain a suppression list.
- This starter stores lead data in Supabase only after sign-in. Local demo mode uses browser memory and is not a durable database.

## 6. Next integrations

1. Lead research: use permitted data sources and manual/source-reviewed imports; deduplicate by normalized phone + business name/domain; enforce a daily cap of 50.
2. AI enrichment: call the OpenAI API from a protected server-side function, never directly from this browser app. Store source URLs and uncertainty notes with each result.
3. WhatsApp: connect the official WhatsApp Business Platform through Make or a server-side integration. Gate every send on current consent, approved template, no suppression-list match, and the relevant policy requirements. Add inbound webhook processing for replies and opt-outs.

## Build

```bash
npm run build
```
