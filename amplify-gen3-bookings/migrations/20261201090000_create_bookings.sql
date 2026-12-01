-- create bookings
create table public.bookings (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid() -- ID of the signed-in user
    references auth."user"(id) on delete cascade,
  bike_id text not null,
  pickup_date date not null,
  return_date date not null,
  created_at timestamptz not null default now(),
  constraint bookings_dates_valid check (return_date >= pickup_date)
);

create index bookings_owner_idx on public.bookings (owner_id);

alter table public.bookings enable row level security;

create policy "bookings_select_own" on public.bookings for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "bookings_insert_own" on public.bookings for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "bookings_update_own" on public.bookings for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "bookings_delete_own" on public.bookings for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.bookings to authenticated;

-- Availability for everyone: bike IDs only, no people
create function public.booked_bikes(day date)
returns table (bike_id text)
language sql stable security definer set search_path = ''
as $$
  select distinct b.bike_id
  from public.bookings b
  where day between b.pickup_date and b.return_date
$$;

grant execute on function public.booked_bikes(date) to anon, authenticated;
