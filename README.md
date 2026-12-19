This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## GitHub OAuth Login & Private Gist Cloud Auto-Sync (Optional, Zero Database)

By default, **My Workspace** (Favorites, Custom Skills, Skill Stacks, install statuses, and notes) works completely offline using browser `localStorage` (`Local only / 未配置云端同步`).

To enable **GitHub OAuth Login** and automatic **Private Gist** sync (`skills-dashboard-workspace.json`):

1. **Create a GitHub OAuth App**
   - Go to [GitHub Developer Settings → OAuth Apps](https://github.com/settings/developers) and click **New OAuth App**.
   - **Homepage URL**: `http://localhost:3000` (or your production domain, e.g. `https://your-app.vercel.app`)
   - **Authorization callback URL**: `http://localhost:3000/api/auth/github/callback` (or `https://your-app.vercel.app/api/auth/github/callback`)
   - Copy the generated **Client ID** and create a **Client Secret**.

2. **Configure Environment Variables**
   Copy `.env.example` to `.env.local` and fill in the required values:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GITHUB_CLIENT_ID=your_github_oauth_client_id
   GITHUB_CLIENT_SECRET=your_github_oauth_client_secret
   AUTH_SECRET=replace_with_32_byte_random_hex   # e.g. `openssl rand -hex 32`
   # Optional: explicit canonical origin (auto-detected if omitted)
   APP_URL=http://localhost:3000
   ```

3. **How It Works**
   - OAuth requests `read:user gist` scope and stores the GitHub access token inside an AES-256-GCM encrypted `HttpOnly` cookie signed with `AUTH_SECRET` (never exposed to browser JS, no database required).
   - Workspace data is automatically synced to a **private** GitHub Gist (`Skills Dashboard Workspace Sync` → `skills-dashboard-workspace.json`), safely merging local and cloud changes on login and debouncing local updates.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
