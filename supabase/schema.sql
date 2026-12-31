-- HomeVista AI Supabase schema
-- Run in Supabase SQL editor after creating a project. Enable email confirmation according to your launch policy.

create extension if not exists "pgcrypto";

create type public.user_role as enum ('customer','builder','admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role public.user_role not null default 'customer',
  full_name text not null,
  phone text,
  address text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  company_name text not null,
  location text,
  specialization text,
  experience_years int check (experience_years is null or experience_years >= 0),
  description text,
  portfolio jsonb not null default '[]'::jsonb,
  verified boolean not null default false,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.designs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  design_config jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint design_config_is_object check (jsonb_typeof(design_config) = 'object')
);

create table public.floor_plans (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null unique references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  plan_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_data_is_object check (jsonb_typeof(plan_data) = 'object')
);

create table public.design_3d_configs (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null unique references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  view_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint view_config_is_object check (jsonb_typeof(view_config) = 'object')
);

create table public.builder_requests (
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

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  builder_request_id uuid references public.builder_requests(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'request_update',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  builder_request_id uuid not null unique references public.builder_requests(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table public.builder_portfolio (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  builder_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  image_path text not null,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  prompt text not null,
  response text not null,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger companies_touch before update on public.companies for each row execute function public.touch_updated_at();
create trigger designs_touch before update on public.designs for each row execute function public.touch_updated_at();
create trigger floor_plans_touch before update on public.floor_plans for each row execute function public.touch_updated_at();
create trigger design_3d_configs_touch before update on public.design_3d_configs for each row execute function public.touch_updated_at();
create trigger builder_requests_touch before update on public.builder_requests for each row execute function public.touch_updated_at();
create trigger builder_portfolio_touch before update on public.builder_portfolio for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.designs enable row level security;
alter table public.floor_plans enable row level security;
alter table public.design_3d_configs enable row level security;
alter table public.builder_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.builder_portfolio enable row level security;
alter table public.ai_suggestions enable row level security;

create or replace function public.current_role() returns public.user_role language sql security definer set search_path=public as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Profiles: users see/update themselves; admins see all.
create policy profiles_select_self_admin on public.profiles for select using (id = auth.uid() or public.current_role() = 'admin');
create policy profiles_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Companies: public can see verified, builders see self, admins see all.
create policy builder_select_verified_self_admin on public.companies for select using (verified = true or profile_id = auth.uid() or public.current_role() = 'admin');
create policy builder_update_self_unverified_fields on public.companies for update using (profile_id = auth.uid()) with check (profile_id = auth.uid() and verified = false);

-- Designs: only owning customer and admins.
create policy designs_customer_admin_select on public.designs for select using (customer_id = auth.uid() or public.current_role() = 'admin');
create policy designs_customer_insert on public.designs for insert with check (customer_id = auth.uid() and public.current_role() = 'customer');
create policy designs_customer_update on public.designs for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
create policy designs_customer_delete on public.designs for delete using (customer_id = auth.uid());

-- Floor plans: generated from design_config and owned by the same customer.
create policy floor_plans_customer_admin_select on public.floor_plans for select using (customer_id = auth.uid() or public.current_role() = 'admin');
create policy floor_plans_customer_insert on public.floor_plans for insert with check (customer_id = auth.uid() and public.current_role() = 'customer');
create policy floor_plans_customer_update on public.floor_plans for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
create policy floor_plans_customer_delete on public.floor_plans for delete using (customer_id = auth.uid());

-- 3D preferences: optional saved view/camera settings for a saved design.
create policy design_3d_customer_admin_select on public.design_3d_configs for select using (customer_id = auth.uid() or public.current_role() = 'admin');
create policy design_3d_customer_insert on public.design_3d_configs for insert with check (customer_id = auth.uid() and public.current_role() = 'customer');
create policy design_3d_customer_update on public.design_3d_configs for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
create policy design_3d_customer_delete on public.design_3d_configs for delete using (customer_id = auth.uid());

-- Builder requests: customer owns request; verified assigned builder sees/updates status; admins see all.
create policy br_select_parties_admin on public.builder_requests for select using (
  customer_id = auth.uid()
  or public.current_role() = 'admin'
  or exists (select 1 from public.companies bp where bp.id = company_id and bp.profile_id = auth.uid() and bp.verified = true)
);
create policy br_insert_customer_verified_builder on public.builder_requests for insert with check (
  customer_id = auth.uid() and public.current_role() = 'customer'
  and exists (select 1 from public.companies bp where bp.id = company_id and bp.verified = true)
);
create policy br_update_builder_admin on public.builder_requests for update using (
  public.current_role() = 'admin'
  or exists (select 1 from public.companies bp where bp.id = company_id and bp.profile_id = auth.uid() and bp.verified = true)
);

-- Notifications: recipient-only plus admin.
create policy notifications_select_recipient_admin on public.notifications for select using (recipient_id = auth.uid() or public.current_role() = 'admin');
create policy notifications_update_recipient on public.notifications for update using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- Reviews: customers can review completed own requests, public can read, admin can read all.
create policy reviews_public_select on public.reviews for select using (true);
create policy reviews_customer_insert on public.reviews for insert with check (customer_id = auth.uid() and public.current_role() = 'customer');

-- Builder portfolio: public can read; assigned builder can insert/update/delete own company portfolio; admin can manage.
create policy portfolio_public_select on public.builder_portfolio for select using (true);
create policy portfolio_builder_insert on public.builder_portfolio for insert with check (builder_id = auth.uid() and public.current_role() = 'builder');
create policy portfolio_builder_update on public.builder_portfolio for update using (builder_id = auth.uid() or public.current_role() = 'admin') with check (builder_id = auth.uid() or public.current_role() = 'admin');
create policy portfolio_builder_delete on public.builder_portfolio for delete using (builder_id = auth.uid() or public.current_role() = 'admin');

create policy ai_select_customer_admin on public.ai_suggestions for select using (customer_id = auth.uid() or public.current_role() = 'admin');
create policy ai_insert_customer on public.ai_suggestions for insert with check (customer_id = auth.uid());

create index idx_designs_customer on public.designs(customer_id);
create index idx_designs_config_gin on public.designs using gin(design_config);
create index idx_floor_plans_design on public.floor_plans(design_id);
create index idx_floor_plans_data_gin on public.floor_plans using gin(plan_data);
create index idx_design_3d_configs_design on public.design_3d_configs(design_id);
create index idx_companies_verified on public.companies(verified);
create index idx_builder_requests_builder on public.builder_requests(company_id);
create index idx_builder_requests_customer on public.builder_requests(customer_id);
create index idx_notifications_recipient on public.notifications(recipient_id, created_at desc);
create index idx_reviews_company on public.reviews(company_id);
create index idx_portfolio_company on public.builder_portfolio(company_id);

-- Bootstrap an admin after creating a Supabase auth user:
-- insert into public.profiles(id,email,role,full_name) values ('AUTH_USER_UUID','admin@example.com','admin','Admin User');


-- Storage bucket for builder completed project images.
insert into storage.buckets (id, name, public) values ('builder-portfolio', 'builder-portfolio', true)
on conflict (id) do nothing;

create policy storage_builder_portfolio_public_read on storage.objects for select using (bucket_id = 'builder-portfolio');
create policy storage_builder_portfolio_builder_insert on storage.objects for insert with check (bucket_id = 'builder-portfolio' and auth.role() = 'authenticated');
create policy storage_builder_portfolio_builder_update on storage.objects for update using (bucket_id = 'builder-portfolio' and auth.role() = 'authenticated');
create policy storage_builder_portfolio_builder_delete on storage.objects for delete using (bucket_id = 'builder-portfolio' and auth.role() = 'authenticated');
