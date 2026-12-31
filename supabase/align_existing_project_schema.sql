-- HomeVista AI alignment migration for the currently connected Supabase project.
-- Use this if your project already has older tables such as requests, companies(builder_id), profiles(name), etc.
-- It adds the columns/tables expected by the HomeVista AI application without dropping existing data.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.user_role as enum ('customer','builder','admin');
exception when duplicate_object then null; end $$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

-- Profiles compatibility
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists address text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
update public.profiles set full_name = coalesce(full_name, name, email) where full_name is null;

-- Companies compatibility
alter table public.companies add column if not exists profile_id uuid references public.profiles(id) on delete cascade;
alter table public.companies add column if not exists location text;
alter table public.companies add column if not exists specialization text;
alter table public.companies add column if not exists experience_years int;
alter table public.companies add column if not exists description text;
alter table public.companies add column if not exists portfolio jsonb not null default '[]'::jsonb;
alter table public.companies add column if not exists verified_at timestamptz;
alter table public.companies add column if not exists verified_by uuid references public.profiles(id);
alter table public.companies add column if not exists updated_at timestamptz not null default now();
update public.companies set profile_id = coalesce(profile_id, builder_id), location = coalesce(location, address) where profile_id is null or location is null;

-- Designs compatibility
alter table public.designs add column if not exists updated_at timestamptz not null default now();

-- Floor plans compatibility
alter table public.floor_plans add column if not exists customer_id uuid references public.profiles(id) on delete cascade;
alter table public.floor_plans add column if not exists plan_data jsonb;
alter table public.floor_plans add column if not exists updated_at timestamptz not null default now();
update public.floor_plans fp
set customer_id = d.customer_id,
    plan_data = coalesce(fp.plan_data, jsonb_build_object('rooms', fp.rooms, 'doors', fp.doors, 'windows', fp.windows, 'staircasePosition', fp.staircase))
from public.designs d
where fp.design_id = d.id and (fp.customer_id is null or fp.plan_data is null);

-- App request table expected by HomeVista AI
create table if not exists public.builder_requests (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  message text,
  status text not null default 'New' check (status in ('New','Under Review','Accepted','In Progress','Completed','Rejected')),
  design_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Optional migration of old requests rows into builder_requests when possible.
insert into public.builder_requests(id, design_id, customer_id, company_id, status, design_snapshot, created_at)
select r.id, r.design_id, r.customer_id, c.id,
  case when r.status = 'pending' then 'New' when r.status = 'accepted' then 'Accepted' when r.status = 'declined' then 'Rejected' when r.status = 'completed' then 'Completed' else coalesce(r.status, 'New') end,
  coalesce(d.design_config, '{}'::jsonb),
  coalesce(r.created_at, now())
from public.requests r
join public.companies c on c.builder_id = r.builder_id or c.profile_id = r.builder_id
join public.designs d on d.id = r.design_id
on conflict (id) do nothing;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  builder_request_id uuid references public.builder_requests(id) on delete cascade,
  title text,
  message text,
  type text not null default 'request_update',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications add column if not exists recipient_id uuid references public.profiles(id) on delete cascade;
alter table public.notifications add column if not exists actor_id uuid references public.profiles(id) on delete set null;
alter table public.notifications add column if not exists builder_request_id uuid references public.builder_requests(id) on delete cascade;
alter table public.notifications add column if not exists type text not null default 'request_update';
alter table public.notifications add column if not exists read_at timestamptz;
update public.notifications set recipient_id = coalesce(recipient_id, user_id), read_at = case when is_read then coalesce(read_at, now()) else read_at end where recipient_id is null or read_at is null;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  builder_request_id uuid unique references public.builder_requests(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  customer_id uuid references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
alter table public.reviews add column if not exists builder_request_id uuid unique references public.builder_requests(id) on delete cascade;
alter table public.reviews add column if not exists company_id uuid references public.companies(id) on delete cascade;

create table if not exists public.builder_portfolio (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete cascade,
  builder_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  image_path text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.builder_portfolio add column if not exists company_id uuid references public.companies(id) on delete cascade;
alter table public.builder_portfolio add column if not exists image_path text;
alter table public.builder_portfolio add column if not exists updated_at timestamptz not null default now();
update public.builder_portfolio bp set company_id = c.id, image_path = coalesce(bp.image_path, bp.image_url) from public.companies c where bp.builder_id = c.builder_id and bp.company_id is null;

create table if not exists public.design_3d_configs (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null unique references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  view_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  prompt text not null,
  response text not null,
  created_at timestamptz not null default now()
);

-- Storage bucket
insert into storage.buckets (id, name, public) values ('builder-portfolio', 'builder-portfolio', true)
on conflict (id) do nothing;

-- Indexes
create index if not exists idx_companies_verified on public.companies(verified);
create index if not exists idx_builder_requests_builder on public.builder_requests(company_id);
create index if not exists idx_builder_requests_customer on public.builder_requests(customer_id);
create index if not exists idx_notifications_recipient on public.notifications(recipient_id, created_at desc);
create index if not exists idx_reviews_company on public.reviews(company_id);
create index if not exists idx_portfolio_company on public.builder_portfolio(company_id);
