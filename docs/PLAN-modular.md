# M-Pick 모듈화 · 거미줄 UI · 학습앱 통합 계획

작성: 2026-12-10 · 상태: 계획(구현 전) · 기준 커밋 `5cad12f`

## 0. 목표

1. **거미줄 UI** — 화면의 모든 이름(학생·반·선생님·교실·교재·날짜·시험·숙제)은 누르면 그 대상의 화면으로 간다. 학생 → 학기별 수강 반 → 반 → 학생 … 끝없이 이어진다.
2. **통합 플랫폼** — GPT/Claude로 만든 학습 사이트·웹앱을 이 사이트 안으로 모은다. 같은 로그인, 같은 학생 기록.
3. **토큰 절약형 구조** — 한 작업에 파일 1~3개만 읽으면 되도록 쪼갠다. 지도(MAP) 한 장 + 해당 모듈만 읽고 일한다.

## 1. 현재 상태 진단

| 항목 | 현재 | 문제 |
|---|---|---|
| 코드량 | 4.4k줄, 41파일 | 작지만 화면 파일이 조회·로직·UI를 다 가짐 |
| 데이터 조회 | `supabase.from()` 직접 호출 약 100곳, 18개 파일 | 같은 쿼리가 화면마다 중복(`timetable_slots` 7곳, `enrollments` 6곳). 캐시 없음 → 링크로 이동할 때마다 재조회 |
| 타입 | `lib/data.ts`에 손으로 쓴 타입 | DB와 어긋나도 모름 |
| 링크 | 화면 전체에 `Link`/`href` 15개 | 이름 표시 68곳이 거의 전부 평문 |
| 엔터티 화면 | 반(`/teacher/class`)만 있음 | 학생·선생님·교실·교재·날짜 화면 없음 |
| 학기 | DB에 개념 없음. `enrollments(class_id, student_id)`뿐 | "학기별 수강 반" 불가. 반 편성의 `move`가 `update`라 이동 이력이 사라짐 |
| 인수인계 | HANDOFF.md 하나 | 매 세션 전체를 읽어야 함. CLAUDE.md 없음 |
| 검증 | 매번 손으로 Playwright 작성 | 세션마다 같은 스크립트를 다시 만드느라 토큰 소모 |

규모(DB): 반 22, 학생 111, 선생님 6, 교재 73, lesson_items 467.

## 2. 목표 구조

```
app/                    ← 라우트 껍데기만 (각 파일 10줄 내외: AppShell + 모듈 화면 하나)
src/
  core/                 ← 모든 모듈이 쓰는 바닥. 여기만 서로 몰라도 됨
    supabase.ts         클라이언트, loginEmail
    session.ts          useProfile, 역할
    query.ts            QueryClient, 공용 훅
    date.ts             iso, addDays, mdLabel …
    db.types.ts         Supabase에서 자동 생성 (손대지 않음)
    links.ts            ★ 모든 URL을 만드는 단 하나의 곳
  ui/                   ← 디자인 시스템 (현 components/ui + AppShell + Timetable)
  entities/             ← "명사". 각 폴더 = 한 대상
    student/  class/  teacher/  room/  course/  term/  day/  word-test/  lesson/
      index.ts          공개 API (다른 모듈은 이것만 import)
      api.ts            조회·저장 함수 + query key
      Link.tsx          <StudentLink id/> 이름 + 링크 + 미리보기
      Peek.tsx          옆 패널 미리보기
      Page.tsx          전체 화면
      MODULE.md         10~20줄: 역할, 공개 API, 쓰는 테이블, 라우트
  features/             ← "동사". 엔터티 화면 안에 꽂히는 기능 블록
    attendance/  homework/  extra-homework/  student-homework/  onehour/
    words/  credits/  notes/  handout/  timetable/  reading/  calendar/
      (같은 규칙: index.ts, api.ts, 컴포넌트, MODULE.md)
  apps/                 ← 통합할 학습 앱 (§6)
    registry.ts
    <slug>/manifest.ts …
docs/
  MAP.md                ★ 모듈 → 파일 → 테이블 → 라우트 지도 (한 장)
  PLAN-modular.md       이 문서
CLAUDE.md               ★ 매 세션 자동으로 읽히는 규칙 요약 (HANDOFF 핵심 30줄)
scripts/
  smoke.mjs             역할별 로그인 → 모든 라우트 방문 → 스크린샷 + 콘솔 에러
  check-links.mjs       평문 이름 표시 탐지 (§4.1)
  check-imports.mjs     모듈 경계 위반 탐지
```

