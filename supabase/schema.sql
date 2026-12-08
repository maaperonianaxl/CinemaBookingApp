-- =====================================================================
-- Movie Masters - Supabase schema
-- Run this ONCE in: Supabase Dashboard > SQL Editor > New query > Run
-- Safe to re-run (it drops and recreates policies, triggers and functions).
-- Includes roles (RBAC): see the user_roles table and has_role().
-- Seat grid used by the app: rows A-J, seats 1-15 (see src/data/showtimes.js)
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  name         text not null,
  email        text not null,
  avatar       text check (avatar is null or length(avatar) < 400000),
  member_since text not null default to_char(now(), 'YYYY'),
  created_at   timestamptz not null default now()
);

create table if not exists public.bookings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  movie_id   text not null,
  show_date  text not null,                      -- 'YYYY-MM-DD'
  show_time  text not null,                      -- '7:30 PM'
  seats      text[] not null,
  status     text not null default 'ACTIVE' check (status in ('ACTIVE', 'CANCELLED')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_user_idx on public.bookings (user_id);

create table if not exists public.tickets (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  movie_id   text not null,
  show_date  text not null,
  show_time  text not null,
  seat       text not null,
  code       text not null,
  created_at timestamptz not null default now(),
  -- A seat can only be sold once per showtime. This is what prevents double booking.
  unique (movie_id, show_date, show_time, seat)
);
create index if not exists tickets_user_idx on public.tickets (user_id);

-- Set by staff when the customer arrives at the cinema (null = not used yet)
alter table public.tickets add column if not exists checked_in_at timestamptz;

-- ---------- Roles (RBAC) ----------
-- Order matters: customer < staff < admin. has_role() below uses it,
-- so an admin also passes every staff check.
do $$
begin
  create type public.app_role as enum ('customer', 'staff', 'admin');
exception
  when duplicate_object then null;
end;
$$;

-- One role per user. Users can read their own role but never change it.
-- Roles change only through admin_set_role() (the Admin screen) or in the SQL Editor.
-- The FIRST admin must be created in the SQL Editor, for example:
--   update public.user_roles set role = 'admin'
--   where user_id = (select id from auth.users where email = 'you@example.com');
create table if not exists public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null default 'customer',
  updated_at timestamptz not null default now()
);

-- Give every existing account the customer role
insert into public.user_roles (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- Log of who changed which role. Nobody can read or write it directly:
-- admin_set_role() writes to it and admin_role_log() reads it.
create table if not exists public.role_changes (
  id         uuid primary key default gen_random_uuid(),
  changed_by uuid references auth.users (id) on delete set null,
  user_id    uuid references auth.users (id) on delete set null,
  old_role   public.app_role not null,
  new_role   public.app_role not null,
  created_at timestamptz not null default now()
);
alter table public.role_changes enable row level security;
revoke all on public.role_changes from anon, authenticated;

-- True when the signed-in user has this role or a higher one
create or replace function public.has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role >= p_role
  );
$$;

-- ---------- Create a profile automatically when someone signs up ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', 'Movie Fan'), new.email);

  -- Always 'customer'. Never read the role from sign-up data, the app controls it.
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security: users only see their own rows ----------
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.tickets  enable row level security;
alter table public.user_roles enable row level security;

drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
drop policy if exists "bookings: read own"   on public.bookings;
drop policy if exists "tickets: read own"    on public.tickets;
drop policy if exists "bookings: read own or staff" on public.bookings;
drop policy if exists "tickets: read own or staff" on public.tickets;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "bookings: read own or staff" on public.bookings
  for select to authenticated using (auth.uid() = user_id or public.is_staff());
create policy "tickets: read own or staff" on public.tickets
  for select to authenticated using (auth.uid() = user_id or public.is_staff());
-- No insert/delete policies on purpose: bookings are created and cancelled
-- only through the functions below.

drop policy if exists "user_roles: read own" on public.user_roles;
create policy "user_roles: read own" on public.user_roles
  for select to authenticated using (auth.uid() = user_id);
-- No write policies, and no write privileges either: roles change only through
-- admin_set_role() or in the SQL Editor.
revoke insert, update, delete on public.user_roles from anon, authenticated;

