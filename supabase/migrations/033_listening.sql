-- 033 리스닝(받아쓰기): 회차마다 대본, 단어 시간, 빈칸. 음원은 DB가 아니라 파일로(audio는 폴더 이름)
create table public.listening_sets (
  key text not null check (key ~ '^[a-z0-9-]+$'),
  version int not null default 1,
  book text not null check (trim(book) <> ''),
  title text not null check (trim(title) <> ''),
  sort int not null default 0,
  blanks int not null check (blanks between 1 and 200),
  audio text not null,
  script jsonb not null check (jsonb_typeof(script) = 'array'),
  created_at timestamptz not null default now(),
  primary key (key, version)
);
alter table public.listening_sets enable row level security;
create policy staff_read on public.listening_sets for select to authenticated using ((select private.is_staff()));
-- 학생은 지금 받아 둔(취소되지 않은) 과제의 회차만. 마감이 지나도 복습할 수 있다. 음원 서버도 이 권한을 그대로 묻는다
create function private.can_listen(p_key text, p_version int) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
    join public.learning_recipients r on r.student_id = p.student_id and r.revoked_at is null
    join public.learning_assignments a on a.id = r.assignment_id
    where p.user_id = (select auth.uid()) and p.role = 'student' and a.app = 'listening' and a.activity = p_key and a.content_version = p_version
      and a.opens_on <= private.seoul_today() and private.class_start(a.class_id) <= now()) $$;
revoke all on function private.can_listen(text, int) from public, anon;
grant execute on function private.can_listen(text, int) to authenticated;
create policy own_rows on public.listening_sets for select to authenticated using ((select private.can_listen(key, version)));

-- 한 번 넣은 버전의 내용은 바꾸지 않는다(학생 답이 단어 순서로 저장된다). 고칠 때는 버전을 올린다
create function private.listening_frozen() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.key, new.version, new.blanks, new.audio, new.script) is distinct from (old.key, old.version, old.blanks, old.audio, old.script) then
    raise exception 'listening_version_frozen: % %', old.key, old.version using errcode = '23514';
  end if;
  return new;
end $$;
create trigger listening_frozen before update on public.listening_sets for each row execute function private.listening_frozen();
-- 넣고 고치는 것은 가져오기(scripts/listening)로만
revoke all on public.listening_sets from anon, authenticated;
grant select on public.listening_sets to authenticated;

alter table public.learning_assignments add constraint learning_assignments_app_check check (app in ('grammar', 'listening'));

-- 리스닝 과제는 있는 회차여야 하고, 문항 수는 그 회차의 빈칸 구절 수
create function private.listening_assignment_check() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.app = 'listening' and not exists (select 1 from public.listening_sets s
      where s.key = new.activity and s.version = new.content_version and s.blanks = (new.config->>'questionCount')::int) then
    raise exception 'bad_listening_set' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function private.listening_assignment_check() from public, anon, authenticated;
create trigger listening_assignment_check before insert or update on public.learning_assignments
  for each row execute function private.listening_assignment_check();

-- 학습 시간 이름을 앱으로 나눈다(지금까지는 모두 grammar)
create or replace function private.study_attempt() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.study_add(new.student_id, (select app || ':' || activity from public.learning_assignments where id = new.assignment_id),
    private.study_ms(new.payload, 'ms'), private.study_ms(new.payload, 'ms'), new.max_score);
  return new;
end $$;

-- 풀던 답: 맞힌 칸만 모은다. 어느 기기에서 보내도 합쳐지고, 통과하면 지운다
create table public.listening_drafts (
  assignment_id bigint not null,
  student_id text not null,
  words jsonb not null default '{}'::jsonb,
  ms bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (assignment_id, student_id),
  foreign key (assignment_id, student_id) references public.learning_recipients(assignment_id, student_id) on delete cascade
);
create index listening_drafts_student_idx on public.listening_drafts (student_id);
alter table public.listening_drafts enable row level security;
create policy staff_read on public.listening_drafts for select to authenticated using ((select private.is_staff()));
create policy own_rows on public.listening_drafts for select to authenticated using (student_id in (select private.my_student_ids()));
revoke all on public.listening_drafts from anon, authenticated;
grant select on public.listening_drafts to authenticated;

create function public.listening_save(p_assignment bigint, p_words jsonb, p_ms bigint) returns void language plpgsql security definer set search_path = '' as $$
declare me text; a public.learning_assignments;
begin
  select student_id into me from public.profiles where user_id = (select auth.uid()) and role = 'student';
  if me is null then raise exception 'not_student' using errcode = '42501'; end if;
  -- 제출과 순서를 맞춘다: 통과한 뒤 늦게 온 저장이 초안을 되살리지 않게
  perform 1 from public.learning_recipients where assignment_id = p_assignment and student_id = me and revoked_at is null for update;
  if not found then raise exception 'not_assigned' using errcode = '42501'; end if;
  select * into a from public.learning_assignments where id = p_assignment;
  if a.app <> 'listening' then raise exception 'not_assigned' using errcode = '42501'; end if;
  if private.seoul_today() < a.opens_on or private.seoul_today() > a.due_on or private.class_start(a.class_id) > now() then raise exception 'closed' using errcode = '22023'; end if;
  if jsonb_typeof(p_words) is distinct from 'object' or length(p_words::text) > 20000
     or exists (select 1 from jsonb_each(p_words) e where e.key !~ '^[0-9]{1,4}$' or jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 32) then
    raise exception 'bad_words' using errcode = '22023';
  end if;
  if exists (select 1 from public.learning_attempts where assignment_id = p_assignment and student_id = me and passed) then return; end if;
  insert into public.listening_drafts as d (assignment_id, student_id, words, ms) values (p_assignment, me, p_words, least(greatest(coalesce(p_ms, 0), 0), 86400000))
    on conflict (assignment_id, student_id) do update set words = d.words || excluded.words, ms = greatest(d.ms, excluded.ms), updated_at = now();
end $$;
revoke all on function public.listening_save(bigint, jsonb, bigint) from public, anon;
grant execute on function public.listening_save(bigint, jsonb, bigint) to authenticated;

create function private.listening_attempt() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.learning_recipients where assignment_id = new.assignment_id and student_id = new.student_id for update;
  if new.passed then delete from public.listening_drafts where assignment_id = new.assignment_id and student_id = new.student_id;
  else update public.listening_drafts set ms = 0 where assignment_id = new.assignment_id and student_id = new.student_id; -- 낸 시간은 이미 기록됐다
  end if;
  return new;
end $$;
revoke all on function private.listening_attempt() from public, anon, authenticated;
create trigger listening_attempt after insert on public.learning_attempts for each row execute function private.listening_attempt();
