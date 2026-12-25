# MAP — 모듈 · 파일 · 테이블 · 라우트

현재 단계: **순서 6 진행 중**(온라인 과제 012, 문법 활동 15/15). 순서 5 완료. 문법 활동은 `src/apps/grammar`(활동 약속 `types.ts`, 공통 풀이 `Runner`, 활동 목록 `registry.ts`), 배정과 기록은 `src/features/learning`, 풀이 화면 `/learn`. 단어 학습(013)은 `src/features/vocab`(데이터, 단어장 `/vocab`, 단어시험 Day 선택과 진도)과 `src/apps/vocab`(`/learn/vocab?test=`). 계정과 비밀번호(014)는 `src/features/account`(원장 `/director/accounts`, 위쪽 막대 열쇠). 검색은 `src/features/search`, 이동 습관은 `entities/student/tabHabit.tsx`. `supabase.from()`은 모듈 `api.ts`와 `lib/data.ts`, `core/session.ts`에만. 평문 이름 예외 줄은 `{/* link-ok */}`. 계획 `docs/PLAN-modular.md` §5.0. 단어시험지는 `src/features/wordsheet`(출제, 인쇄 `/print/words`).

## src/core (완료)
| 파일 | 내용 |
|---|---|
| `supabase.ts` | 클라이언트, `loginEmail` (env `NEXT_PUBLIC_SUPABASE_URL/KEY`로 로컬 DB 전환) |
| `session.ts` | `useProfile`, `loadProfile`, `signOut`, `homeOf`, `Role` |
| `date.ts` | `iso` `parseISO` `addDays` `today` `mdLabel` `startOfWeek` `hhmm` `toMin` `fmtMin` `useNowMin` `DAY_LABEL` |
| `links.ts` | `to.student/class/teacher/room/course/term/day/bell/books`, `peekParam`, `parsePeek` |
| `term.ts` | 학기(봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2, 서울 날짜) `termIdOf` `termRange`(끝 제외) `termName` `currentTermId` `termShift` `overlapsTerm`. DB `private.term_id_of`와 같은 규칙 |
| `query.tsx` | `queryClient`, `QueryProvider`(ThemeProvider 안), 옛 `useQuery` 래퍼 |
| `drafts.ts` | `saveDraft`(바로 보냄, 실패하면 남김) `holdDraft`(보관만) `getDraft` `draftKeys` `dropDraft` `dropDrafts` `useDrafts` |
| `formDraft.ts` | `useFormDraft` 저장 버튼이 있는 추가 폼. 탭을 옮겨도 입력 유지, 보내는 동안 잠금 |
| `insertOnce.ts` | `insertOnce` 추가를 한 번만 남긴다(응답 유실, 자동 재전송 대조) |
| `fetchAll.ts` | `fetchAll` 1000행 넘는 조회, `must` 실패면 던짐 |
| `peek.ts` | `openPeek` `closePeek` 옆 패널 미리보기(`&peek=`) |
| `db.types.ts` | 자동 생성. `Tables<"x">`만 쓴다 |

## 옮긴 모듈
| 모듈 | 내용 | 라우트 |
|---|---|---|
| `src/entities/student` | 학생 링크, 미리보기, 학생별 기록 목록 | `/s?id=&tab=` (조립 `app/s/page.tsx`) |
| `src/features/words` | 단어시험 표, 학생별 단어시험 | `/teacher/class?tab=words&test=`, `/s?tab=words` |
| `src/features/attendance` | 반 출결 | `/teacher/class?tab=attendance&date=` |
| `src/features/credits` | 반 크레딧, 잔액 | `/teacher/class?tab=credits` |
| `src/features/lessons` | 반 LP, 내신 대비 기간, 평가 | `/teacher/class?tab=lessons&lesson=` (숙제 확인 패널은 `LessonsTab.tsx`에서 조립) |
| `src/features/onehour`, `src/features/reading` | 원아워 체크와 완료율, 독서 누적 권수 | `tab=homework`, `tab=homework&section=reading` |
| `src/features/homework` | 교재 숙제 확인, 반 숙제, 개별 숙제, 학생용 목록, OX 인쇄 | `tab=lessons&lesson=`, `tab=extra&date=`, `tab=personal`, `/s?tab=homework`, `/student`, `/parent` |
| `src/features/notes` | 상담 기록, 연락처 | `/teacher/class?tab=notes`, `/s?tab=notes` |
| `src/features/timetable` | 시간표 편집, 강의실 점유, 선생님이나 교실 하나의 주간 시간표 | `/teacher/schedule?teacher=&class=&room=`, `/director/rooms`, `/t`, `/r` |
| `src/entities/teacher`, `src/entities/room` | `TeacherLink` `RoomLink`(바로 화면 이동), 기본 정보 | `/t?id=` (`app/t/page.tsx`), `/r?id=` (`app/r/page.tsx`) |
| `src/entities/class` | `ClassPeek`, `ClassLink`, `TermPicker`, `ClassTermNav`(학기, 이전, 다음 반, 교재), `useTerms`, `createNextTerm` | |
| `src/features/roster` | 반 명단 바꾸기, 새 학기 편성(`Placement`) | `/director/classes` |
| `src/features/textbooks` | 교재 사용 이력(반, 옛 반 이름, 개인) | `/books?term=&class=&student=&teacher=` |
| `src/ui` | `LoadError` `SaveFailed` `WeekGrid` `DayStrip` `pack` `tintOf` `dotOf` `weekDays` (새 공용 부품은 여기에) | |
| `app/PeekHost.tsx` | 모든 화면 위의 옆 패널 | `&peek=student:ID` |

