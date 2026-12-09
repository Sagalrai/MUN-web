# QRMUN Conference Management Platform

QRMUN is a reusable Model United Nations conference platform. It keeps public conference information, registrations, delegate records, payments, QR verification, OC work, expenses, and reports separated by conference edition.

## Stack

- React 19 and Vite frontend
- Node.js and Express API
- MongoDB and Mongoose
- JWT authentication for administrators, OCs, and registration access
- Cloudinary for optional conference and staff image uploads

## Local setup

1. Configure `backend/.env` from `backend/.env.example`.
2. Install backend dependencies and migrate the database:

   ```sh
   cd backend
   npm install
   npm run migrate:conference
   npm start
   ```

3. Configure `frontend/.env` from `frontend/.env.example`, then start the frontend in another terminal:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

4. Create or update an administrator using `npm run admin:upsert` in the backend directory. The `npm run seed` command is now a non-destructive admin provisioner too; neither command deletes conference records.

The migration creates the initial **Parivartan MUN 2026** configuration when it is missing. Its initial fee, dates, venue, eligibility, committees, and payment QR retain the existing website settings. The default initial edition is active; set its registration deadline/status or close registrations from the admin dashboard when appropriate.

## Conference management

Sign in as an administrator and open **Conferences** to:

- Create an edition with its own name, year, edition, dates, venue, eligibility, fee, deadline, committees, contact/social links, announcements, theme, logo, cover image, and payment QR.
- Open or close registration independently for an edition.
- Activate one edition for the public website. Activation switches the previous public edition to upcoming.
- Archive old editions without deleting their records.
- Select an edition from the dashboard header to view and manage its data.
- Review historical totals, committee counts, OC members, expenses, and orientation reports.

The public website reads the active conference configuration from the API. Registration is shown only while the conference is upcoming/active, registration is enabled, and its deadline has not passed. The API independently enforces the same rule.

Conference logo, cover, and payment QR uploads require Cloudinary credentials. Society image uploads use Cloudinary when configured. For local development on `localhost` or `127.0.0.1`, compressed society images are stored with their MongoDB records when Cloudinary is not configured; production uploads require Cloudinary. If no conference logo is uploaded, the existing QRMUN logo remains as a visual fallback.

## Society website and events

The public root (`/`) is the Parivartan Society website. Its About, History, Activities, Team, Gallery, and Events pages read published content from the society API. Administrators can edit the society profile and manage this content from **Society content** in the dashboard. Draft or unpublished records remain hidden from public endpoints.

Use **Board Members** and **Organizing Committee** to add and manage as many member profiles as needed. Each profile can include a name, designation, phone, department, social URLs, photo, display order, and publication status. Set **Website Creator** on a Board or OC member to feature that person with the creator badge; the designation is unique and selecting another member replaces it. New profiles are published by default; uncheck **Published** to keep one hidden. The older standalone Website Creator profile remains available as a fallback until a Board or OC member is selected. Public team categories are omitted when they have no published members.

Use the Events editor for general society programs such as workshops and youth summits. Add start/end times, venue, fee, registration window, contact details, and an optional registration URL. The public listing is at `/events`; each event has a detail page at `/events/<slug>`. Registration buttons only appear during the configured registration window.

MUN editions remain Conference records and are not duplicated as general events. The society homepage can feature a conference or a general event, and the public MUN pages are available at `/mun` for the active edition and `/mun/<slug>` for a specific edition. The MUN page continues to use that edition's branding, registration state, committees, dates, venue, announcements, and contact details.

Use **Society content** to upload profile, board, activity, gallery, event, and featured-initiative images. Configure Cloudinary for production image uploads as described in [DEPLOYMENT.md](./DEPLOYMENT.md). Local development can save compressed society images in MongoDB without Cloudinary. For an initiative banner, select a conference or published event as its destination, or provide an HTTPS/HTTP URL.

## Data separation and access

Conference-scoped collections use a `conferenceId` reference: delegates, registrations, payments, volunteers, OCs, expenses, and orientation reports. Payments are linked to both their registration and its conference. Email uniqueness is enforced per conference where appropriate, while globally unique delegate IDs remain stable for legacy QR links.

Admin data requests are scoped to the selected conference on the backend. OC JWTs are tied to the conference of their volunteer record and cannot switch editions by changing a request parameter. Public conference details and delegate verification expose only intended public fields. New delegate QR codes include the conference ID; older `/delegate/:delegateId` links continue to resolve their globally unique IDs.

## Migration existing data

Before deploying the new schema to an existing database:

1. Take a verified MongoDB backup and pause writes / stop the old API.
2. Deploy the updated backend code and install dependencies.
3. Run `npm run migrate:conference` from `backend/`.
4. Review the migration output. It associates existing unscoped records with Parivartan MUN 2026, derives payment conference references from registrations, retains all records, and replaces legacy global email indexes with per-conference indexes.
5. If it reports records that need manual review, resolve those references using the printed collection and record IDs. The command exits with status `2` after reporting review items; it does not delete them.
6. Run the migration again after resolving issues. It is idempotent and safe to rerun.
7. Start the new API and verify the 2026 dashboard, delegate IDs/QRs, registrations, and payment records before reopening traffic.

The migration never runs destructive seed operations. Do not manually clear collections or run database resets to create an edition.

## Validation

```sh
cd backend
npm test

cd ../frontend
npm run lint
npm run build
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment and environment configuration.