### 의존 방향 (한 방향만)

```
app → features / entities → ui → core
features → entities (Link, api)        ✔
entities → features                    ✘  (엔터티 화면이 기능 블록을 꽂을 땐 slot 등록 방식, §3.3)
모듈 내부 파일 직접 import              ✘  (index.ts만)
```

`check-imports.mjs`가 위반을 빌드 전에 잡는다(ESLint 미도입 상태라 스크립트 30줄로 해결).

### 토큰 절약 규칙

- **CLAUDE.md**: 규칙·명령·금지사항만. 세션 시작 시 자동 로드되므로 HANDOFF를 통째로 읽을 필요가 없어진다.
- **MAP.md**: "출결을 고치려면 `features/attendance/`, 테이블 `attendance`, 라우트 `/c?tab=attendance`" 식의 표. 이것 + 해당 모듈만 읽는다.
- **MODULE.md**: 모듈마다 20줄 이하. 공개 API 시그니처만.
- **파일 상한 250줄**. 넘으면 쪼갠다(지금 `lib/handout.ts` 374줄 → `features/handout/{model,lesson-text,homework-text}.ts`).
- **자동 생성 타입**: `db.types.ts`는 읽지 않는다. 필요한 타입은 `entities/*/index.ts`에서 `Tables<"students">`로 재노출.
- **검증 스크립트 재사용**: `node scripts/smoke.mjs --role teacher --route /c?id=…` 한 줄로 끝. 매 세션 Playwright 코드 작성 금지.

## 3. 거미줄 UI 설계

### 3.1 엔터티와 라우트

정적 export(GitHub Pages)라 동적 경로(`/s/[id]`)는 못 쓴다 → 짧은 쿼리 경로로 통일.

| 엔터티 | 라우트 | 화면 구성 (탭) | 보는 역할 |
|---|---|---|---|
| 학생 | `/s?id=` | 개요 · 학기별 수강 반 · 출결 · 숙제 · 단어시험 · 크레딧 · 독서 · 상담 · 학습앱 기록 | 직원 전부 / 학생·학부모는 본인·자녀만 |
| 반 | `/c?id=&term=&tab=` | 현 반 화면 탭 그대로 + 시간표 + 지난 학기 | 직원 |
| 선생님 | `/t?id=` | 시간표 · 담임 반 · 담당 수업 | 직원 |
| 교실 | `/r?id=` | 주간 점유 · 그 방을 쓰는 반 | 직원 |
| 교재/과목 | `/course?id=` | 쓰는 반 · 진도 위치 목록 | 직원 |
| 학기 | `/term?id=` | 반 목록 · 반별 인원 · 편성 | 직원 |
| 날짜 | `/d?date=` | 그날 수업 · 출결 · 숙제 마감 · 시험 · 학원 일정 | 모두(역할별 범위) |
| 단어시험 | `/c?id=&tab=words&test=` | 반 화면 안 특정 시험 열기 | 직원 |

기존 경로(`/teacher/class?id=` 등)는 새 경로로 `router.replace` 하는 껍데기로 남겨 북마크를 살린다.

### 3.2 링크 규칙 (`core/links.ts` + `entities/*/Link.tsx`)

```ts
// core/links.ts — URL 문자열을 만드는 유일한 곳
export const to = {
  student: (id: string, tab?: StudentTab) => …,
  class: (id: string, o?: { term?: string; tab?: ClassTab; test?: number }) => …,
  teacher: (id: string) => …, room: (id: string) => …, course: (id: number) => …,
  term: (id: string) => …, day: (date: string) => …,
};
```

- 화면에 엔터티 이름을 찍을 때는 **반드시** `<StudentLink id />`, `<ClassLink id />`, `<TeacherLink id />`, `<RoomLink id />`, `<CourseLink id />`, `<DayLink date />`를 쓴다. 이름 조회·표기(`studentName`, `teacherLabel`, `roomLabel`)까지 이 컴포넌트가 맡는다.
- 클릭 동작 하나로 통일:
  - 클릭 → **옆 패널 미리보기(Peek)**. URL에 `&peek=student:S123` 추가 → 뒤로가기로 닫힘, 공유 가능.
  - 패널 제목 클릭 / Ctrl·Cmd+클릭 → 전체 화면 이동.
  - 패널 안 링크 → 패널이 스택으로 쌓임(최대 3, 빵부스러기로 되돌아감).
