# Sum2Do — Meetup Sweat Connect

A location-based social sports meetup platform. Find people nearby who want to do the same workout, join their meetup, chat in real time, and build a local fitness community.

**Live:** https://meetup-sweat-connect-virid.vercel.app

---

## What It Does

- Browse active sports meetups near you, sorted by distance
- Create meetups for any activity (running, climbing, yoga, basketball, etc.)
- Join, chat, and rate participants after the meetup ends
- Drop permanent pins on the map for recurring spots (skate parks, courts, trails)
- Add friends, block users, report bad actors
- Get verified as an athlete to stand out on the platform
- Full admin + moderator panel to manage the entire platform

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite 8 |
| Styling | Tailwind CSS + shadcn/ui + Radix UI |
| Routing | React Router v6 |
| Backend | Supabase (PostgreSQL + RLS + Realtime) |
| Auth | Supabase Auth (email/password + OAuth) |
| Storage | Supabase Storage (profile images) |
| Maps | Leaflet + React Leaflet + leaflet.heat |
| Charts | Recharts |
| Animations | Framer Motion |
| State | TanStack React Query v5 |
| Toasts | Sonner |
| Build | Rolldown (Vite 8 bundler) |
| Deploy | Vercel |

---

## Project Structure

```
src/
├── pages/
│   ├── Home.tsx              # Meetup feed with distance sorting + filters
│   ├── Auth.tsx              # Login / signup / forgot password
│   ├── ProfileSetup.tsx      # First-time profile creation with image upload
│   ├── EditProfile.tsx       # Edit bio, photo, sports
│   ├── Profile.tsx           # View profile, rate user, block, send friend request
│   ├── MapPage.tsx           # Leaflet map with meetup pins + user-submitted spots
│   ├── CreateMeetup.tsx      # Create a new meetup
│   ├── MeetupDetails.tsx     # Meetup info, join/leave, edit/cancel (creator)
│   ├── Chat.tsx              # Real-time meetup group chat
│   ├── ChatsList.tsx         # All active chats with unread badges
│   ├── Friends.tsx           # Friend requests + friends list
│   ├── ReportUser.tsx        # Report a user with reason + details
│   └── admin/
│       ├── Layout.tsx        # Sidebar nav, role guard (admin/moderator only)
│       ├── Dashboard.tsx     # Stats cards + 4 charts + audit log feed
│       ├── Users.tsx         # User table: ban, verify, flags, role
│       ├── Meetups.tsx       # Meetup table: cancel, delete
│       ├── Reports.tsx       # Report queue: resolve, dismiss, ban
│       ├── Pins.tsx          # Map pin approvals: approve, reject, delete
│       ├── Messages.tsx      # Message search + delete + ban sender
│       ├── Activities.tsx    # Activity CRUD (name + emoji)
│       ├── Roles.tsx         # Assign admin/moderator roles
│       └── Analytics.tsx     # Charts: users, meetups, reports, activity pie
├── components/
│   ├── ProtectedRoute.tsx    # Auth guard + deep link restore
│   ├── BottomNav.tsx         # Mobile nav with unread chat + friend request badges
│   └── MeetupCard.tsx        # Meetup preview card with distance badge
├── hooks/
│   ├── useAuth.tsx           # Auth context: user, profile, signOut
│   └── useAdmin.tsx          # Role check: isAdmin, isModerator
├── lib/
│   └── adminAudit.ts         # logAdminAction() — write to admin_audit_log
└── integrations/
    └── supabase/
        └── client.ts         # Supabase client init
```

---

## Database Schema (Key Tables)

