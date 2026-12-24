# bowl-order

Simple web app to take custom pokebowl orders for an event, aggregate the total shopping list, and keep track of everyone's recipe.

Built with Next.js, TypeScript, Tailwind CSS, and Supabase.

## Features

- **Guest form (`/`)**: Pick a base, protein, toppings, sauce, and crunch with category limits, plus optional allergy/note fields. Guest names are automatically normalized to avoid casing duplicates.
- **Admin dashboard (`/admin`)**:
  - **Shopping list**: Sums up ingredient quantities across all orders.
  - **Orders**: Grouped by name and sorted by most recent, with duplicate highlighting and deletion.
  - **Menu**: Add, edit, hide/show, or delete ingredients without breaking existing orders.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env.local` file at the root:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
   ```

3. Set up the `ingredients` and `orders` tables in Supabase (with the required RLS policies and grants for `anon` / `authenticated`).

4. Run the dev server:
   ```bash
   npm run dev
   ```