# entities/room

교실 하나: 이름 링크와 기본 정보.

- 공개: `RoomLink({ r })` 누르면 바로 `/r` (옆 패널 없음, 순서 4 결정), `useRoom(id)` → 교실 행과 이 교실이 기본인 반, 없으면 null
- 테이블: rooms, classes
- 화면 `/r?id=`는 `app/r/page.tsx`가 이 모듈과 `@features/timetable`을 조립. 같은 교실을 같은 시간에 두 반이 쓸 수 있다