- 권한 없는 대상(학생 계정에서 다른 학생 등)은 같은 컴포넌트가 평문으로 렌더 — 화면 코드에서 역할 분기 불필요.
- 설명 문구 금지 규칙 유지: 미리보기는 툴팁 문장이 아니라 데이터(사진 없는 아바타, 반, 최근 출결 점 5개 등)만.

### 3.3 연결 지도 (무엇이 어디로)

| 여기서 보이는 것 | 누르면 |
|---|---|
| 반 → 학생 이름 | 학생 |
| 반 → 담임·수업 선생님 | 선생님 |
| 반 → 교실 배지 | 교실 |
| 반 → 진도의 교재명/위치 | 교재 (해당 위치로 스크롤) |
| 반 → 날짜 머리 | 날짜 |
| 학생 → 학기별 수강 반 | 반(그 학기) |
| 학생 → 출결 칸, 숙제 칸, 시험 점수 | 반의 해당 탭 · 해당 날짜/시험 |
| 학생 → 크레딧 사유 | 반 크레딧 탭 |
| 선생님 → 시간표 블록 | 반 |
| 교실 → 점유 블록 | 반 · 선생님 |
| 시간표(어디든) → 블록 | 반, 블록 안 선생님/교실 각각 |
| 날짜 → 수업 | 반, 시험 → 반 단어시험 탭 |
| 학원 일정 → 날짜 | 날짜 |
| 운영 개요 숫자(인원·결석 등) | 해당 목록이 걸러진 화면 |
| 상단 경로(breadcrumb) | 각 단계 |
| 학습앱 기록 | 앱(그 학생·그 활동으로) |

엔터티 화면이 기능 블록을 꽂는 방식(역의존 방지):

```ts
// entities/student/tabs.ts — 엔터티는 슬롯만 정의
// features/attendance/index.ts 에서 registerStudentTab({ key:"attendance", label:"출결", Component })
```

### 3.4 전역 이동 장치

- **Cmd/Ctrl+K 검색**: 학생(한글·영문)·반·선생님·교실·교재·날짜("12/15")를 한 칸에서. 엔터티 `api.ts`의 `search()`를 모아 씀. 기준 데이터(반·선생님·교실·학생 111명)는 첫 로드에 캐시하므로 즉시 반응.
- **최근 본 항목**: 사이드바 하단, localStorage 8개.
- **역링크**: 엔터티 화면 하단에 "여기를 가리키는 것" 대신 아이콘 행(반 n · 시험 n · 앱 기록 n)만.

### 3.5 데이터 캐시

`@tanstack/react-query` 도입(의존성 1개 추가). 이유: 링크로 학생↔반을 오가면 같은 데이터를 수십 번 다시 읽게 됨. query key를 엔터티 기준(`["student", id]`, `["class", id, "attendance", month]`)으로 맞추면 저장 시 관련 화면이 함께 갱신된다. 현 `useQuery`/`useBase`는 같은 이름의 얇은 래퍼로 바꿔 화면 코드 수정을 최소화.

## 4. 학기(Term) 도입 — DB 변경

현재 학기 개념이 없어 "학생 → 학기별 수강 반"이 불가능하다.

```sql
create table terms (id text primary key, name text not null, start_date date not null, end_date date not null, sort int);
alter table classes add column term_id text references terms(id);      -- 반은 학기 소속
alter table enrollments add column term_id text references terms(id),   -- 수강 이력
  add column start_date date, add column end_date date;                 -- 학기 중 반 이동
-- PK: (class_id, student_id, term_id)
```

