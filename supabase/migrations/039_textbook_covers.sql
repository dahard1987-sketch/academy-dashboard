-- 교재 표지(유인물에 작게). 저작물이라 공개 저장소에 두지 않고 여기에만 둔다. 교재 제목으로 찾는다
create table public.textbook_covers (
  title text primary key check (btrim(title) <> ''),
  image text not null check (image ~ '^data:image/(jpeg|png|webp);base64,' and length(image) < 80000),
  updated_at timestamptz not null default now()
);
alter table public.textbook_covers enable row level security;
create policy staff_all on public.textbook_covers for all to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
revoke all on public.textbook_covers from anon, authenticated;
grant select, insert, update, delete on public.textbook_covers to authenticated;
