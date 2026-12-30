# MAP — 모듈 · 파일 · 테이블 · 라우트

현재 단계: **순서 6 진행 중**(온라인 과제 012, 문법 활동 22개: 주제 하나에 설정). 순서 5 완료. 문법 활동은 `src/apps/grammar`(활동 약속 `types.ts`, 공통 풀이 `Runner`, 활동 목록 `registry.ts`), 배정과 기록은 `src/features/learning`, 풀이 화면 `/learn`. 단어 학습(013)은 `src/features/vocab`(데이터, 단어장 `/vocab`, 단어시험 Day 선택과 진도)과 `src/apps/vocab`(`/learn/vocab?test=`). 계정과 비밀번호(014)는 `src/features/account`(원장 `/director/accounts`, 위쪽 막대 열쇠). 검색은 `src/features/search`, 이동 습관은 `entities/student/tabHabit.tsx`. `supabase.from()`은 모듈 `api.ts`와 `entities/class/base.ts`, `core/session.ts`에만. 평문 이름 예외 줄은 `{/* link-ok */}`. 계획 `docs/PLAN-modular.md` §5.0. 단어시험지는 `src/features/wordsheet`(출제, 인쇄 `/print/words`).

## src/core (완료)
| 파일 | 내용 |
|---|---|
| `supabase.ts` | 클라이언트, `loginEmail` (env `NEXT_PUBLIC_SUPABASE_URL/KEY`로 로컬 DB 전환) |
| `session.ts` | `useProfile`, `loadProfile`, `signOut`, `homeOf`, `Role` |
| `date.ts` | `iso` `parseISO` `addDays` `today` `mdLabel` `startOfWeek` `hhmm` `toMin` `fmtMin` `useNowMin` `DAY_LABEL` |
| `links.ts` | `to.student/class/teacher/room/course/term/day/bell/books`, `peekParam`, `parsePeek` |
| `term.ts` | 학기(봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2, 서울 날짜) `termIdOf` `termRange`(끝 제외) `termName` `currentTermId` `termShift` `overlapsTerm`. DB `private.term_id_of`와 같은 규칙 |
| `query.tsx` | `queryClient`, `QueryProvider`(ThemeProvider 안) |
| `changed.ts` | `changed.roster()` `.attendance()` `.timetable()` 등. 저장한 뒤 어떤 조회를 다시 읽을지 한 곳에 모은 표 |
| `drafts.ts` | `saveDraft`(바로 보냄, 실패하면 남김) `holdDraft`(보관만) `getDraft` `draftKeys` `dropDraft` `dropDrafts` `useDrafts` |
| `formDraft.ts` | `useFormDraft` 저장 버튼이 있는 추가 폼. 탭을 옮겨도 입력 유지, 보내는 동안 잠금 |
| `insertOnce.ts` | `insertOnce` 추가를 한 번만 남긴다(응답 유실, 자동 재전송 대조) |
| `fetchAll.ts` | `fetchAll` 1000행 넘는 조회, `must` 실패면 던짐 |
| `peek.ts` | `openPeek` `closePeek` 옆 패널 미리보기(`&peek=`) |
| `layer.ts` | 뒤로가기 규칙. `useLayer`(뜬 것을 뒤로가기로 하나씩 닫기, `SidePanel`은 이미 씀), `leaveLayer`(닫으면서 이동할 때 먼저), `backTo`(`BackLink`가 씀). 탭과 반 고르기는 `router.push`, 날짜와 필터는 `router.replace` |
| `db.types.ts` | 자동 생성. `Tables<"x">`만 쓴다 |

## 옮긴 모듈
| 모듈 | 내용 | 라우트 |
|---|---|---|
| `src/entities/student` | 학생 링크, 미리보기, 학생별 기록 목록 | `/s?id=&tab=` (조립 `app/s/page.tsx`) |
| `src/features/words` | 단어시험 표, 학생별 단어시험 | `/teacher/class?tab=words&test=`, `/s?tab=words` |
| `src/features/attendance` | 반 출결 | `/teacher/class?tab=attendance&date=` |
| `src/features/scores` | 성취도 평가 성적(036): 과목별 정답, 문항별 답 입력, 채점 `scoreOf`, 결과 | `/teacher/class?tab=scores&exam=` |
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
| `src/ui` | `kit.tsx`(버튼, 카드, 입력, 표 등 기본 부품) `SidePanel` `BackLink`(나온 화면으로) `Skeleton` `LoadError` `SaveFailed` `WeekGrid` `DayStrip` `pack` `tintOf` `dotOf` `weekDays` (새 공용 부품은 여기에) | |
| `app/PeekHost.tsx` | 모든 화면 위의 옆 패널 | `&peek=student:ID` |

