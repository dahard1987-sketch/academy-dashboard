# features/search

Ctrl(⌘)+K 통합 검색. 직원 화면 상단 바의 검색 버튼.

- 공개: `SearchHost`(여는 단추는 `apps/shell`의 왼쪽 메뉴)
- 대상: 학생(한글, 영어 이름, `useStudentIndex` 5분 캐시), 지금 학기 반, 선생님, 교실(`useBase`), 교재 제목(`useBookTitles`, 교재 화면을 그 제목으로 걸러 엶). 결과는 `to.*`로 이동
- 날짜 검색, 최근 본 항목은 아직 없다
