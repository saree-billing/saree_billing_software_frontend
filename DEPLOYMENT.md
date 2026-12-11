# Frontend deployment

The frontend is a Vite production build. Keep API credentials and database
credentials out of this repository; the browser only needs the API base URL.

## Build

For a same-origin reverse proxy, leave the default:

```env
VITE_API_BASE_URL=/api/v1
```

Then build:

```bash
git clone https://github.com/saree-billing/saree_billing_software_frontend.git /opt/saree-billing/frontend
cd /opt/saree-billing/frontend
npm ci
npm run build
```

Serve `dist/` from Nginx or Caddy. Proxy `/api/` to the backend at
`http://127.0.0.1:4000`.

For a separate API origin, set `VITE_API_BASE_URL` before building:

```bash
VITE_API_BASE_URL=https://api.example.com/api/v1 npm run build
```

The backend must then allow that exact frontend origin and both sites must use
HTTPS.
