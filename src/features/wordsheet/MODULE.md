# features/wordsheet

단어시험지(옛 voca-test를 옮김). 단어 30(뜻 쓰기 15, 철자 쓰기 15) + 예문 10, 문제지와 정답지. DB `016_word_test_sheets.sql`.

| 파일 | 내용 |
|---|---|
| `engine.ts` | 출제(화면 없음). 코드가 씨앗, 교재 전체를 보고 헷갈리는 뜻과 서로 힌트가 되는 문항을 피함. voca-test와 같은 결과(120가지 입력 대조) |
| `render.ts` | 시험지 HTML과 A4 맞춤(긴 뜻 줄이기, 빈칸 너비, 줄 간격 단계). 특집 모양은 뺌 |
| `api.ts` | `useSheetContext`(시험, 반, 시험의 Day, 시험일 기준 반의 단어 교재 `textbook_uses.vocab_book_id`, 만든 시험지), `useBookWords`(교재 전체 카드 → 출제 단어), `useSaveSheet` |
| `SheetMaker.tsx` | `/print/words?test=`: 교재, Day, 반/재시험, 새로 만들기, 인쇄, 만든 시험지 목록 |

- 인쇄면 스타일은 `app/print/words/words.css`(`.ws-root` 아래). 예문이 없는 카드(해커스)는 예문 문항 없이 단어만.
- 만든 시험지는 `word_test_sheets.sheet`에 그대로 저장해서 카드를 고쳐도 같은 시험지를 다시 인쇄한다.
