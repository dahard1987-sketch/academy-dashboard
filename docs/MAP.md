# MAP — 모듈 · 파일 · 테이블 · 라우트

현재 단계: **순서 1 로컬 완료** (학생 화면, 단어시험 연결). 다음: 순서 2 상담, 크레딧, 출결. 계획 `docs/PLAN-modular.md` §5.0.

## src/core (완료)
| 파일 | 내용 |
|---|---|
| `supabase.ts` | 클라이언트, `loginEmail` (env `NEXT_PUBLIC_SUPABASE_URL/KEY`로 로컬 DB 전환) |
| `session.ts` | `useProfile`, `loadProfile`, `signOut`, `homeOf`, `Role` |
| `date.ts` | `iso` `parseISO` `addDays` `today` `mdLabel` `startOfWeek` `hhmm` `toMin` `fmtMin` `useNowMin` `DAY_LABEL` |
| `links.ts` | `to.student/class/teacher/room/course/term/day`, `peekParam`, `parsePeek` |
| `query.tsx` | `queryClient`, `QueryProvider`(ThemeProvider 안), 옛 `useQuery` 래퍼 |
| `drafts.ts` | `saveDraft` `useDrafts` `dropDrafts` 저장 실패한 입력을 남기고 재시도 |
| `peek.ts` | `openPeek` `closePeek` 옆 패널 미리보기(`&peek=`) |
| `db.types.ts` | 자동 생성. `Tables<"x">`만 쓴다 |

## 옮긴 모듈
| 모듈 | 내용 | 라우트 |
|---|---|---|
| `src/entities/student` | 학생 링크, 미리보기, 학생별 기록 목록 | `/s?id=&tab=` (조립 `app/s/page.tsx`) |
| `src/features/words` | 단어시험 표, 학생별 단어시험 | `/teacher/class?tab=words&test=`, `/s?tab=words` |
| `src/ui` | `LoadError` `SaveFailed` (새 공용 부품은 여기에) | |
| `app/PeekHost.tsx` | 모든 화면 위의 옆 패널 | `&peek=student:ID` |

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

## 로컬 DB
- `scripts/local-db.sh` · `scripts/local-db/` (bootstrap·gateway·seed·snapshot·fixture·gen-types)
- 스키마 사본 `supabase/schema.sql` (bookr_*·elt_* 외부 동기화 표 제외). 마이그레이션은 `supabase/migrations/`
- 스냅샷 `.local/snapshot/*.json` (실명, 커밋 금지). 없으면 `fixture.sql` 가짜 데이터
