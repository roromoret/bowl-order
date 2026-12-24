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