- 반 이동은 `update` 대신 **기존 행 end_date 기록 + 새 행 insert** → 이력 보존. 반 편성 화면 `move` 수정.
- 지금 데이터는 전부 "현재 학기" 하나로 채운다.
- RLS: 기존 enrollments 정책 그대로 + terms는 로그인 사용자 읽기.
- **확정**: 학기마다 반을 새로 만든다. 새 학기 반 편성 시 기존 반 학생은 (1) 같은 계열 새 반으로 이어가기 또는 (2) 승급·이동 중 하나. 편성 화면은 이전 학기 반별로 학생을 보여주고 '이어가기/승급·이동' 두 동작만 둔다. 새 반에 `classes.prev_class_id`(이어지는 반)를 두어 반 화면에서 이전·다음 학기 반으로 링크.
- **학기 단위 확정**: 3개월. 봄 3–5월, 여름 6–8월, 가을 9–11월, 겨울 12–2월(연도 넘어감, id는 시작 연도 기준 예 `2026-winter`). 현재 데이터는 `2026-winter`(2026-12 ~ 2027-02)로 채운다.

### 4.1 링크 누락 탐지

`scripts/check-links.mjs`: `.tsx`에서 `{s.name_ko}`, `{cls.name}`, `{t.name}`, `room_id}` 같은 평문 표시를 grep해 목록 출력(현재 68곳). 엔터티 `Link.tsx`·인쇄물(`features/handout`)은 예외. 0이 될 때까지 단계별로 줄인다.

## 5. 단계별 실행 계획

### 5.0 실행 순서 변경 (2026-12-16 확정, 아래 P1부터 P5 표보다 우선)

전체를 먼저 옮기고 같은 파일을 다시 여는 대신, **기능 하나를 열었을 때 이사, 저장 오류 처리, 링크 연결을 한 번에 끝낸다.** 순서 하나 = 새 세션 하나.

| 순서 | 내용 | DB 변경 | 상태 |
|---|---|---|---|
| 1 | 공통 저장 실패 처리, 학생 화면 `/s`와 `StudentLink`, 옆 패널, 단어시험 연결 | 없음 | 완료, 배포 |
| 2 | 상담, 크레딧, 출결 (삭제 확인, 날짜를 바꿔도 출결 초안 유지, 학생 홈의 크레딧 사유) | 없음 | 완료, 배포 |
| 3-1 | 교재, 반, 개별 숙제의 선생님 화면과 학생, 학부모 화면, 홈 할 일에서 해당 숙제와 시험으로 바로 가기, 휴일 공개 | 있음(`009`, 권한 한 줄) | 완료, 배포 |
| 3-2 | 원아워, 독서, 홈 할 일 이사와 집계 | 없음 | 완료, 배포 |
| 4 | 시간표, 교실 `/r`, 선생님 `/t`, 같은 교실 동시 사용 | 있음(`010`, 제약 삭제와 `created_at`) | 완료, 배포 |
| 4-1 | 학기(§4)와 교재 사용 이력 (6에서 학기를 당겨 옴) | 있음(`011`) | 완료 |
| 5 | 이동 습관 제안, 통합 검색, 반을 바꿔도 탭 유지, 반 편성 저장, 남은 평문 이름 | 없음 | 완료 (날짜 검색, 최근 본 항목, 역링크는 뺌) |
| 6 | 학습 앱(§6). Quick Tap 푸른 계열 문법 활동 15개를 `src/apps/grammar`로 네이티브 이식(iframe, 별도 저장소 없음), 배정과 기록 `features/learning`(012) | 있음(`012`) | 진행 중: 문법 활동 15개 이식 완료, 배포 대기 |

각 기능을 끝낼 때의 기준: `supabase.from()`은 그 모듈 `api.ts`에만, 저장 실패가 그 자리에 보이고 입력이 남음, 조회 실패와 "없음"이 구분됨, 학생 이름은 `StudentLink`.

