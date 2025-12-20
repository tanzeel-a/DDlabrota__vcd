# Quick Setup Guide - Supabase Cross-Device Sync

Follow these steps to enable cross-device synchronization:

## 1️⃣ Get Supabase Credentials

1. Go to [supabase.com](https://supabase.com) → Sign in
2. Select your project → **Settings** → **API**
3. Copy:
   - **Project URL**
   - **anon/public key**

## 2️⃣ Add to `.env.local`

Replace the placeholder values in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

## 3️⃣ Create Database Tables

1. Supabase dashboard → **SQL Editor** → **New Query**
2. Copy all content from `supabase_schema.sql`
3. Paste and click **Run**

## 4️⃣ Enable Realtime

1. Supabase → **Database** → **Replication**
2. Enable **Realtime** for these tables:
   - ✅ `task_states`
   - ✅ `task_history`
   - ✅ `roster_settings`
   - ✅ `roster_history`

## 5️⃣ Start Dev Server

```bash
cd "lab-task-manager-next"
npm run dev
```

## ✅ Verify It's Working

- Look for **green badge** in bottom-right: "Syncing across devices"
- Open app on 2 devices, make changes on one, see them appear on the other!

---

**Need help?** See `SUPABASE_SETUP.md` for detailed instructions or check the walkthrough artifact.