| Table | Purpose |
|-------|---------|
| `profiles` | User profiles — username, bio, photo, verified_status, is_banned, red_flags |
| `meetups` | Meetups — title, activity, location, start/end time, max participants |
| `meetup_participants` | Who joined which meetup + status (joined/left) |
| `activities` | Activity types (Running, Climbing, etc.) with emoji |
| `messages` | Real-time chat messages scoped to a meetup |
| `map_pins` | User-submitted map spots — require admin approval |
| `friendships` | Friend requests, accepted friends, blocked users |
| `reports` | User reports with reason, status, target |
| `ratings` | Post-meetup participant ratings (1–5 stars) |
| `user_roles` | Admin/moderator role assignments |
| `admin_audit_log` | Every admin action logged with who, what, when |
| `user_sports` | Many-to-many: users ↔ activities they play |
| `activity_heat` | Aggregated heatmap data per activity |

Row Level Security is enabled on all tables. Access is controlled via `has_role()` SECURITY DEFINER functions. The `app_role` enum has three values: `admin`, `moderator`, `user`.

---

## Features

### User-Facing
- **Distance sorting** — meetups ranked by proximity using haversine formula, with km badges
- **Sports filter tabs** — user's own sports highlighted at top of feed
- **Past meetups toggle** — opt into seeing expired meetups
- **Skeleton loading** — cards animate in while data loads
- **Profile editing** — change username, bio, photo, sports with client-side image compression (800px max, JPEG 82%)
- **Edit + cancel meetups** — creator can update details or cancel with confirmation dialog
- **Post-meetup ratings** — prompted automatically after past meetups you attended
- **Block users** — blocked users' content is hidden, blockee can't see your profile
- **Map with meetup pins** — upcoming meetups appear as purple markers alongside permanent spots
- **Pending pin badge** — creators see their unapproved pins in grey with "Pending Approval"
- **Friend request badges** — bottom nav shows live pending count
- **Unread chat badges** — tracked via localStorage, updated when chat is opened
- **Browser notifications** — opt-in push notifications for new chat messages when tab is hidden
- **Deep linking** — protected routes save intended destination, restore after login
- **Forgot password** — email reset flow via Supabase auth

### Admin Panel (`/admin`)
- **Dashboard** — 6 stat cards + user growth (30d), meetup trend (30d), top activities bar chart, recent audit feed
- **Users** — searchable/paginated table, filter All/Banned/Pending/Flagged, ban/unban, verify/reject, adjust red flags
- **Meetups** — full table with Active/Past/Cancelled filters, cancel or hard delete
- **Reports** — open report queue with resolve (adds red flag) / dismiss / ban-from-report actions
- **Pins** — approve or reject pending map pin submissions
- **Messages** — search all messages, delete or ban sender inline
- **Activities** — inline CRUD for the global activities list with emoji support
- **Roles** — assign or remove admin/moderator from any user (cannot change own role)
- **Analytics** — 30d/90d toggle, daily + monthly user charts, meetup trend, report trend, activity distribution pie

All admin actions are written to `admin_audit_log`. Moderators get access to Users/Meetups/Reports/Pins/Messages. Admins get all of that plus Activities/Roles/Analytics.

---

## Local Development

### Prerequisites
- Node.js 18+
- A Supabase project
- A Vercel account (for deploy)

### Setup

```bash
git clone <repo>
cd meetup-sweat-connect
npm install
```

Create `.env.local`:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
```

Run migrations in Supabase dashboard (SQL editor) from `supabase/migrations/` in order.

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Deploy

```bash
vercel --prod
```

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key |

---

## Code Splitting

The Vite build splits vendor code into dedicated chunks to keep initial load fast:

| Chunk | Contents |
|-------|---------|
| `vendor-react` | React + React DOM |
| `vendor-supabase` | Supabase JS client |
| `vendor-map` | Leaflet + React Leaflet |
| `vendor-motion` | Framer Motion |
| `vendor-query` | TanStack React Query |

---

## Image Compression

Profile photos are compressed client-side before upload using the Canvas API:
- Max dimension: 800px (width or height)
- Format: JPEG at 82% quality
- Applied in both ProfileSetup and EditProfile

---

## Contributing

1. Branch off `main`
2. Make changes
3. Run `npm run build` to verify no TypeScript/build errors
4. Open a PR

---

## License

Private — all rights reserved.