**결정 사항**
- 반 숙제는 그 반 학생과 학부모에게만 보인다. 저장소의 RLS(`my_class`)는 이미 그렇게 되어 있다. 학부모는 모든 자녀의 반을 읽을 수 있으므로 화면에서 고른 자녀의 현재 반으로 한 번 더 좁힌다.
- 휴일은 모두에게 보인다. `audience`가 직원 전용이어도 `kind = holiday`면 학생과 학부모가 읽는다(`009_public_holidays.sql`, 실제 DB 적용은 따로 승인받는다). 유인물도 같은 기준이다.
- 반 숙제 날짜는 선생님과 학생 화면이 같은 함수로 계산한다. 휴일에는 어떤 숙제도 걸리지 않는다. 계산에서 빠진 날도 체크 기록이 있으면 보인다.
- 학생과 학부모의 숙제는 교재, 반, 개별을 날짜순 한 목록으로, 앞뒤 14일. 안 끝난 개별 숙제는 날짜와 관계없이 보인다. 기록이 없는 지난 숙제는 "확인 전"이고 "마감 지남"은 개별 숙제에만 쓴다. 학생이 반에 들어온 날을 DB가 모르기 때문이다. 보기만 하고 제출이나 완료 조작은 없다.
- 기록 수는 지금 반에 있는 학생만 센다. 1000행이 넘을 수 있는 조회는 `fetchAll`로 끝까지 받는다.
- 순서 3-2: 독서는 권수가 같아도 오늘 기록이 없으면 저장할 수 있게 하고, 금요일 집계는 당일 기록이 있는 학생 수로 센다. 할 일 조회 실패는 "밀린 기록 없음"과 구분하고, 기록 조회는 `fetchAll`로 끝까지 받는다. 모듈은 `features/onehour`, `features/reading`, 할 일은 `features/dashboard`. 독서 할 일 링크는 `section=reading`. 이번 주 증가는 월요일 직전 기록 기준이고 그런 기록이 없으면 "-". 원아워는 기록한 적 없는 칸을 "-"로 둔다. 휴일에는 출결, 금요일 확인, 마감일이 휴일인 교재 숙제를 할 일에 띄우지 않는다.
- 같은 교실을 같은 시간에 두 반이 쓰는 경우가 있다. 순서 4에서 `no_room_overlap` 제약과 시간표의 저장 전 겹침 검사를 없애고, 강의실 점유 화면은 겹친 반을 나란히 보이며 점유율은 겹친 시간을 한 번만 센다.
- 순서 4: 선생님, 교실 이름(`TeacherLink`, `RoomLink`)은 옆 패널 없이 바로 `/t`, `/r`로 간다(§3.2 예외). 시간표 칸의 반 미리보기(`ClassPeek`) 안 이름도 같다. 시간표 화면의 선생님, 반, 교실 필터는 그대로 둔다. 수업 수정은 바뀐 칸만 보내고 마지막 저장이 이긴다. 토요일 수업이 있으면 토요일 열을 보인다.
- 저장 버튼이 있는 화면은 `holdDraft`로 입력을 남기고, 고친 행만 보낸다. 다른 사람이 먼저 고친 행은 덮지 않고 그 줄에 현재 값을 보인다(출결).
- 연결이 끊기면 브라우저가 같은 추가 요청을 스스로 다시 보낼 수 있다. 추가(insert)는 `created_at`을 먼저 정해 보내고, 저장 뒤 같은 제출의 중복 행을 지운다(크레딧, 상담, 숙제). 새로 만드는 추가는 `@core`의 `insertOnce`와 `useFormDraft`를 쓴다.
- 이동 습관 제안: 학생 화면을 열고 5초 안에 같은 탭으로 옮기는 일이 3번 이어지면 그 탭으로 바로 열지 묻는다. 거절하면 같은 제안은 다시 하지 않고, 승인 뒤에도 되돌릴 수 있다. 탭을 지정한 링크에는 적용하지 않는다. 그 브라우저에만 탭 이름과 횟수를 남기고 학생 정보는 남기지 않는다.

- 학기(4-1): enrollments는 명단 그대로 두고 이력은 트리거로(`enrollment_history`, timestamptz, A에서 B, 다시 A도 남음). 계획 §4의 enrollments에 term_id, 기간을 넣는 안은 쓰지 않았다. 현재 학기는 서울 날짜, 시작 전 학기 반 자료는 학생, 학부모가 못 읽는다. 담임은 `enrollments.is_homeroom`(학생마다 학기별 하나). 교재는 카탈로그 없이 `textbook_uses` 한 표(반, 옛 반 이름, 개인), 직원만. 반 삭제 막기, 자료별 날짜 RLS, 인쇄 명단 월별 대조, 교재 카탈로그는 미룸.

### 5.0.1 순서 7: 단어시험지, 리스닝 흡수 (2026-12-26 합의, 화면 다듬기 전)

외부 사이트 두 개(단어시험지 voca-test, 받아쓰기 m-pick-dictation)를 포털 모듈로 옮기고 원래 저장소는 없앤다.

