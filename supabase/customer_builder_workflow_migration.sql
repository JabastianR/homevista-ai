-- Customer-to-builder workflow migration for existing HomeVista AI databases.
-- Adds statuses, notifications, reviews, builder portfolio, and storage bucket.

-- Convert old enum status to text, if needed, then normalize statuses.
alter table public.builder_requests alter column status drop default;
alter table public.builder_requests alter column status type text using case
  when status::text = 'pending' then 'New'
  when status::text = 'accepted' then 'Accepted'
  when status::text = 'declined' then 'Rejected'
  when status::text = 'completed' then 'Completed'
  else status::text
end;
alter table public.builder_requests alter column status set default 'New';

do $$ begin
  alter table public.builder_requests add constraint builder_requests_status_check check (status in ('New','Under Review','Accepted','In Progress','Completed','Rejected'));
exception when duplicate_object then null; end $$;

create table if not exists public.notifications (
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

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  builder_request_id uuid not null unique references public.builder_requests(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.builder_portfolio (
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

do $$ begin
  create trigger builder_portfolio_touch before update on public.builder_portfolio for each row execute function public.touch_updated_at();
exception when duplicate_object then null; end $$;

alter table public.notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.builder_portfolio enable row level security;

do $$ begin create policy notifications_select_recipient_admin on public.notifications for select using (recipient_id = auth.uid() or public.current_role() = 'admin'); exception when duplicate_object then null; end $$;
do $$ begin create policy notifications_update_recipient on public.notifications for update using (recipient_id = auth.uid()) with check (recipient_id = auth.uid()); exception when duplicate_object then null; end $$;
do $$ begin create policy reviews_public_select on public.reviews for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy reviews_customer_insert on public.reviews for insert with check (customer_id = auth.uid() and public.current_role() = 'customer'); exception when duplicate_object then null; end $$;
do $$ begin create policy portfolio_public_select on public.builder_portfolio for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy portfolio_builder_insert on public.builder_portfolio for insert with check (builder_id = auth.uid() and public.current_role() = 'builder'); exception when duplicate_object then null; end $$;
do $$ begin create policy portfolio_builder_update on public.builder_portfolio for update using (builder_id = auth.uid() or public.current_role() = 'admin') with check (builder_id = auth.uid() or public.current_role() = 'admin'); exception when duplicate_object then null; end $$;
do $$ begin create policy portfolio_builder_delete on public.builder_portfolio for delete using (builder_id = auth.uid() or public.current_role() = 'admin'); exception when duplicate_object then null; end $$;

create index if not exists idx_notifications_recipient on public.notifications(recipient_id, created_at desc);
create index if not exists idx_reviews_company on public.reviews(company_id);
create index if not exists idx_portfolio_company on public.builder_portfolio(company_id);

insert into storage.buckets (id, name, public) values ('builder-portfolio', 'builder-portfolio', true)
on conflict (id) do nothing;

do $$ begin create policy storage_builder_portfolio_public_read on storage.objects for select using (bucket_id = 'builder-portfolio'); exception when duplicate_object then null; end $$;
do $$ begin create policy storage_builder_portfolio_builder_insert on storage.objects for insert with check (bucket_id = 'builder-portfolio' and auth.role() = 'authenticated'); exception when duplicate_object then null; end $$;
do $$ begin create policy storage_builder_portfolio_builder_update on storage.objects for update using (bucket_id = 'builder-portfolio' and auth.role() = 'authenticated'); exception when duplicate_object then null; end $$;
do $$ begin create policy storage_builder_portfolio_builder_delete on storage.objects for delete using (bucket_id = 'builder-portfolio' and auth.role() = 'authenticated'); exception when duplicate_object then null; end $$;
