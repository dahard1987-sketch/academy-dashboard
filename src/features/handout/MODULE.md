# features/handout

수업 계획표(유인물)와 트래커. 저장하지 않고 매번 새로 만든다.

- `model.ts` 타입, 과목 표기, 달 범위
- `text.ts` 진도와 숙제 문구를 짧게 다듬기(DB 값은 그대로)
- `build.ts` DB 행 → 날짜별 수업과 숙제, `tracker.ts` → 트래커 칸
- `plan.ts` 계획표 한 장: 교재 이름은 교재 사용 이력(기간, 과목 메모), 없으면 시간표 교재. 진도 앞의 교재 이름은 뺀다
- 기간은 `planRange`: 1일이 든 주에 세션이 먼저 시작하면(12/29) 그날부터
- 표지는 `textbook_covers`(039)에만 둔다. 교재 수정 창에서 고른다
- `PlanDoc`(한 장에 맞게 줄임) `TrackerDoc` 인쇄 문서. 모양은 `app/print/handout/handout.css`
