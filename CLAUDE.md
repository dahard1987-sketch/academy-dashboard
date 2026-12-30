# M-Pick 대시보드 — 세션 규칙

공개 저장소. 실명·성적·비밀번호·키를 코드·커밋·문서에 쓰지 않는다. 실데이터는 `.local/`(gitignore)에만.

## 먼저 읽을 것
- `docs/MAP.md` 한 장 + 고칠 모듈의 `MODULE.md`만. HANDOFF.md 전체를 읽지 않는다.
- 진행 계획: `docs/PLAN-modular.md` (단계 P0→P7, 지금 단계는 MAP.md 상단).

## 구조 규칙
- `src/{core,ui,entities,features,apps}`. 의존: app → features → entities → ui → core (역방향 금지, entities→features 금지)
- 모듈 간 import는 별칭 + index만: `@core`, `@ui`, `@entities/student`, `@features/attendance`. 깊은 경로·`@/src/...` 금지
- 파일당 250줄 이하 (자동 생성 `src/core/db.types.ts` 제외, 이 파일은 읽지 말고 `Tables<"students">`로 쓴다)
- URL은 `src/core/links.ts`의 `to.*`로만 만든다. 화면의 엔터티 이름은 `<StudentLink>` 등 Link 컴포넌트로 (P2부터)
- 코드는 `app/`(화면 조립)과 `src/`에만. 함께 쓰는 행 타입과 표시 규칙은 `@core`(model.ts), 공용 부품은 `@ui`, 반, 선생님, 교실 기준 정보는 `useBase`(`@entities/class`). 같은 표를 또 조회하지 말고 MAP.md "함께 쓰는 자료"를 쓴다. 저장한 뒤 갱신은 `changed.*`(`@core`)

## 명령
```
scripts/local-db.sh init|start|stop|reset|env   # 로컬 Postgres+PostgREST+인증 스텁 (54321)
env $(scripts/local-db.sh env) npm run build    # 로컬 DB에 붙은 out/ 빌드
npx tsc --noEmit
node scripts/check-imports.mjs                  # 모듈 경계·250줄
node scripts/check-links.mjs                    # 평문 이름 표시 목록
npm test                                        # 규칙 시험(출제, 채점, 어형, 이력). 규칙을 바꾸면 여기에 더한다
node scripts/check-design.mjs                   # 디자인 규격 밖의 값이 늘지 않게(docs/DESIGN.md)
scripts/smoke-all.sh .local/smoke/이름 [--compare .local/smoke/base]   # 전체 화면을 나눠 동시에
node scripts/smoke.mjs [--role r] [--route p]   # 하나만
node scripts/local-db/gen-types.mjs             # 스키마 변경 후 db.types.ts 재생성
```
- 로컬 계정: 원격과 같은 아이디(director, student, parent, 선생님들), 비밀번호 `local`
- 원격 스냅샷(드물게): `MPICK_ID=… MPICK_PW=… node scripts/local-db/snapshot.mjs` → `scripts/local-db.sh reset`
- Playwright 코드를 새로 쓰지 말고 smoke.mjs를 고쳐 쓴다

## 작업 순서
1. 로컬 DB로 개발 → tsc → npm test → build → check-imports, check-design → smoke(화면 불변 단계는 `--compare` 통과)
2. 사용자 확인 후 push·PR. 원격 DB 변경은 `supabase/migrations/NNN_*.sql`을 로컬에 먼저 적용, 확인 후 원격 반영
3. 원격 DB 접근은 스냅샷·승인된 마이그레이션뿐 (Supabase 사용량 한도)

## 사용자 선호
- 한국어로 짧게 보고. 코드·설정 변경, push, PR 전에 먼저 확인
- 디자인: 애플 HIG를 기준으로 조금씩 바꾸는 중(`docs/DESIGN.md`의 규격과 순서), 키 컬러 #613F80, SUIT. **화면에 설명 문구 금지**(부제·안내·힌트 툴팁 없이), 아이콘·직접 조작. 굽은 따옴표 금지, 곧은 따옴표만(`check-imports`가 막고, 저장할 때 `@core`가 바꾼다)
- 피드백은 해당되는 모든 곳에 한 번에. 시간표 수업 겹침은 정상(막거나 빨갛게 하지 않음)
