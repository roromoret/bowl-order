# Bowl Order

Custom pokebowl ordering web application with automatic shopping list aggregation and per-guest recipe cards.

## Tech Stack

- **Framework**: Next.js (App Router, TypeScript)
- **Styling**: Tailwind CSS v4 (`@theme inline`)
- **Database**: Supabase (PostgreSQL)
- **Hosting**: Vercel

## Features

### Guest Flow (`/`)
- Private access via invitation key in the URL (`/?key=...`), persisted in a cookie.
- First name input (automatically normalized and saved in a cookie).
- Dynamic step-by-step flow based on available categories:
  - **Base**, **Protein**, **Fruits & vegetables**, **Sauce**, **Finishing touches**.
- Editable order summary by category and an optional notes / allergies field.
- Ability to update an order by submitting a new one with the exact same first name (case-insensitive).

### Admin Dashboard (`/admin`)
- Protected by `EVENT_KEY` (when signed out) and `ADMIN_PASSWORD` (cookie secured with a SHA-256 hash).
- **Shopping List tab**: aggregated totals per ingredient, margin selector (`+0%`, `+10%`, `+20%`), and a "Copy list" button.
- **Orders tab**: guest recipe cards sorted alphabetically, automatic duplicate detection (accent- and case-insensitive), and a **Mark as done / Done ✓** toggle.
- **Menu tab**:
  - Touch-friendly **min / max** category limits saved to the database.
  - Add, inline edit, hide/activate, and safely delete ingredients (blocked if used in an existing order).
- One-click toggle to open or close orders globally.

## Visual Identity

- Palette: caramel background (`#a8682a`), cream cards (`#fffaf4`), peach badges (`#fcebd9`), cocoa text (`#6e4218`).
- Google Fonts: **Fraunces** (titles/badges), **Dancing Script** (script), **Lora** (body text).
- Custom favicon (`app/icon.png`), discreet Flaticon credits badge (`components/CreditsBadge.tsx`), and dynamically generated Open Graph preview (`app/opengraph-image.tsx`).

## Environment Variables

Set these in `.env.local` (for local development) and in your **Vercel** project settings:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EVENT_KEY=your_invitation_key
ADMIN_PASSWORD=your_admin_password
```

## Database Schema (Supabase)

- `ingredients`: `id`, `name`, `category` (`base`, `protein`, `topping`, `sauce`, `crunch`), `portion_size`, `unit`, `is_active`
- `orders`: `id`, `guest_name`, `items` (array of UUIDs), `notes`, `created_at`
- `settings`: `id` (`1`), `orders_open` (boolean), `category_limits` (JSONB)

## Local Development

```bash
npm install
npm run dev
```

Then open `http://localhost:3000/?key=your_invitation_key`.