| 단계 | 내용 | DB |
|---|---|---|
| 7-1 | 단어 카드 확장: `vocab_cards`에 교재 번호, 품사별 뜻, 예문(굵은 표시), 관련어. voca-test `data.json`을 (교재, Day, 번호)로 기존 카드에 대응, 카드 ID 보존 | 있음(015) |
| 7-2 | 반 단어시험 탭에서 시험지 생성과 인쇄(30문항 + 예문 10, 재시험지, 답안지). `textbook_uses.vocab_book_id`로 시험일 기준 그 반의 단어 교재. 레벨과 교재는 출제 화면에서 확인, 변경. `word_test_sheets(test_id, code, kind, sheet jsonb)` 직원 RLS. 생성 로직은 voca-test를 TS로 옮기고 고정 입력으로 기존 결과와 대조 (로컬 완료: 016, `features/wordsheet`, `/print/words?test=`, 120가지 입력 대조 일치) | 있음 |
| 7-3 | `/vocab` 첫 화면 = 다가오는 단어시험 허브(반, 교재, 날짜, Day, 학습 진도, 인쇄로 가기). 카드 검색과 편집은 두 번째 탭 (로컬 완료: `TestHub`, `vocab_upcoming`, 교재 이력에 단어장 칸) | 없음 |
| 7-4 | 학생 `SetView`: 시험까지 남은 날, 남은 단어 수, 이어 하기 또는 바로 시작이 먼저. 단어 목록은 접기. 학습 모드에 '예문 빈칸 쓰기'(시험지의 예문 문항처럼 예문에 맞는 단어 쓰기) 추가 (로컬 완료: 형태 다른 답은 한 번 더 고치기, 해커스 예문 1200개는 새로 씀). 듣기 모드와 학습 부채(017), 퀴즐렛 구조 화면으로 다시 그림 | 015 모드 허용, 017 |
| 7-5 | 리스닝 `src/apps/listening`: `listening_sets(교재, 회차, 버전, script jsonb, 음원 경로)` RLS, 음원 비공개 Storage와 서명 URL. 1회분 먼저 옮겨 한 반에서 전송량 측정 뒤 문항별 분할 여부 결정 (로컬 68회 완료: 033, 문항별 mp3, 단어 시간 원본과 일치. 운영 음원은 Cloudflare R2와 Worker) | 있음 |
| 7-6 | 리스닝 숙제: `learning_assignments.app = 'listening'`, 세트와 발행 버전(`content_version`) 고정, config 검사 조정 | 있음 |
| 7-7 | 옛 저장소 정리. 옛 시험지는 일괄 이관 안 함. 옛 사이트와 옛 Supabase 프로젝트는 2027-02 학기 끝까지 재출력용으로 둔다 | 없음 |

사실: voca-test는 천일문 VOCA 중등 필수 1000단어(포털에 같은 교재 40 Day 1000장 있음), 반과 시험 일정이 코드에 박혀 있고 별도 Supabase 프로젝트에 코드 단위로 저장. 받아쓰기는 능률 20회, 비상 Level 1, 2 각 24회, 회마다 단어별 시간과 빈칸, mp3 base64(회당 약 10MB, 합계 약 600MB). Supabase 무료: 저장 1GB, egress 5GB/월. 해커스 고등 예문은 사용자가 곧 입력 예정(그 전까지 해커스 시험지는 단어 문항만).

### 5.1 처음 계획 (참고)

각 단계 = 새 세션 1개. 단계가 끝날 때마다: `tsc` → `build` → `smoke.mjs` → main push → 배포 확인 → HANDOFF 갱신. **화면이 바뀌지 않는 단계(P0·P1)는 smoke 스크린샷이 이전과 같아야 통과.**

