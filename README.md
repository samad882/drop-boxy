# DropBoxy

Simple room-based file sharing built with React, Vite, Tailwind CSS, and Supabase.

Create a short URL like `/123` or `/team-assets`, drag and drop files or entire folders, and share the link. Anyone with the link can upload and download files — only the room author can set/change/remove the room password or delete files and rooms.

## Features

- Room URLs (`/:roomId`) with no account required
- Drag & drop file uploads and full folder uploads (`webkitdirectory`)
- Virtual folder navigation, instant filename filter, List and Grid views
- Image and text/code file preview modal
- Optional room password protection (bcrypt hashed server-side in Supabase)
- Author-only delete for files and rooms (verified via server-side `owner_token` RPC)
- Real-time sync across open tabs via Supabase Realtime
- Light and dark mode

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure Supabase**
   - Create a project on [Supabase](https://supabase.com).
   - Open **SQL Editor → New Query**, paste [supabase/schema.sql](./supabase/schema.sql), and click **Run**.

3. **Add environment variables**
   - Copy `.env.example` to `.env`:
     ```env
     VITE_SUPABASE_URL=https://your-project-ref.supabase.co
     VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
     ```

4. **Run locally**
   ```bash
   npm run dev
   ```

## Deploy on Vercel

1. Import this GitHub repository into Vercel.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Project Settings → Environment Variables**.
3. Deploy (`vercel.json` is already included for SPA routing).
