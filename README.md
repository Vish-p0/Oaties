# Oaties

The Oaties cookie shop: customers order packs for a weekend delivery day, and Ama manages everything at `/admin`.

## First-time setup

1. **Database.** In Supabase, open SQL Editor, paste all of `supabase/migrations/0001_oaties.sql` and press Run. Then do the same with `0002_delivery_by_km.sql`, `0003_delete_dates.sql` and `0004_visitors.sql`. Run each file once, in order.
2. **Key.** Copy `.env.example` to `.env.local`. In Supabase, open Project Settings > API Keys, copy the *publishable* key and put it after `NEXT_PUBLIC_SUPABASE_KEY=`. The secret key is never needed.
3. **Admin login.** In Supabase, open Authentication > Users > Add user, enter an email and password, and tick Auto Confirm. Then run this in the SQL Editor with the same email:

   ```sql
   insert into public.admins select id from auth.users where email = 'baker@example.com';
   ```

   Also turn off "Allow new users to sign up" under Authentication > Sign In / Providers.
4. **Run it** (needs Node 20.9 or newer):

   ```bash
   npm install
   npm run dev
   ```

   The shop is at http://localhost:3000 and the admin at http://localhost:3000/admin.

Without step 2 the site still opens with sample data, and ordering is off.

## Good to know

- **Prices, dates and pack limits** are checked in the database, so a customer can't change them from the browser.
- **Delivery days:** weekends open by themselves for the next 3 weeks. Orders close Thursday 8pm. Both can be changed in admin.
- **Delivery** is charged per km (Settings in admin). Customers share a Google Maps location, Ama enters the distance on the order, and the charge is paid in cash. Bank transfers cover the cookies only.
- **Bank details** start as placeholders. Until a real account number is saved under Settings, customers are told not to transfer yet.
- **Order emails** need `RESEND_API_KEY`, `ORDER_ALERT_EMAIL` and `EMAIL_FROM`. Without them, orders still arrive in admin.
- **New cookies** added in admin use their own photo. "Take one apart" needs 3D pictures, so it only covers the first four (`lib/art.ts`).

## Where things are

- `app/(shop)` shop pages, `app/admin` admin
- `components` the page parts, `components/admin` the admin parts
- `lib` data, orders and emails
- `supabase/migrations` the database
- `website-design` the approved design prototype, `Images` the original artwork
