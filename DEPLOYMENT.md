# QRMUN Deployment

Deploy the frontend and backend as separate services.

## Backend

Use Node.js 20 or newer.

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
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=use-a-strong-admin-password
ADMIN_NAME=QRMUN Administrator
ADMIN_BOOTSTRAP_ON_START=false
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

Set `FRONTEND_URL` to the exact deployed frontend origin. Multiple origins can be comma-separated.

Admin credentials are backend-only settings. Configure them on the backend host (for example, Render), never in Vercel's `VITE_*` variables. To create or update only the admin account without touching delegate, volunteer, or other records, run `npm run admin:upsert` in the backend service shell after setting `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

Alternatively, set `ADMIN_BOOTSTRAP_ON_START=true` on the backend service and deploy/restart it. The server will update the admin account from those environment variables before accepting requests. **This reapplies the configured password on every backend restart.** After the first successful startup, set the flag back to `false` and redeploy/restart unless repeated synchronization is specifically desired. If the flag is enabled but the admin credentials are missing or invalid, startup fails instead of silently skipping the update.

Do not run `npm run seed` to change admin credentials: it is destructive for delegate and volunteer records.

Health check:

```text
GET /api/health
```

The backend binds to `0.0.0.0` and respects the platform-provided `PORT`.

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

Deploy the generated `frontend/dist` directory to a static host. `vercel.json` and `public/_redirects` are included so BrowserRouter deep links resolve to `index.html`.

## Security

- Never commit `.env` files.
- Use a unique production `JWT_SECRET`.
- Use a strong production admin password and rotate the development password.
- Restrict the MongoDB Atlas network access list to trusted deployment services where possible.
- Do not run `npm run seed` against production data unless clearing people records is intentional.
