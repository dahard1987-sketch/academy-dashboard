# features/account

계정 목록과 비밀번호. DB `014_passwords.sql`.

| 파일 | 내용 |
|---|---|
| `api.ts` | `useAccounts`(profiles 전체), `changeMyPassword`(RPC `change_my_password`, 지금 비밀번호 확인), `resetPassword`(RPC `reset_password`, 원장만, 그 계정 세션 끊음), `tempPassword`, `MIN_PW`=6 |
| `AccountsBoard.tsx` | `/director/accounts`: 역할 칩, 이름과 아이디 검색, 행마다 초기화 |
| `ResetPanel.tsx` | 임시 비밀번호를 미리 채움, 다시 만들기, 아이디와 함께 복사 |
| `MyPassword.tsx` | 위쪽 막대 열쇠 버튼과 본인 변경 패널(모든 역할) |

- 해시는 `extensions.crypt(.., gen_salt('bf', 10))`. 로컬 DB도 pgcrypto를 `extensions` 스키마에 둔다.
- 규칙은 DB `private.password_ok`(6자 이상, 72바이트 이하)가 정한다.