| 단계 | 내용 | 화면 변화 | 예상 규모 |
|---|---|---|---|
| **P0 기반** | 로컬 DB 환경(§9) + 스냅샷, CLAUDE.md, docs/MAP.md, `scripts/smoke.mjs`, `scripts/check-*.mjs`, `db.types.ts` 생성, react-query 도입, `src/core` 분리(supabase·session·date·links) | 없음 | 중 |
| **P1 이사** | `components/`·`lib/`·`app/teacher/class/*Tab`을 `src/ui`, `src/entities`, `src/features`로 이동. 직접 `supabase.from()` → 각 모듈 `api.ts`. `lib/handout.ts` 분할. app/ 라우트는 껍데기로 | 없음 | 대 (기계적, 모듈별로 나눠 커밋) |
| **P2 엔터티 화면** | `/s`, `/t`, `/r`, `/course`, `/d` 화면 + 각 `Link`/`Peek`. 반 화면 `/c`로 이전(옛 경로 리다이렉트) | 새 화면 | 대 |
| **P3 거미줄 연결** | 68곳 평문 → Link 컴포넌트. 시간표 블록·운영 개요 숫자·날짜 머리 링크화. Cmd+K, 최근 본 항목. `check-links` 0 | 전체 | 중 |
| **P4 학기** | §4 마이그레이션, 학생 화면 "학기별 수강 반", 반 화면 학기 선택, 반 편성 이력 보존 | 학생·반·반 편성 | 중 |
| **P5 UI 재디자인** | 모듈 단위로 화면 다듬기(모듈 하나 = 커밋 하나). Supabase Studio 톤·#613F80·SUIT·설명 문구 금지 유지 | 전체 | 모듈당 소 |
| **P6 학습앱 셸** | §6 레지스트리·iframe 브리지·`learning_events` 테이블, 첫 앱 1개 통합 | 앱 메뉴 | 중 |
| **P7~ 앱 이식** | 앱 1개 = 세션 1개 | 앱별 | 앱당 소~중 |

P1은 순서가 중요: `core` → `ui` → 엔터티(class, student, teacher, room, course) → 기능(attendance → homework 3종 → onehour/reading → words → credits → notes → timetable → calendar → handout). 모듈 하나 옮길 때마다 tsc + build 후 커밋 → 어디서 깨졌는지 바로 안다.

## 6. 학습 사이트·웹앱 통합

### 6.1 앱 유형별 방식

| 유형 | 예 | 통합 방식 |
|---|---|---|
| A. 단일 HTML/JS (Claude 아티팩트, GPT 캔버스 결과물) | 단어 퀴즈, 플래시카드 | `public/apps/<slug>/` 정적 파일 그대로 + `/app?slug=` 안 iframe. 같은 출처라 빠름 |
| B. React/Next 컴포넌트 | 조금 큰 연습 도구 | `src/apps/<slug>/`로 이식해 네이티브 모듈화 (엔터티 Link·ui 재사용) |
| C. 자체 서버·DB가 있는 앱 | 외부 호스팅 서비스 | 외부 URL iframe 또는 링크 + 결과는 동기화 계정(현 bookr-sync 방식)으로 수집 |

처음엔 전부 A/C로 빨리 붙이고, 많이 쓰는 앱만 B로 옮긴다.

### 6.2 앱 레지스트리

```ts
// src/apps/<slug>/manifest.ts
export default {
  slug: "word-quiz", title: "Word Quiz", icon: "Spell",
  roles: ["student", "teacher", "director"],
  kind: "static" | "native" | "external",
  entry: "/apps/word-quiz/index.html",
  links: { student: true, class: true },   // 학생·반 화면에 기록 탭/아이콘 노출
} satisfies AppManifest;
```

`registry.ts`가 manifest를 모아 사이드바 "학습" 그룹과 학생·반 화면의 앱 기록 탭을 자동 생성. 앱 추가 = 폴더 하나 + manifest 한 개.

### 6.3 브리지 (iframe ↔ 대시보드)

- 대시보드 → 앱: `postMessage({type:"mpick:init", role, student:{id,name_en,grade}, classId, theme})`
- 앱 → 대시보드: `postMessage({type:"mpick:event", kind:"quiz_done", score, max, payload})` → 대시보드가 Supabase에 저장
- 앱은 Supabase 키·세션을 직접 다루지 않는다(기존 앱 코드 수정 최소: `mpick-bridge.js` 한 줄 추가).
- 공용 기록 테이블:

```sql
create table learning_events (
  id bigint generated always as identity primary key,
  student_id text references students(id), app text not null, kind text not null,
  score numeric, max_score numeric, payload jsonb, class_id text, created_at timestamptz default now()
);
-- RLS: 학생 본인 insert/select, 학부모 자녀 select, 직원 전체 select
```

