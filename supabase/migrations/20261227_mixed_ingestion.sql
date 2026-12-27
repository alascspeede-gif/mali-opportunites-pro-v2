-- Mixed-source opportunity ingestion foundation.
-- This migration is additive: it does not alter or delete existing opportunities.

create table if not exists public.ingestion_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  source_url text not null,
  feed_url text,
  source_type text not null default 'manual_review'
    check (source_type in ('api', 'rss', 'manual_review')),
  publication_mode text not null default 'review'
    check (publication_mode in ('auto', 'review')),
  is_active boolean not null default false,
  terms_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name)
);

create table if not exists public.ingestion_candidates (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.ingestion_sources(id) on delete restrict,
  source_item_id text,
  source_url text not null,
  title text not null,
  organization text,
  category public.opportunity_category,
  location text,
  description text,
  country_code text not null default 'ML' check (country_code = 'ML'),
  deadline date,
  review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected', 'imported')),
  rejection_reason text,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  raw_data jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source_url)
);

create index if not exists ingestion_candidates_review_idx
  on public.ingestion_candidates(review_status, fetched_at desc);
create index if not exists ingestion_candidates_source_idx
  on public.ingestion_candidates(source_id, source_item_id);
create index if not exists ingestion_sources_active_idx
  on public.ingestion_sources(is_active, publication_mode);

alter table public.ingestion_sources enable row level security;
alter table public.ingestion_candidates enable row level security;

-- Intentionally no browser/client policies. Future import and review routes
-- must authenticate an admin and use server-only credentials.
