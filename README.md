# RM Showcase

just a simple page to desplay RM

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Vercel deployment

The Nitro production target is set to Vercel, so pushes to the connected Git branch can be deployed automatically by Vercel.

In **Vercel → Project → Settings → Environment Variables**, add these for **Production** (and Preview if preview deployments are used), then redeploy:

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for browser access.
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for server functions.
- `SUPABASE_SERVICE_ROLE_KEY` for sign-up, OTP and receipt operations (server-only secret).
- `NEXTSMS_AUTH_TOKEN` and `NEXTSMS_SENDER_ID` for OTP and receipt SMS (server-only secrets).

The public values are listed in `.env.example`. Copy the private values from Lovable Cloud/Project Settings; never commit them to Git. After changing variables, use **Deployments → Redeploy** because existing builds do not pick up new environment values.