학생 화면 "학습앱" 탭, 반 화면 앱별 집계, 날짜 화면 그날 활동이 이 테이블 하나로 연결된다 → 앱도 거미줄의 일부.

### 6.4 주의

- 저장소가 **공개**라 `public/apps/`에 올린 앱 코드·콘텐츠는 누구나 볼 수 있다. 학생 데이터는 앱에 넣지 않고 브리지로만 받는다.
- 앱이 많아져 빌드가 무거워지면 앱을 별도 저장소/별도 Pages로 빼고 external로 붙인다(모노레포 분리는 그때 결정).

## 7. 검증·완료 기준

- 각 단계: `npx tsc --noEmit` · `npm run build` · `node scripts/check-imports.mjs` · `node scripts/smoke.mjs`(역할 4종 × 전 라우트, 콘솔 에러 0) · 실제 사이트 재확인.
- P3 완료: `check-links` 0건, 어떤 엔터티 화면에서도 3클릭 안에 학생↔반↔선생님↔교실↔날짜 왕복.
- P4 완료: 반 이동 후 학생 화면에 이전 반·새 반이 학기 기록으로 모두 보임.
- P6 완료: 학생 계정으로 앱 실행 → 기록이 학생 화면·반 화면·날짜 화면에 나타남. 학부모 계정에서 자녀 기록만 보임.

## 8. 결정 사항 (2026-12-10 확정)

1. 학기마다 반을 새로 만든다. 기존 학생은 이어가기 또는 승급·이동 (§4).
2. 3개월 학기: 봄 3–5 / 여름 6–8 / 가을 9–11 / 겨울 12–2.
3. 통합 앱은 많고 계속 늘어난다 → 앱 추가가 "폴더 1개 + manifest 1개"로 끝나야 하고, 코어 코드 수정이 0이어야 한다(§6.2). 앱 목록은 P6 직전에 받는다.
4. react-query 도입 승인.

## 9. 로컬 우선 작업 방식 (확정)

Supabase 사용량 한도 때문에 **원격 DB는 최소한으로만** 건드린다.

- **원격 접근은 두 번뿐**: (1) 시작 시 스키마(DDL·RLS·함수)와 데이터 스냅샷을 한 번 내려받기, (2) 사용자 확인 후 마이그레이션 반영. 그 사이 개발 중 조회·저장·테스트는 전부 로컬.
- **로컬 DB**: 컨테이너에 PostgreSQL 16 바이너리가 있다(`/usr/lib/postgresql/16/bin`, docker 데몬은 없음). `initdb`로 로컬 클러스터 → `auth` 스키마·`auth.uid()`·역할(anon/authenticated) 최소 구현 → 원격 DDL + RLS + 스냅샷 적재 → **PostgREST 바이너리**(GitHub 릴리스)로 REST 제공 → supabase-js가 `NEXT_PUBLIC_SUPABASE_URL=http://localhost:…`로 붙음. 로그인은 로컬 JWT 발급 스텁(`/auth/v1/token`)으로 대체. RLS까지 실제와 같게 검증된다.
  - PostgREST 다운로드가 막히면 대안: `src/core/supabase.ts`에 로컬 어댑터(스냅샷 JSON 읽기·메모리 저장). RLS 검증은 불가하므로 역할별 화면 확인만.
- **스냅샷은 실명 데이터** → `.local/`(gitignore)에만 둔다. 저장소·커밋·아티팩트에 절대 올리지 않는다.
- **마이그레이션**: `supabase/migrations/NNN_*.sql`로 저장소에 쓰고 로컬 DB에 먼저 적용. 사용자 확인 후 `apply_migration`으로 원격 반영 → `get_advisors`.
- **사용자 확인**: 로컬 빌드(`out/`)를 로컬 DB에 붙여 `smoke.mjs`로 화면 캡처 → 스크린샷을 사용자에게 전송(실명 포함이라 공개 게시 금지). 승인 후 main push. 원격 DB 변경이 필요한 단계는 "마이그레이션 반영 → push" 순서.
- 원격 DB를 바꾸지 않는 단계(P0·P1·P2·P3·P5)는 push해도 실제 사이트가 원격 DB를 그대로 읽으므로 안전. P4(학기)·P6(learning_events)만 원격 반영 필요.
