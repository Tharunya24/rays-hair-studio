# Ray's Hair Studio — website project

A JavaScript-only Next.js App Router project branded for Ray's Hair Studio, Nanganallur, Chennai. The supplied 15-page PDF was used for the original logo and studio images. Customer/staff photos are not shown publicly pending permission.

## Technology
- Next.js 15, React 19, JavaScript, Tailwind CSS
- MongoDB Atlas + Prisma MongoDB provider (ObjectId identifiers, Decimal128 money fields)
- Zod validation, bcrypt password verification, signed HTTP-only owner session cookie
- Razorpay server-side order creation and signature verification (TEST credentials only)

## Requirements
- Node.js 20 or newer
- MongoDB Atlas cluster (recommended) or a MongoDB replica-set deployment
- VS Code

## Windows setup
1. Extract `rays-hair-studio.zip` to `C:\Projects\rays-hair-studio`.
2. Open VS Code → File → Open Folder → select the extracted `rays-hair-studio` folder.
3. In VS Code Terminal run `npm install`.
4. Create a free MongoDB Atlas cluster at https://www.mongodb.com/atlas. In Atlas, create a database user, add your current IP to Network Access, then choose Connect → Drivers → Node.js and copy the connection string.
5. Copy `.env.example` to `.env` in PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```
6. Paste your Atlas connection string into `DATABASE_URL`. Replace `<password>` with your database user's password, URL-encode special characters, and use database name `rays_hair_studio`.
7. Set `AUTH_SECRET` to a random value of at least 32 characters. Set `OWNER_EMAIL` to the owner's email. Generate a password hash:
   ```powershell
   node -e "require('bcryptjs').hash('Choose-A-Strong-Password',12).then(console.log)"
   ```
   Paste the output into `OWNER_PASSWORD_HASH`. Never put the plain password in `.env`.
8. Generate Prisma client and synchronize MongoDB collections/indexes:
   ```powershell
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
9. Start the website:
   ```powershell
   npm run dev
   ```
10. Open http://localhost:3000. Owner login is at http://localhost:3000/admin.

## Important MongoDB notes
- This project uses MongoDB, not MySQL. Do not install MySQL Workbench or run SQL commands for this project.
- `prisma db push` is the schema synchronization command for this MongoDB project; do not run `prisma migrate dev` or `migrate deploy`.
- Prisma transactions on MongoDB require a replica set. MongoDB Atlas clusters provide replica-set support. A standalone local MongoDB server may not support transaction-dependent operations.
- Back up the Atlas database before schema changes.

## Razorpay TEST MODE
Create test API keys in the Razorpay dashboard and set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID` in `.env`. Do not use live keys until payment flows have been tested end-to-end. The server calculates order totals from database product prices; it does not trust a browser-supplied total. Never expose the secret key.

## Actual brand assets
`public/images/rays-page-01.webp` is the supplied first-page logo artwork. `rays-page-02.webp` through `rays-page-06.webp` and `rays-page-09.webp` are the public interior/exterior photographs. Images from pages 7, 8, and 10–15 are stored outside `public/` in `private-assets/customer-and-staff-photos-pending-permission/` and are not served by the website until the owner confirms permission. Replace or supplement only with approved originals. Use Cloudinary or another secured upload provider before allowing arbitrary public image uploads.

## Current implementation status — read before launch
Implemented in this project: responsive public pages; contact links; guest appointment request persistence with unique 15-minute MongoDB slot-lock records for concurrent overlap protection (one-hour default booking duration); guest product order flow for owner-published active products; owner login/session; authenticated dashboard listing; booking status changes; order status changes; staff creation and manual appointment assignment with unique 15-minute staff-slot locks; service/product/staff/gallery/testimonial creation endpoints; testimonial approval; Razorpay order creation and signature verification for guest orders; MongoDB Prisma schema; seed categories; metadata, sitemap and robots routes.

Not yet complete or production-verified: full dashboard edit/delete forms for every record; secure Cloudinary upload UI; owner-created walk-in/WhatsApp order UI (authenticated API endpoint exists); customer history detail screens; appointment calendar/availability rules, opening hours and holiday management; appointment payment flow; automated email/SMS/WhatsApp notifications; persistent distributed rate limiting (login throttling is currently process-local); comprehensive automated tests; production deployment verification. Razorpay must be tested with valid credentials and a test order. Do not accept live payments or advertise the system as production-ready until these items are completed and independently tested.

## Business details intentionally left unfilled
Exact street address/map coordinates, opening hours, actual services/prices/durations, product catalogue/prices/stock, owner biography, approved testimonials, and public permission for customer/staff photos were not supplied. Add only owner-confirmed information.

## GitHub
Before pushing, confirm `.env` is not tracked (`.gitignore` excludes it). Then:
```powershell
git init
git add .
git commit -m "Build Ray's Hair Studio website"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/rays-hair-studio.git
git push -u origin main
```
Do not commit `.env`, passwords, API secrets, or customer data.

## Production build
```powershell
npm run build
npm start
```
Configure all production environment variables and HTTPS on your deployment platform. The build should be run locally after `npm install`; successful compilation alone does not establish production readiness.
