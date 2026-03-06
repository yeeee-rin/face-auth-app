-- ================================================================
-- face_registrations 테이블
-- Supabase SQL Editor 에서 실행하세요
-- ================================================================

create table if not exists public.face_registrations (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null,
  -- 468 랜드마크 × 3(x,y,z) = 1404개의 정규화된 float 값
  descriptor  float8[]    not null,
  created_at  timestamptz not null default now()
);

-- 인덱스: 이름 검색용
create index if not exists face_registrations_name_idx
  on public.face_registrations (name);

-- RLS 활성화 (데모용: 전체 허용)
alter table public.face_registrations enable row level security;

drop policy if exists "allow_all" on public.face_registrations;
create policy "allow_all"
  on public.face_registrations
  for all
  using (true)
  with check (true);