## 현재 화면 → 옮길 곳 (P1)
| 지금 파일 | 테이블 | 라우트 | P1 목적지 |
|---|---|---|---|
| `app/teacher/class/page.tsx` | enrollments | `/teacher/class?id=&tab=` | `entities/class` (→ P2 `/c`) |
| `…/class/StudentsTab.tsx` | students, credit_events | tab=students | `entities/class` 탭 |
| `app/teacher/page.tsx` | 10개(오늘 수업 집계) | `/teacher` | 화면 껍데기 + 각 모듈 api |
| `app/director/page.tsx` | attendance, calendar_events, enrollments, students | `/director` | 운영 개요 |
| `app/director/classes/page.tsx` | (`features/roster`) | `/director/classes` | 반 편성, 학기 선택, 다음 학기 만들기 |
| `app/calendar/page.tsx` | calendar_events | `/calendar` | `features/calendar` |
| `app/print/handout/page.tsx` + `lib/handout.ts`(374줄) + `components/print/*` | lesson_items, word_tests, timetable_slots, enrollments, calendar_events | `/print/handout?class=&month=&doc=` | `features/handout` (분할) |
| `components/StudentHome.tsx` | 7개 | `/student`, `/parent` | `entities/student` |
| `components/{AppShell,ui/*,common}` | — | — | `src/ui` |
| `lib/data.ts` | classes, teachers, rooms (`useBase(term)` 그 학기 반만, `useBaseFor(classId)`) | — | 타입·라벨 → 각 entities, `useBase` → entities api |
| `lib/{supabase,session,useNow}.ts` | — | — | `@core` 재노출(P1에서 삭제) |

## 새 모듈
| 모듈 | 테이블 | 라우트 | 비고 |
|---|---|---|---|
| `features/bell` | bell_config, bell_config_history, bell_devices, bell_commands (읽기: rooms, timetable_slots) | `/bell` | 교실 종. 기기 통신 `supabase/functions/bell-sync`, 펌웨어 `firmware/SchoolBell`, 시험 `npm run test:bell` |

## 학기 (011)
- 반은 학기에 속한다(`classes.term_id`, `prev_class_id`). 현재 학기는 서울 날짜로 정한다. "지금 반" 조회(반 목록, 시간표, 종, 학생 홈, 학생 숙제, 단어, 선생님 홈)는 현재 학기 반만.
- `enrollments`는 반 명단 그대로(+`is_homeroom`, 학생마다 학기별 하나). 이력은 트리거가 `enrollment_history`에 남긴다. 시작 전 학기 행을 지우면 이력도 지운다.
- 학생, 학부모는 시작 전 학기 반 자료를 읽지 못한다(`my_class_ids`).
- `term_next()`: 다음 학기 행, 지금 학기 반 복사(이전 반 연결), 시간표 칸 복사.
- `bell-sync`도 현재 학기 시간표만 읽는다(함수 다시 배포 필요).

## 로컬 DB
- `scripts/local-db.sh` · `scripts/local-db/` (bootstrap·gateway·seed·snapshot·fixture·gen-types)
- Windows: Git Bash에서 실행. `.local/pgsql`(Postgres 16 압축 해제)과 `.local/bin/postgrest.exe`가 필요하다. 켜져 있는 동안 `P:`가 `.local`에 연결된다(한글 경로 문제)
- 스키마 사본 `supabase/schema.sql` (bookr_*·elt_* 외부 동기화 표 제외). 마이그레이션은 `supabase/migrations/`
- 스냅샷 `.local/snapshot/*.json` (실명, 커밋 금지). 없으면 `fixture.sql` 가짜 데이터
