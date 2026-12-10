# QRMUN Deployment

Deploy the backend and frontend as separate services. Use Node.js 20 or newer and a MongoDB database.

## Existing database migration

For an existing QRMUN installation, back up MongoDB and pause API writes before deploying the new backend. From the backend service shell, run:

```text
npm install
npm run migrate:conference
```

The repeatable migration creates the initial Parivartan MUN 2026 conference if it does not exist and adds missing conference references to existing delegates, registrations, payments, volunteers, OCs, expenses, and orientation reports. Payment references are taken from their registrations. It does not reset or delete records. Global unique email indexes are replaced with conference-scoped unique indexes; delegate IDs and payment transaction IDs remain unchanged.

The migration prints records with dangling/mismatched conference references for manual review and exits with status `2` after reporting them. Preserve that output (for example, redirect it to a deployment log), resolve the listed records, and rerun the migration. It is idempotent. Validate the existing 2026 dashboard, IDs, payments, and QR checks before reopening writes.

Do not run a collection reset or destructive seed operation against production. `npm run seed` and `npm run admin:upsert` only create/update the configured admin account and do not clear conference data.

## Backend

Build/start commands:

```text
Build: npm install
Start: npm start
```

Required backend environment variables:

```env
PORT=5000
MONGODB_URI=mongodb+srv://...
FRONTEND_URL=https://your-frontend-domain.example
JWT_SECRET=use-a-long-random-secret
RESEND_API_KEY=re_...
EMAIL_FROM=QRMUN <registrations@your-verified-domain.example>
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=use-a-strong-admin-password
ADMIN_NAME=QRMUN Administrator
ADMIN_BOOTSTRAP_ON_START=false
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
ESEWA_PRODUCT_CODE=your-product-code
ESEWA_SECRET_KEY=your-esewa-secret
ESEWA_PAYMENT_URL=https://rc.esewa.com.np/api/epay/main/v2/form
ESEWA_VERIFY_URL=https://rc.esewa.com.np/api/epay/transaction/status/
```

`REGISTRATION_FEE` is no longer used: fees are configured per conference and snapshotted on each registration. Existing records receive the initial 2026 fee during migration.

Set `FRONTEND_URL` to the exact deployed frontend origin. Multiple origins can be comma-separated. Admin credentials are backend-only settings; never put them in Vercel `VITE_*` variables.

Pending registration recovery emails use the Resend API. Verify the sender domain with Resend and configure `RESEND_API_KEY` and `EMAIL_FROM` in the backend environment. Recovery uses a six-digit code that expires after 10 minutes, can be attempted at most five times, and can be requested once per minute for a registration. Without these settings, recovery requests return a service-unavailable error; new registrations continue to work.

To create or update only the admin account, run `npm run admin:upsert` in the backend shell. Alternatively, set `ADMIN_BOOTSTRAP_ON_START=true`; the server will synchronize the configured account before accepting requests. **This reapplies the configured password on every backend restart.** After one successful startup, set the flag back to `false` unless repeated synchronization is specifically wanted. Missing credentials cause startup failure when this flag is enabled.

Run the first migration before accepting API traffic. Configure Cloudinary for production conference and society image uploads. When running locally on `localhost` or `127.0.0.1`, society uploads can fall back to compressed image data stored in MongoDB; this fallback is disabled in production and for non-local hosts. Without Cloudinary, conference logo/cover/QR uploads return a configuration error.

Health check:

```text
GET /api/health
```

The backend binds to `0.0.0.0` and respects the platform-provided `PORT`.

## Managing editions after deployment

1. Sign in as an administrator and choose **Conferences**.
2. Select **Create Conference** and fill in the required name, short name, year, edition number, and registration fee. New conferences start as Upcoming so they appear on the public landing page; choose Draft to keep one hidden while you prepare it. Add dates, location, eligibility, committees, contact details, announcements, and pictures when ready; these are optional.
3. Upload the logo, cover image, and the payment QR for that edition. Cloudinary credentials are needed for uploads.
4. Open registration when ready. The backend enforces the edition's status, open/closed flag, and deadline.
5. Select **Make public** to activate the edition and update the public website. The previous active edition becomes upcoming.
6. Use the dashboard header to switch the admin view between editions. Archive completed editions instead of deleting them; historical records and reports remain stored and accessible to administrators. A conference can only be deleted if it has no registrations, payments, team members, or reports.

OC access is bound to the conference on the OC account and is checked by the API on every conference-scoped request. OCs cannot switch to another edition using a modified frontend selection.

## Managing the society website and general events

The society website is served from `/`; public sections include `/about`, `/history`, `/activities`, `/team`, `/gallery`, and `/events`. Sign in as an administrator and open **Society content** to edit the organization profile, contact and social links, board members, history milestones, activities, gallery, featured initiatives, and general events. Only published records are shown publicly.

Use the **Board Members** and **Organizing Committee** tabs to add, edit, reorder, publish, and remove any number of profiles. Each profile requires a photo upload and phone number, and can include a department and LinkedIn, Facebook, or Instagram URL. Set the **Website Creator** checkbox on a Board or OC profile to highlight that person; the unique designation automatically moves when selected on another member. A previous standalone creator profile remains as a public fallback until a member is designated. Production image uploads use Cloudinary. Local society image uploads can fall back to compressed image data stored in MongoDB when the backend host is `localhost` or `127.0.0.1`.

Create non-MUN programs in the Events section, including date/time, venue, registration dates, fee, and optional registration URL. The public event listing combines these with conference editions. A general event has a detail URL at `/events/<slug>`; MUN editions retain `/mun` and `/mun/<conference-slug>` and their existing conference-scoped registration and payment flows.

Society photos, event covers, gallery images, and featured initiative images use the configured Cloudinary account in production. The development-only local fallback stores compressed image data in MongoDB and is not suitable for production-scale media. Society event links accept relative paths or HTTP(S) URLs; featured initiative external destinations must use HTTP(S). For a featured MUN initiative, choose an existing non-draft conference; for an event initiative, choose a published event.

## Frontend

Set the API URL before building:

```env
VITE_API_URL=https://your-backend-domain.example/api
```

Build/start commands:

```text
Build: npm install && npm run build
Preview: npm run preview
```

Deploy the generated `frontend/dist` directory to a static host. `vercel.json` and `public/_redirects` are included so BrowserRouter deep links resolve to `index.html`. The society homepage reads published content from `GET /api/society`; MUN pages read the active or slug-selected conference from the conference API.

## Security

- Never commit `.env` files.
- Use a unique production `JWT_SECRET`.
- Use a strong production admin password and rotate the development password.
- Restrict the MongoDB Atlas network access list to trusted deployment services where possible.
- Only intended public conference information and delegate verification fields are exposed without authentication.
- Do not manually clear collections to create a new conference edition.