## 화면 조립 (app/)
| 파일 | 라우트 | 내용 |
|---|---|---|
| `app/teacher/class/page.tsx` | `/teacher/class?id=&tab=` | 반 화면. 탭마다 기능 모듈을 부른다 |
| `app/teacher/page.tsx`, `app/director/page.tsx` | `/teacher`, `/director` | 홈. 블록은 `features/dashboard` |
| `app/director/classes/page.tsx` | `/director/classes` | 반 편성, 학기 선택, 다음 학기 만들기 |
| `app/calendar/page.tsx` | `/calendar?date=` | 학원 일정(`features/calendar`) |
| `app/print/handout/page.tsx` | `/print/handout?class=&month=&doc=` | 수업 계획표, 트래커, OX(`features/handout`) |
| `app/print/report/page.tsx` | `/print/report?class=&from=&to=&student=` | 월간 리포트 인쇄(`features/report`): 요약과 틀린 문항 |
| `src/apps/shell` | | `AppShell`(머리줄, 메뉴, 권한), 로고, 테마 |
| `src/apps/home` | `/student?tab=record`, `/parent` | `StudentHome`. 학생은 할 일(`Todo`)과 내 기록, 학부모는 기록만 |
| `src/features/todo` | | `useTodo`(단어, 문법, 교재 숙제를 급한 순으로), `NextUp`(끝낸 화면의 다음 활동과 홈) |
| `src/features/listening`, `src/apps/listening` | `/learn?activity=&app=listening` | 리스닝 받아쓰기(033): 회차 대본과 문항별 음원, 풀이 화면. 배정은 `features/learning` |
| `app/learn/page.tsx`, `app/activities.ts` | `/learn?tab=` | 직원 "학습" 메뉴: 모든 활동 열기, 누구에게 냈는지, 내기(반이나 학생, 035) |
| `src/features/history` | 반과 학생 "온라인 학습" 탭, `/learn?tab=history`, `/vocab?tab=history`, 학생 내 기록 | 온라인 학습 이력: 날짜별 분, 회차마다 점수와 틀린 단어(읽기만) |
| `src/features/study` | | 학습 속도와 시간(024), 남은 시간 계산 `perCard`, `StudyTime` |

## 함께 쓰는 자료
- `src/core/model.ts`: 행 타입(`ClassRow` `Student` `CalEvent` 등)과 표시 규칙(`STATUS_LABEL` `DAYS_OF` `passScore`)
- `useBase(term)` `useBaseFor(classId)`(`@entities/class`): 그 학기 반, 선생님, 교실. 선생님은 이름 찾기용 `teachers`(삭제한 선생님 포함)와 고르기용 `staff`로 나뉜다. 실패는 `AppShell`이 `useBaseRetry`로 알린다. 모든 학기의 반 이름은 `useAllClasses`
- 반 명단 `useRoster(ids)` `useClassStudents(id)`(`@entities/class`), 학생 이름 목록 `useStudentIndex`, 한 학생이 듣는 반 `useStudentClasses` `fetchStudentClasses`(`@entities/student`)
- 시간표 `useSlots(term)` `useClassSlots(ids)`(`@features/timetable`), 일정 `useEvents(from, to)`와 휴일 `fetchHolidays` `isHoliday`(`@features/calendar`), 단어 교재 `useBooks`(`@features/vocab`)
- 같은 표를 새로 조회하기 전에 위에 있는지 본다. 저장한 뒤 다른 화면 갱신은 `changed.*`

## 새 모듈
| 모듈 | 테이블 | 라우트 | 비고 |
|---|---|---|---|
| `features/bell` | bell_config, bell_config_history, bell_devices, bell_commands (읽기: rooms, timetable_slots) | `/bell` | 교실 종. 기기 통신 `supabase/functions/bell-sync`, 펌웨어 `firmware/SchoolBell`, 시험 `npm run test:bell` |

## 학기 (011)
- 반은 학기에 속한다(`classes.term_id`, `prev_class_id`). 현재 학기는 서울 날짜로 정한다. "지금 반" 조회(반 목록, 시간표, 종, 학생 홈, 학생 숙제, 단어, 선생님 홈)는 현재 학기 반만.
- `enrollments`는 반 명단 그대로(+`is_homeroom`, 학생마다 학기별 하나). 이력은 트리거가 `enrollment_history`에 남긴다. 시작 전 학기 행을 지우면 이력도 지운다.
- 학생, 학부모는 시작 전 학기 반 자료를 읽지 못한다(`my_class_ids`). 자기 배정과 이력, 담임도 같다(`started_class_ids`, 032).
- `term_next()`: 다음 학기 행, 지금 학기 반 복사(이전 반 연결), 시간표 칸 복사.
- `bell-sync`도 현재 학기 시간표만 읽는다(함수 다시 배포 필요).

## 로컬 DB
- `scripts/local-db.sh` · `scripts/local-db/` (bootstrap·gateway·seed·snapshot·fixture·gen-types)
- Windows: Git Bash에서 실행. `.local/pgsql`(Postgres 16 압축 해제)과 `.local/bin/postgrest.exe`가 필요하다. 켜져 있는 동안 `P:`가 `.local`에 연결된다(한글 경로 문제)
- 스키마 사본 `supabase/schema.sql` (bookr_*·elt_* 외부 동기화 표 제외). 마이그레이션은 `supabase/migrations/`
- 스냅샷 `.local/snapshot/*.json` (실명, 커밋 금지). 없으면 `fixture.sql` 가짜 데이터
