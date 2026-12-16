-- Digital Envelope — Supabase schema (Postgres + Storage)
-- Run once in the Supabase SQL Editor for your project.
-- Safe to re-run: every statement is idempotent.

-- ---------------------------------------------------------------------------
-- Tables (mirrors server/db.ts migrations 1 + 2)
-- ---------------------------------------------------------------------------

create table if not exists public.envelopes (
  id            text primary key,
  sender_token  text not null unique,
  theme         text not null,
  to_name       text not null default '',
  from_name     text not null default '',
  open_method   text not null default 'tap',
  taps          integer not null default 3,
  letter        text not null default '',
  letter_font   text not null default 'caveat',
  love_meter    integer not null default 100,
  photos        jsonb not null default '[]'::jsonb,
  music         text not null default 'none',
  password_hash text,
  unlock_at     bigint,
  created_at    bigint not null,
  expires_at    bigint not null,
  voice         jsonb,
  kind          text not null default 'envelope'
);

create index if not exists idx_envelopes_expires on public.envelopes (expires_at);
create index if not exists idx_envelopes_token on public.envelopes (sender_token);

create table if not exists public.replies (
  id          text primary key,
  envelope_id text not null references public.envelopes (id) on delete cascade,
  emoji       text not null,
  message     text not null default '',
  voice       jsonb,
  created_at  bigint not null
);

create index if not exists idx_replies_envelope on public.replies (envelope_id);

create table if not exists public.samples (
  theme       text primary key,
  envelope_id text not null
);

create table if not exists public.experiences (
  id          text primary key,
  kind        text not null,
  secret      text not null,
  data        jsonb not null default '{}'::jsonb,
  created_at  bigint not null,
  expires_at  bigint not null,
  unlock_at   bigint,
  closed_at   bigint
);

create index if not exists idx_experiences_expires on public.experiences (expires_at);
create index if not exists idx_experiences_kind on public.experiences (kind);

-- ---------------------------------------------------------------------------
-- Access control
-- The Express API talks to Supabase with the service_role key from the
-- serverless function only. RLS is enabled with no client policies so the
-- anon/publishable key cannot read or write these tables.
-- ---------------------------------------------------------------------------

alter table public.envelopes   enable row level security;
alter table public.replies     enable row level security;
alter table public.samples     enable row level security;
alter table public.experiences enable row level security;

revoke all on table public.envelopes   from anon, authenticated;
revoke all on table public.replies     from anon, authenticated;
revoke all on table public.samples     from anon, authenticated;
revoke all on table public.experiences from anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.envelopes   to service_role;
grant select, insert, update, delete on table public.replies     to service_role;
grant select, insert, update, delete on table public.samples     to service_role;
grant select, insert, update, delete on table public.experiences to service_role;

-- ---------------------------------------------------------------------------
-- Storage: public bucket for envelope photos and voice notes.
-- Uploads happen through the API with the service_role key; public read
-- URLs (…/storage/v1/object/public/envelopes/…) let <img>/<audio> load media.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('envelopes', 'envelopes', true)
on conflict (id) do update set public = true;

-- Ask PostgREST to pick up the new tables immediately.
notify pgrst, 'reload schema';