-- Users may only change their own name and avatar (not email, id or anything added later)
revoke update on public.profiles from anon, authenticated;
grant update (name, avatar) on public.profiles to authenticated;

-- ---------- Which seats are taken for a showtime (any user) ----------
create or replace function public.taken_seats(p_movie text, p_date text, p_time text)
returns table (seat text)
language sql
stable
security definer
set search_path = public
as $$
  select t.seat
  from public.tickets t
  where t.movie_id = p_movie and t.show_date = p_date and t.show_time = p_time
    and public.has_role('customer');  -- users without a role see nothing
$$;


-- ---------- Book seats (all or nothing) ----------
CREATE OR REPLACE FUNCTION public.book_seats(
  p_movie text,
  p_date text,
  p_time text,
  p_seats text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking uuid;
  v_seat text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;

  -- Any role may book (customer, staff, admin).
  IF NOT public.has_role('customer') THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  -- Allow 1 to 150 seats per booking.
  IF p_seats IS NULL
    OR cardinality(p_seats) < 1
    OR cardinality(p_seats) > 150
  THEN
    RAISE EXCEPTION 'INVALID_SEATS';
  END IF;

  -- Prevent duplicate seats in one booking.
  IF cardinality(p_seats) <> (
    SELECT count(DISTINCT requested_seat)
    FROM unnest(p_seats) AS requested_seats(requested_seat)
  ) THEN
    RAISE EXCEPTION 'INVALID_SEATS';
  END IF;

  -- Valid seats: A1 through J15.
  FOREACH v_seat IN ARRAY p_seats LOOP
    IF v_seat IS NULL OR v_seat !~ '^[A-J](1[0-5]|[1-9])$' THEN
      RAISE EXCEPTION 'INVALID_SEATS';
    END IF;
  END LOOP;

  -- Create booking.
  INSERT INTO public.bookings (
    user_id, movie_id, show_date, show_time, seats
  )
  VALUES (
    auth.uid(), p_movie, p_date, p_time, p_seats
  )
  RETURNING id INTO v_booking;

  -- Generate one ticket for every selected seat.
  FOREACH v_seat IN ARRAY p_seats LOOP
    INSERT INTO public.tickets (
      booking_id, user_id, movie_id,
      show_date, show_time, seat, code
    )
    VALUES (
      v_booking,
      auth.uid(),
      p_movie,
      p_date,
      p_time,
      v_seat,
      'MM' || upper(substr(replace(v_booking::text, '-', ''), 1, 5)) || v_seat
    );
  END LOOP;

  RETURN v_booking;

EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'SEAT_TAKEN';
END;
$$;


-- ---------- Cancel a booking and free its seats ----------
create or replace function public.cancel_booking(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role('customer') then
    raise exception 'FORBIDDEN';
  end if;

  -- Users can only cancel their own bookings.
  -- To let staff cancel anyone's: (user_id = auth.uid() or public.has_role('staff'))
  if not exists (
    select 1 from public.bookings
    where id = p_booking and user_id = auth.uid() and status = 'ACTIVE'
  ) then
    raise exception 'BOOKING_NOT_FOUND';
  end if;

  delete from public.tickets where booking_id = p_booking;
  update public.bookings set status = 'CANCELLED' where id = p_booking;
end;
$$;

-- ---------- Staff: find a ticket by its code and check it in ----------
create or replace function public.staff_find_ticket(p_code text)
returns table (
  id uuid, code text, movie_id text, show_date text, show_time text,
  seat text, holder_name text, checked_in_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.code, t.movie_id, t.show_date, t.show_time,
         t.seat, p.name, t.checked_in_at
  from public.tickets t
  join public.profiles p on p.id = t.user_id
  where t.code = p_code
    and public.has_role('staff')
  limit 1;
$$;

create or replace function public.staff_check_in(p_ticket uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role('staff') then
    raise exception 'FORBIDDEN';
  end if;

  update public.tickets
  set checked_in_at = now()
  where id = p_ticket and checked_in_at is null;

  if not found then
    raise exception 'TICKET_UNAVAILABLE';
  end if;
end;
$$;

-- Tickets sold and checked in per movie and showtime, for today (Philippine time)
create or replace function public.staff_today_showtimes()
returns table (movie_id text, show_time text, seats_sold bigint, checked_in bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role('staff') then
    raise exception 'FORBIDDEN';
  end if;

  return query
  select t.movie_id, t.show_time, count(*), count(t.checked_in_at)
  from public.tickets t
  where t.show_date = to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD')
  group by t.movie_id, t.show_time;
end;
$$;

-- ---------- Admin: overview numbers, users and roles ----------
create or replace function public.admin_stats()
returns table (
  users bigint, active_bookings bigint, cancelled_bookings bigint,
  tickets_sold bigint, tickets_checked_in bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role('admin') then
    raise exception 'FORBIDDEN';
  end if;

  return query
  select
    (select count(*) from public.profiles),
    (select count(*) from public.bookings b where b.status = 'ACTIVE'),
    (select count(*) from public.bookings b where b.status = 'CANCELLED'),
    (select count(*) from public.tickets),
    (select count(*) from public.tickets t where t.checked_in_at is not null);
end;
$$;

-- Search by name or email. An empty search returns the newest 50 users.
drop function if exists public.admin_list_users();

create or replace function public.admin_list_users(p_search text default '')
returns table (
  user_id uuid, name text, email text, role public.app_role, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role('admin') then
    raise exception 'FORBIDDEN';
  end if;

  return query
  select p.id, p.name, p.email, coalesce(r.role, 'customer'), p.created_at
  from public.profiles p
  left join public.user_roles r on r.user_id = p.id
  where p_search = ''
     or p.name  ilike '%' || p_search || '%'
     or p.email ilike '%' || p_search || '%'
  order by p.created_at desc
  limit 50;
end;
$$;

create or replace function public.admin_set_role(p_user uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.app_role;
begin
  if not public.has_role('admin') then
    raise exception 'FORBIDDEN';
  end if;

  -- An admin cannot remove their own admin role by accident
  if p_user = auth.uid() then
    raise exception 'CANNOT_CHANGE_OWN_ROLE';
  end if;

  select coalesce(
    (select r.role from public.user_roles r where r.user_id = p_user),
    'customer'
  ) into v_old;

  if v_old = p_role then
    return;
  end if;

  insert into public.user_roles (user_id, role)
  values (p_user, p_role)
  on conflict (user_id) do update set role = excluded.role, updated_at = now();

  insert into public.role_changes (changed_by, user_id, old_role, new_role)
  values (auth.uid(), p_user, v_old, p_role);
end;
$$;

-- The last 20 role changes, newest first
create or replace function public.admin_role_log()
returns table (
  id uuid, admin_name text, user_name text,
  old_role public.app_role, new_role public.app_role, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role('admin') then
    raise exception 'FORBIDDEN';
  end if;

  return query
  select c.id, coalesce(a.name, 'Deleted user'), coalesce(u.name, 'Deleted user'),
         c.old_role, c.new_role, c.created_at
  from public.role_changes c
  left join public.profiles a on a.id = c.changed_by
  left join public.profiles u on u.id = c.user_id
  order by c.created_at desc
  limit 20;
end;
$$;

-- Only signed-in users may call the functions
revoke execute on function public.taken_seats(text, text, text) from public, anon;
revoke execute on function public.book_seats(text, text, text, text[]) from public, anon;
revoke execute on function public.cancel_booking(uuid) from public, anon;
revoke execute on function public.has_role(public.app_role) from public, anon;
revoke execute on function public.staff_find_ticket(text) from public, anon;
revoke execute on function public.staff_check_in(uuid) from public, anon;
revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.staff_today_showtimes() from public, anon;
revoke execute on function public.admin_list_users(text) from public, anon;
revoke execute on function public.admin_role_log() from public, anon;
revoke execute on function public.admin_set_role(uuid, public.app_role) from public, anon;
grant execute on function public.taken_seats(text, text, text) to authenticated;
grant execute on function public.book_seats(text, text, text, text[]) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.has_role(public.app_role) to authenticated;
grant execute on function public.staff_find_ticket(text) to authenticated;
grant execute on function public.staff_check_in(uuid) to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.staff_today_showtimes() to authenticated;
grant execute on function public.admin_list_users(text) to authenticated;
grant execute on function public.admin_role_log() to authenticated;
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated;