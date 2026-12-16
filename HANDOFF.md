# M-Pick 학원 대시보드 — 인수인계

마지막 갱신: 2026-12-10

> 이 저장소는 **공개 저장소**다. 학생·학부모 실명, 성적, 비밀번호, 키는 이 파일이나 코드에 절대 넣지 않는다. 실제 데이터는 Supabase DB(로그인 + RLS 뒤)에만 둔다.

## 한눈에

| 항목 | 값 |
|---|---|
| 사이트 | https://dahard1987-sketch.github.io/academy-dashboard/ |
| 저장소 | https://github.com/dahard1987-sketch/academy-dashboard (main = 배포 브랜치) |
| 배포 | main에 push → `.github/workflows/pages.yml`이 정적 export(`out/`)를 GitHub Pages에 올림 (2~4분) |
| DB/인증 | Supabase 프로젝트 `wmotpbxzvmgpbpwzeetj` (Supabase MCP로 접근) |
| 스택 | Next.js 15.5 App Router, `output: "export"`, `trailingSlash`, `basePath`=`PAGES_BASE_PATH`, Tailwind 3, supabase-js 2 |
| 서버 코드 | 없음. 모든 조회·저장은 브라우저에서 supabase-js + RLS로 한다 |

## 로그인과 역할

- 화면은 아이디/비밀번호만 받는다. 아이디는 `lib/supabase.ts`의 `loginEmail()`로 `<아이디>@mpick.local` 이메일로 바꿔 Supabase Auth에 로그인한다.
- `public.profiles(user_id, login_id, role, display_name, teacher_id, student_id)`의 `role`이 화면을 정한다: `director`, `teacher`, `student`, `parent`. `lib/session.ts`의 `useProfile()`.
- 계정: 원장 1, 선생님 6(teachers 테이블과 `teacher_id`로 연결), 자동화용 `bookr-sync`(teacher 권한, `teacher_id` 없음), 학생·학부모 테스트 계정 각 1.
- 새 계정은 SQL로 `auth.users` + `auth.identities` + `profiles`를 같이 넣는다(기존 계정 행을 참고). 비밀번호는 `extensions.crypt(pw, extensions.gen_salt('bf'))`.
- 비밀번호는 저장소에 적지 않는다. 지금은 모든 계정이 같은 테스트 비밀번호이고, 인수인계 프롬프트로 전달된다. 실운영 전에 계정별로 바꿀 예정.

## 화면 (app/)

| 경로 | 역할 | 내용 |
|---|---|---|
| `/login` | 모두 | 아이디/비밀번호 |
| `/teacher` | 선생님 | 홈(오늘 수업) |
| `/teacher/schedule` | 선생님 | 시간표 |
| `/teacher/class?id=` | 선생님 | 반 상세 탭: 수업(LessonsTab), 숙제, 반 숙제/학생별 숙제, 추가 숙제, 단어시험, 출결, 크레딧, 학생, 메모 |
| `/teacher/handouts` | 선생님·원장 | 반별 유인물/트래커 생성 목록(담임 반 먼저) |
| `/print/handout?class=&month=[&doc=tracker]` | 선생님·원장 | 유인물(A4 세로: 수업일정 + 숙제장) / 트래커(A4 가로). 매번 DB에서 새로 생성, PDF는 `window.print()` |
| `/calendar` | 모두 | 학원 일정 |
| `/director`, `/director/rooms`, `/director/classes` | 원장 | 운영 개요, 강의실 점유, 반 편성 |
| `/student`, `/parent` | 학생·학부모 | 본인/자녀 홈 (`components/StudentHome.tsx`) |

공통 레이아웃과 메뉴는 `components/AppShell.tsx`, UI 부품은 `components/ui`, 데이터 타입·헬퍼는 `lib/data.ts`(`useQuery`, `useBase`, 날짜 함수 등).

## 유인물 / 트래커

