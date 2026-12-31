-- Optional saved 3D view preferences for HomeVista AI Design Studio.

create table if not exists public.design_3d_configs (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null unique references public.designs(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  view_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint view_config_is_object check (jsonb_typeof(view_config) = 'object')
);

create trigger design_3d_configs_touch before update on public.design_3d_configs for each row execute function public.touch_updated_at();

alter table public.design_3d_configs enable row level security;

do $$ begin
  create policy design_3d_customer_admin_select on public.design_3d_configs for select using (customer_id = auth.uid() or public.current_role() = 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy design_3d_customer_insert on public.design_3d_configs for insert with check (customer_id = auth.uid() and public.current_role() = 'customer');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy design_3d_customer_update on public.design_3d_configs for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
exception when duplicate_object then null; end $$;

do $$ begin
  create policy design_3d_customer_delete on public.design_3d_configs for delete using (customer_id = auth.uid());
exception when duplicate_object then null; end $$;

create index if not exists idx_design_3d_configs_design on public.design_3d_configs(design_id);
