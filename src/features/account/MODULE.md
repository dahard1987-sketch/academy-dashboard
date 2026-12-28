# features/account

계정 목록과 비밀번호. DB `014_passwords.sql`.

| 파일 | 내용 |
|---|---|
| `api.ts` | `useAccounts`(profiles 전체), `changeMyPassword`(RPC `change_my_password`, 지금 비밀번호 확인), `resetPassword`(RPC `reset_password`, 원장만, 그 계정 세션 끊음), `tempPassword`, `MIN_PW`=6 |
| `AccountsBoard.tsx` | `/director/accounts`: 역할 칩, 이름과 아이디 검색, 행마다 초기화 |
| `TeacherAdd.tsx`, `TeacherRemove.tsx` | 선생님 추가(RPC `teacher_add`: 선생님, 로그인, 계정)와 삭제(RPC `teacher_remove`: 이번과 다음 학기 담임과 수업을 넘기고 로그인을 막음). DB `023_teachers.sql` |
| `StudentRemove.tsx` | 학생, 학부모 계정만 삭제(RPC `account_remove`) 또는 학생과 기록까지 삭제(RPC `student_remove`, 되돌릴 수 없음). 계정 화면과 학생 화면(원장). DB `027_student_remove.sql` |
| `PwField.tsx` | 임시 비밀번호 칸(만들기, 복사) |
| `ResetPanel.tsx` | 임시 비밀번호를 미리 채움, 다시 만들기, 아이디와 함께 복사 |
| `MyPassword.tsx` | 위쪽 막대 열쇠 버튼과 본인 변경 패널(모든 역할) |

- 삭제한 선생님은 `teachers.removed_at`만 찍힌다. 행과 계정은 남아 지난 반, 수강 이력, 상담 작성자 이름이 그대로 나온다. 고르는 목록은 `useBase().staff`, 이름 찾기는 `teachers`. 같은 아이디와 이름으로 추가하면 되살아난다.
- 해시는 `extensions.crypt(.., gen_salt('bf', 10))`. 로컬 DB도 pgcrypto를 `extensions` 스키마에 둔다.
- 규칙은 DB `private.password_ok`(6자 이상, 72바이트 이하)가 정한다.