- 모델: `lib/handout.ts` (`buildHandout`, `buildTracker`, `lessonText`, `tidyHomework`, `shortHomework`, `testParts`, `subjectOf`).
- 렌더: `components/print/HandoutDoc.tsx`, `TrackerDoc.tsx`, `brand.tsx`(로고), CSS `app/print/handout/handout.css`.
- 입력 데이터: `timetable_slots`(+courses), `lesson_items`(진도·숙제·마감), `word_tests`, `calendar_events`(audience=all), `teachers.honorific`(Mr./Ms.), 반 숙제 규칙.
- 교실 표시 규칙: 반 전체가 한 교실 → 제목 옆 / 교시별로 매일 같은 교실 → 열 머리 / 날마다 다름 → 칸마다 배지.
- 중등 Grammar 숙제는 "지정된 문제 풀어오기"로 통일됨(DB `lesson_items.homework`).
- **진도는 위치만**: 챕터·유닛·레슨·페이지만 남기고 단원명·주제·교재명은 뺀다(예: `Ch2 F1-3 pp.26-29`, `U12 R37-39`). 숙제도 한 줄로 줄인다(Workbook→WB 등). 모든 반에 한 번에 적용.

## DB 테이블 (public, 전부 RLS 켜짐)

- 기본: `rooms`, `teachers`(honorific), `courses`, `classes`(program elementary/middle, days MWF/TTH/MF), `timetable_slots`, `students`, `enrollments`, `parent_links`, `profiles`
- 수업·숙제: `lesson_items`, `homework_records`, `class_homework_rules`, `class_homework_checks`, `student_homework`, `onehour_checks`
- 평가: `word_tests`, `word_test_results`, `assessments`, `assessment_results`, `class_exam_periods`
- 기타: `attendance`, `credit_reasons`, `credit_events`, `counseling_notes`, `reading_logs`, `calendar_events`
- 외부 동기화(이 저장소 밖의 자동화가 `bookr-sync` 계정으로 채움): `bookr_students`, `bookr_reads`, `bookr_books`, `bookr_sync_runs`, `bookr_update_requests`, `elt_students`, `elt_activities`, `elt_class_map`
- `academy_state`: RLS 켜짐 + 정책 0개(클라이언트에서 접근 불가). 용도 확인 필요.

스키마를 바꿀 때는 Supabase MCP `apply_migration`, 조회·데이터 수정은 `execute_sql`. 바꾼 뒤 `get_advisors`로 보안 경고 확인.

## 작업 방식

1. `npx tsc --noEmit` → `npm run build`
2. 로컬 확인: `scripts/local-db.sh start` → 로컬 env로 build → `node scripts/smoke.mjs` (CLAUDE.md 참고). 유인물은 PDF 페이지 수도 확인.
3. main에 커밋·push → `gh run list -L1`로 배포 완료 확인 → 실제 사이트에서 다시 확인.
4. 커밋 메시지는 한국어 또는 영어, 짧게.

## 사용자 선호 (반드시 지킬 것)

- 디자인은 Supabase Studio를 거의 그대로 따른다. 키 컬러 #613F80, SUIT 폰트.
- **화면에 설명 문구 금지**: 부제, 안내 문장, 힌트 툴팁 없이. 단어 버튼보다 아이콘, 제목 클릭으로 이름 변경 같은 직접 조작.
- 피드백은 해당되는 모든 곳에 한 번에 적용한다. 같은 말을 두 번 하게 하지 않는다.
- 시간표에서 수업이 겹치는 건 정상이다. 막거나 빨갛게 표시하지 않는다.
- 결과는 짧게 한국어로 보고한다.
- 권한 확인 창을 싫어한다. `.claude/settings.json`에 허용 목록이 있다(Bash, Edit, Write, Supabase, Google Sheets, Artifact).

## 열린 일 / 확인 필요

- **진행 예정: 모듈화 · 거미줄 UI · 학습앱 통합** — 계획은 `docs/PLAN-modular.md`. §8 결정 확정. 원격 DB는 최소 사용, 로컬 DB로 개발 후 사용자 확인 받고 반영(§9). P0 완료 → 다음 P1. 세션 규칙은 `CLAUDE.md`, 지도는 `docs/MAP.md`.

- `PRODUCT.md`는 목업 시절 문서라 "목데이터, 실제 인증 없음" 등이 현재와 다르다. 이 HANDOFF.md가 우선.
- `academy_state` 테이블 용도.
