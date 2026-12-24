# Deploy: frontend on Vercel, backend on a small server

Vercel cannot run the backend. The backend starts Docker containers to run user code and needs PostgreSQL, and Vercel offers neither. So the frontend goes on Vercel and the backend goes on a small Linux server (VPS) with Docker.

You need a custom domain. The cookie is `SameSite=Strict`, so the site and the API must share one registrable domain:

- Frontend: `https://www.yourdomain.com` (Vercel)
- API: `https://api.yourdomain.com` (your server)

The default `*.vercel.app` address will not work for login, because it is a different site from your API.

## 1. Backend on a server

1. Create a Linux VPS (Ubuntu) and install Docker with the Compose plugin.
2. In your DNS, add an A record: `api` pointing to the server's IP.
3. Get the project on the server and run:

```
cp sample.api.env .env
chmod 600 .env
nano .env
docker compose -f docker-compose.api.yml up -d --build
```

Set `API_DOMAIN=api.yourdomain.com` and `APP_ORIGIN=https://www.yourdomain.com` (no trailing slash), plus a database password, a `JWT_SECRET` from `openssl rand -hex 32`, and the admin account.

4. Open `https://api.yourdomain.com/api/health`. It should return `{"status":"ok"}`.

Firewall: allow only ports 22, 80 and 443.

## 2. Frontend on Vercel

1. Edit `frontend/vercel.json` and replace `https://api.example.com` in `connect-src` and `img-src` with your API address.
2. In Vercel, import the repository and set **Root Directory** to `frontend`. This is what stops Vercel from trying to build the Go code.
3. Framework preset: Vite. Build command `npm run build`, output `dist`.
4. Environment variables:
   - `VITE_API_URL=https://api.yourdomain.com`
   - `VITE_SITE_URL=https://www.yourdomain.com`
5. Add `www.yourdomain.com` under Domains and follow Vercel's DNS instructions.

For Google sign-in the redirect address is on the API: `https://api.yourdomain.com/api/auth/google/callback`.

## 3. Check

- Register an account, log out, log in.
- In browser developer tools, Application, Cookies: `cs_session` on `api.yourdomain.com` must be HttpOnly and Secure.
- Log in with the admin account and add a question, then verify it.
- Run `scripts/security-audit.sh` on your computer.
