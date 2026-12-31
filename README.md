# HomeVista AI

Production-oriented full-stack home design platform using React + Vite + Tailwind, Node/Express, Supabase Auth/Postgres/Storage-ready schema, React Three Fiber, Recharts, and Gemini.

## Architecture

- `client/`: React SPA. Supabase Auth runs on the client. API calls include the Supabase JWT.
- `server/`: Express API. It validates the JWT through Supabase, checks role permissions, and writes only to Supabase.
- `supabase/schema.sql`: Postgres schema, JSONB design source of truth, RLS policies, and indexes.

No MongoDB/Firebase/local JSON/mock DB is used.

## Design source of truth

`designs.design_config` is JSONB and powers the platform. `floor_plans.plan_data` stores the generated floor-plan snapshot synced from that design_config.

1. form-generated floor plan,
2. React Three Fiber 3D model,
3. Recharts cost estimate,
4. Gemini prompts and stored AI responses,
5. builder request snapshots,
6. procedural 3D geometry and optional saved 3D view preferences.

Customers never edit JSON manually; they interact through fields, toggles, buttons, and 3D controls.

## Quick start

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. Copy env files:

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

4. Fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `client/.env`.
5. Fill `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` in `server/.env`.
6. Install and run:

```bash
npm install
npm run dev
```

## Admin bootstrap

Create an Auth user in Supabase, copy its UUID, then run:

```sql
insert into public.profiles(id,email,role,full_name)
values ('AUTH_USER_UUID','admin@example.com','admin','Admin User');
```

## Roles

- `customer`: creates designs, gets AI suggestions, sends requests to verified builders.
- `builder`: gets a row in `companies`, can log in while unverified, and sees a pending verification message until admin approval.
- `admin`: verifies/revokes builders.

## API routes

- `GET /api/health`
- `GET /api/me`
- `POST /api/profiles/onboard`
- `GET/POST /api/designs`
- `PUT /api/designs/:id`
- `DELETE /api/designs/:id`
- `GET /api/designs/:id/3d-config`
- `PUT /api/designs/:id/3d-config`
- `POST /api/designs/:id/request-builder`
- `GET /api/requests/customer`
- `GET /api/requests/builder`
- `GET /api/admin/requests`
- `PATCH /api/requests/:id/status`
- `POST /api/requests/:id/review`
- `GET /api/reports/customer`
- `GET /api/reports/builder`
- `GET /api/reports/admin`
- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `POST /api/notifications/read-all`
- `GET /api/builders/public`
- `GET /api/builders/dashboard`
- `PATCH /api/builders/requests/:id/status`
- `GET /api/builders/portfolio`
- `POST /api/builders/portfolio`
- `GET /api/companies/:id/portfolio`
- `GET /api/admin/builders`
- `PATCH /api/admin/builders/:id/verify`
- `POST /api/ai/suggestions/:designId`
