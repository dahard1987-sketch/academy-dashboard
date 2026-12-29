# features/listening

리스닝 받아쓰기 자료(033). 화면은 `src/apps/listening`, 배정과 기록은 `features/learning`(`app = 'listening'`, `activity` = 회차 key).

- `useListeningSets()`: 배정 화면용 목록(대본 없이), `useListeningSet(key, version?)`: 회차 하나
- `fetchAudio(path)`: 음원 받기. 주소는 `NEXT_PUBLIC_LISTENING_URL`, 로그인 토큰을 함께 보낸다
- `tokensOf` `groupsOf` `sameWord`: 대본을 단어로 펴기, 빈칸 구절, 채점
- 테이블 `listening_sets(key, version, book, title, sort, blanks, audio, script)`. 직원은 모두, 학생은 취소되지 않은 본인 과제의 회차만(마감 뒤에도 복습), 학부모는 못 읽는다. 넣은 버전의 내용은 고정(DB가 막는다), 고치면 버전을 올린다
- `useListeningDraft` `saveListeningDraft`: 풀던 답(맞힌 칸만). `listening_drafts`에 서버가 합쳐 저장(`listening_save`), 통과하면 지운다
- 레코드판: `listening_found`(034)에 맞힌 단어와 처음 맞힌 날. `listening_save`가 함께 쓰고, 통과하거나 숙제를 지워도 남고 줄지 않는다. 듣기 실력의 증거가 아니라 학생 개인의 기록이라 반 비교에 쓰지 않는다
- `useListeningShelf` `ListeningShelf`: 모은 판. 대본 권한이 없어도 그리도록 함수 `listening_shelf`가 판의 모양(빈칸 단어의 순서와 길이)만 준다. `Disc` 판 하나(막대 하나가 빈칸 단어 하나, 오늘 것은 밝게), `DiscRing` 조작 줄의 작은 판
- `script`: 문항마다 `{ audio, from(안내가 시작하는 초), to(다음 문항이 시작하는 초, 마지막은 null), turns: [[화자, [글자 | [단어, 시작, 끝, 구절 번호]]]] }`. 시간은 그 문항 음원의 초
- 음원은 문항마다 mp3 하나. 브라우저가 mp3 중간으로 건너뛰면 시간이 어긋나므로 문항 단위로 풀어서 자른다
- 가져오기: 교재와 회차는 `scripts/listening/books.mjs`, `node scripts/listening/import.mjs`가 전부 검사한 뒤 한꺼번에 쓴다(다시 압축하지 않고 자른다). 새 교재는 mp3 시간이 원본과 맞는지 먼저 본다.
- 운영 음원: 비공개 R2 버킷 `mpick-listening`과 Worker `cloudflare/listening`. Worker는 받은 토큰으로 `listening_sets`를 조회해 권한을 묻고, 허락만 토큰과 회차별로 5분 기억한다. 배포는 `wrangler deploy --config cloudflare/listening/wrangler.jsonc`, 음원은 `wrangler r2 bulk put`. 로컬 음원은 `.local/listening/out`, 게이트웨이 `/listening/`이 준다. 대본과 음원은 저작물이라 커밋하지 않는다
