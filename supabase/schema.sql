-- FishDoc AI Supabase Schema
-- Run this once in your Supabase Dashboard -> SQL Editor

create table if not exists public.cases (
  id text primary key,
  owner_id text not null,
  title text not null,
  language text not null default 'bn',
  data_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cases_owner_updated on public.cases (owner_id, updated_at desc);

create table if not exists public.messages (
  id text primary key,
  case_id text not null references public.cases(id) on delete cascade,
  role text not null,
  content text not null,
  quick_replies_json jsonb not null default '[]'::jsonb,
  citations_json jsonb not null default '[]'::jsonb,
  tool_calls_json jsonb not null default '[]'::jsonb,
  photo_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_case_created on public.messages (case_id, created_at asc);

-- Storage bucket for uploaded fish photos (public read for chat thumbnails)
insert into storage.buckets (id, name, public)
values ('fishdoc-photos', 'fishdoc-photos', true)
on conflict (id) do nothing;
