# MAP — 모듈 · 파일 · 테이블 · 라우트

현재 단계: **P0 완료** (기반). 다음: P1 이사. 계획 `docs/PLAN-modular.md`.

## src/core (완료)
| 파일 | 내용 |
|---|---|
| `supabase.ts` | 클라이언트, `loginEmail` (env `NEXT_PUBLIC_SUPABASE_URL/KEY`로 로컬 DB 전환) |
| `session.ts` | `useProfile`, `loadProfile`, `signOut`, `homeOf`, `Role` |
| `date.ts` | `iso` `parseISO` `addDays` `today` `mdLabel` `startOfWeek` `hhmm` `toMin` `fmtMin` `useNowMin` `DAY_LABEL` |
| `links.ts` | `to.student/class/teacher/room/course/term/day/bell`, `peekParam`, `parsePeek` |
| `query.tsx` | `queryClient`, `QueryProvider`(ThemeProvider 안), 옛 `useQuery` 래퍼 |
| `db.types.ts` | 자동 생성. `Tables<"x">`만 쓴다 |

## 현재 화면 → 옮길 곳 (P1)
| 지금 파일 | 테이블 | 라우트 | P1 목적지 |
|---|---|---|---|
| `app/teacher/class/page.tsx` | enrollments | `/teacher/class?id=&tab=` | `entities/class` (→ P2 `/c`) |
| `…/class/StudentsTab.tsx` | students, credit_events | tab=students | `entities/class` 탭 |
| `…/class/AttendanceTab.tsx` | attendance | tab=attendance | `features/attendance` |
| `…/class/LessonsTab.tsx` | lesson_items, homework_records, assessments(+_results), class_exam_periods | tab=lessons | `features/homework`, `entities/lesson` |
| `…/class/ExtraHomeworkTab.tsx` | class_homework_rules/checks, timetable_slots, word_tests, calendar_events | tab=extra | `features/extra-homework` |
| `…/class/StudentHomeworkTab.tsx` | student_homework | tab=personal | `features/student-homework` |
| `…/class/HomeworkTab.tsx` | onehour_checks, reading_logs | tab=homework | `features/onehour`, `features/reading` |
| `…/class/WordsTab.tsx` | word_tests, word_test_results | tab=words | `features/words` |
| `…/class/CreditsTab.tsx` | credit_events, credit_reasons | tab=credits | `features/credits` |
| `…/class/NotesTab.tsx` | counseling_notes, profiles | tab=notes | `features/notes` |
| `app/teacher/page.tsx` | 10개(오늘 수업 집계) | `/teacher` | 화면 껍데기 + 각 모듈 api |
| `app/teacher/schedule/page.tsx` | timetable_slots, courses | `/teacher/schedule` | `features/timetable` |
| `app/director/page.tsx` | attendance, calendar_events, enrollments, students | `/director` | 운영 개요 |
| `app/director/classes/page.tsx` | enrollments, students | `/director/classes` | 반 편성 (P4 학기) |
| `app/director/rooms/page.tsx` | timetable_slots | `/director/rooms` | `entities/room` |
| `app/calendar/page.tsx` | calendar_events | `/calendar` | `features/calendar` |
| `app/print/handout/page.tsx` + `lib/handout.ts`(374줄) + `components/print/*` | lesson_items, word_tests, timetable_slots, enrollments, calendar_events | `/print/handout?class=&month=&doc=` | `features/handout` (분할) |
| `components/StudentHome.tsx` | 13개 | `/student`, `/parent` | `entities/student` |
| `components/{AppShell,Timetable,ui/*,common}` | — | — | `src/ui` |
| `lib/data.ts` | classes, teachers, rooms (`useBase`) | — | 타입·라벨 → 각 entities, `useBase` → entities api |
| `lib/{supabase,session,useNow}.ts` | — | — | `@core` 재노출(P1에서 삭제) |

## 새 모듈
| 모듈 | 테이블 | 라우트 | 비고 |
|---|---|---|---|
| `features/bell` | bell_config, bell_config_history, bell_devices, bell_commands (읽기: rooms, timetable_slots) | `/bell` | 교실 종. 기기 통신 `supabase/functions/bell-sync`, 펌웨어 `firmware/SchoolBell`, 시험 `npm run test:bell` |

## 로컬 DB
- `scripts/local-db.sh` · `scripts/local-db/` (bootstrap·gateway·seed·snapshot·fixture·gen-types)
- 스키마 사본 `supabase/schema.sql` (bookr_*·elt_* 외부 동기화 표 제외). 마이그레이션은 `supabase/migrations/`
- 스냅샷 `.local/snapshot/*.json` (실명, 커밋 금지). 없으면 `fixture.sql` 가짜 데이터
