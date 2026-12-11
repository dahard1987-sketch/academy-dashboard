-- 학생 연락처(아버님/어머님/기타) + 상담 기록에 상담 대상·상담 시각
create table if not exists public.student_contacts (
  id bigint generated always as identity primary key,
  student_id text not null references public.students(id) on delete cascade,
  relation text not null check (relation in ('father', 'mother', 'other')),
  label text,                       -- 기타일 때 직접 기입 (예: 할머님)
  phone text,
  is_primary boolean not null default false,   -- 주상담 대상
  created_at timestamptz not null default now()
);
create index if not exists student_contacts_student_id_idx on public.student_contacts (student_id);
create unique index if not exists student_contacts_one_primary on public.student_contacts (student_id) where is_primary;
alter table public.student_contacts enable row level security;
create policy staff_all on public.student_contacts for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
grant all on public.student_contacts to authenticated;

alter table public.counseling_notes
  add column if not exists contact_id bigint references public.student_contacts(id) on delete set null,
  add column if not exists target text check (target in ('father', 'mother', 'other')),
  add column if not exists target_label text,
  add column if not exists contacted_at timestamptz;
