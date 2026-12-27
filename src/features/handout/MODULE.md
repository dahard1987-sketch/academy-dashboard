# features/handout

월간 유인물, 트래커. 저장하지 않고 매번 새로 만든다.

- `model.ts` 타입, 과목 표기, 달 범위
- `text.ts` 진도와 숙제 문구를 짧게 다듬기(DB 값은 그대로)
- `build.ts` DB 행 → 유인물, `tracker.ts` 유인물 → 트래커 칸
- `HandoutDoc` `TrackerDoc` 인쇄 문서. 모양은 `app/print/handout/handout.css`
