-- Add Design Studio floor_plans support to an existing HomeVista AI Supabase database.

create table if not exists public.floor_plans (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null unique references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  plan_data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_data_is_object check (jsonb_typeof(plan_data) = 'object')
);

create trigger floor_plans_touch before update on public.floor_plans for each row execute function public.touch_updated_at();

alter table public.floor_plans enable row level security;

do $$ begin
  create policy floor_plans_customer_admin_select on public.floor_plans for select using (customer_id = auth.uid() or public.current_role() = 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy floor_plans_customer_insert on public.floor_plans for insert with check (customer_id = auth.uid() and public.current_role() = 'customer');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy floor_plans_customer_update on public.floor_plans for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
exception when duplicate_object then null; end $$;

do $$ begin
  create policy floor_plans_customer_delete on public.floor_plans for delete using (customer_id = auth.uid());
exception when duplicate_object then null; end $$;

create index if not exists idx_floor_plans_design on public.floor_plans(design_id);
create index if not exists idx_floor_plans_data_gin on public.floor_plans using gin(plan_data);
