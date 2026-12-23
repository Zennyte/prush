-- Prush Grill & Bar: schema.
-- Rule that matters most: a table can never have two active bookings that overlap. The database enforces it
-- (exclusion constraint on booking_tables), so two people taking the last table at the same moment cannot both succeed.
create extension if not exists btree_gist;

create table if not exists settings (key text primary key, value jsonb not null);
create table if not exists content (
  key text primary key,
  sq text not null default '', en text not null default '', de text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists menu_categories (
  id serial primary key,
  name_sq text not null, name_en text not null, name_de text not null,
  active boolean not null default true, sort int not null default 0
);
create table if not exists menu_items (
  id serial primary key,
  category_id int not null references menu_categories(id) on delete cascade,
  name_sq text not null, name_en text not null, name_de text not null,
  desc_sq text not null default '', desc_en text not null default '', desc_de text not null default '',
  price numeric(10,2) not null check (price >= 0),
  veg boolean not null default false,
  allergens text not null default '',                      -- codes: gluten,milk,egg,nuts,fish,shellfish,soy,sesame,celery,mustard,sulphites
  image_url text,
  available boolean not null default true,                 -- off = "sold out today", still on the menu
  featured boolean not null default false,
  active boolean not null default true, sort int not null default 0
);
create index if not exists menu_items_cat_idx on menu_items (category_id, sort);

-- weekly opening hours, 0 = Sunday. No row, or open_at empty = closed. close_at may be 24:00.
create table if not exists hours (
  weekday int primary key check (weekday between 0 and 6),
  open_at text check (open_at ~ '^[0-2][0-9]:[0-5][0-9]$'), close_at text check (close_at ~ '^[0-2][0-9]:[0-5][0-9]$')
);
-- one-off days: a holiday (closed) or special hours
create table if not exists special_days (
  day date primary key, open_at text, close_at text, note text not null default ''
);
create table if not exists dining_tables (
  id serial primary key, name text unique not null, seats int not null check (seats between 1 and 30),
  area text not null default 'hall' check (area in ('hall','bar','terrace')),
  active boolean not null default true, sort int not null default 0
);

create table if not exists admins (
  id serial primary key, email text unique not null, name text not null default '',
  password_hash text not null,
  role text not null default 'owner' check (role in ('owner','staff')),
  created_at timestamptz not null default now()
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null, manage_token text not null,
  party int not null check (party between 1 and 60),
  start_at timestamptz not null, end_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed','seated','done','cancelled','no_show')),
  source text not null default 'web' check (source in ('web','phone','walkin')),
  name text not null default '', phone text not null default '', email text not null default '',
  occasion text not null default '' check (occasion in ('','birthday','anniversary','business','date')),
  notes text not null default '', lang text not null default 'sq' check (lang in ('sq','en','de')),
  admin_note text not null default '',
  seen boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (end_at > start_at)
);
create index if not exists bookings_start_idx on bookings (start_at);
create index if not exists bookings_created_idx on bookings (created_at desc);

-- which tables a booking uses (a big group can have several)
create table if not exists booking_tables (
  booking_id uuid not null references bookings(id) on delete cascade,
  table_id int not null references dining_tables(id),
  period tstzrange not null,
  active boolean not null default true,
  primary key (booking_id, table_id),
  constraint no_double_table exclude using gist (table_id with =, period with &&) where (active)
);
-- when a booking is cancelled or finished its tables become free; when it is restored they are claimed again
create or replace function sync_booking_tables() returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  update booking_tables set active = (new.status in ('confirmed','seated')), period = tstzrange(new.start_at, new.end_at, '[)') where booking_id = new.id;
  return new;
end $fn$;
drop trigger if exists bookings_sync on bookings;
create trigger bookings_sync after update of status, start_at, end_at on bookings for each row execute function sync_booking_tables();

-- every message waits here until it is really sent, so a mail server problem never loses a booking alert
create table if not exists outbox (
  id bigserial primary key,
  booking_id uuid references bookings(id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')),
  kind text not null, recipient text not null,
  payload jsonb not null,
  status text not null default 'waiting' check (status in ('waiting','sending','sent','failed')),
  tries int not null default 0, last_error text not null default '',
  next_at timestamptz not null default now(),
  created_at timestamptz not null default now(), sent_at timestamptz
);
create index if not exists outbox_due_idx on outbox (next_at) where status in ('waiting','sending');
create index if not exists outbox_booking_idx on outbox (booking_id);

create table if not exists password_resets (
  token_hash text primary key, admin_id int not null references admins(id) on delete cascade,
  expires_at timestamptz not null,
  purpose text not null default 'reset' check (purpose in ('reset','login'))
);
create table if not exists hits (key text not null, at timestamptz not null default now()); -- rate limits
create index if not exists hits_idx on hits (key, at desc);

create table if not exists activity (
  id bigserial primary key, admin_id int references admins(id) on delete set null,
  action text not null, detail text not null default '', at timestamptz not null default now()
);
create table if not exists images (
  id uuid primary key default gen_random_uuid(), mime text not null, data bytea not null,
  created_at timestamptz not null default now()
);

-- Supabase exposes public tables through its REST API. This site never uses that API (the server talks to Postgres
-- directly), so row-level security is on with no policies and the API roles have no rights: the API sees nothing.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon, authenticated';
    execute 'revoke all on all sequences in schema public from anon, authenticated';
    execute 'alter default privileges in schema public revoke all on tables from anon, authenticated';
  end if;
end $$;
