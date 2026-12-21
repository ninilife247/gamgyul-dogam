# 귤도감 Supabase 연결 (2026-12-18)

가입자·기록·관리자 구분·관리자가 고친 서비스 데이터를 JSON 파일 대신 Supabase DB에 저장해요.
화면은 그대로이고, 아이디·비밀번호 가입과 **로그인 없이 쓰기**도 그대로예요.

## 파일

| 파일 | 하는 일 | GitHub에 올려도 되나 |
|---|---|---|
| `supabase-config.js` | 프로젝트 주소 + **공개용 키**(`sb_publishable_…`)만 | 예 (원래 공개용 값) |
| `scripts/gyul-db.js` | 화면이 보내는 `/api/...` 요청을 Supabase로 바꿔 처리 | 예 |
| `supabase/schema.sql` | 표·접근 규칙(RLS)·관리자 함수. 대시보드 SQL Editor에서 한 번 실행 | 예 |
| `tests/supabase-test.cjs` | 실제 Supabase에 대고 33가지 점검 (비밀번호는 실행 때마다 무작위, 저장 안 함) | 예 |

비밀 키(`sb_secret_…`, `service_role`)는 어느 파일에도 없어요. `gyul-db.js`는 비밀 키가 들어오면 연결하지 않아요.
`supabase-config.js`를 비우면 예전처럼 내 컴퓨터 테스트 서버(`tools/gyul-server.cjs`)로 동작해요.

## 표

| 표 | 칸 | 누가 읽기 | 누가 쓰기 |
|---|---|---|---|
| `auth.users` (Supabase Auth) | 가짜 메일 `<아이디>@users.gyuldogam.invalid`, 비밀번호 **bcrypt 해시** | 화면에서 못 읽음 | 가입·로그인만 |
| `profiles` | id, username, role(`user`/`admin`), created_at | 자기 행만 | 아무도 (가입 때 자동 생성, role은 언제나 `user`) |
| `records` | id, user_id, type, data(jsonb), created_at, updated_at | 자기 기록만 | 자기 기록만 (종류별 허용 항목만 남기고, 500개까지) |
| `service_data` | kind(farm/market), items, updated_at, updated_by | 누구나 (updated_by 제외) | 관리자 함수로만 |
| `admin_log` | at, admin_id, action, kind, item_id, fields(칸 이름만) | 관리자만 | 관리자 함수로만 |

## 관리자

- 가입 화면으로는 관리자를 만들 수 없어요. SQL Editor에서만 바꿔요:
  `update public.profiles set role = 'admin' where username = '아이디';`
- 관리자 함수 `admin_users`, `admin_user_records`, `admin_stats`, `admin_ref_count`, `admin_save_service`, `admin_reset_service`는
  모두 첫 줄에서 관리자인지 다시 확인해요. 로그인 안 한 사람은 부를 수도 없어요.
- 회원 목록에는 비밀번호·해시·메일 주소가 없고, 회원 기록의 메모는 "메모 있음"으로만 보여요.
- 정적 사이트(GitHub Pages·Vercel)에서는 `admin.html` 파일 자체는 누구나 받을 수 있지만 데이터가 들어 있지 않아요.
  데이터는 관리자 함수가 관리자에게만 내줘요.

## Supabase 설정 (대시보드)

- Authentication → Sign In / Providers: **Confirm email 끔**(가짜 메일 주소라서), 비밀번호 최소 8자
- 로그인 세션은 브라우저 localStorage `sb-ssgezzsxzaylgsdlhqtu-auth-token` 에 남아서 새로고침해도 유지돼요.

## 점검

```
node tests/supabase-test.cjs
```

## 서버에 연결할 수 없을 때

- 무료 프로젝트는 **7일 동안 아무도 안 쓰면 일시 정지**돼요. 발표·채점 전에 대시보드에 한 번 들어가 보세요(정지돼 있으면 Restore).
- 화면은 처음에 서버를 짧게 확인해요(`GYUL_DB.ping`, 6초). 연결이 안 되면 처음 화면의 작은 선택 창과 내 기록 탭에 "지금 귤도감 서버에 연결할 수 없어서 로그인과 가입이 안 될 수 있어요. 로그인 없이 쓰기는 그대로 돼요."가 나와요.
- 이때 로그인·가입을 누르면 '비밀번호가 틀렸어요'가 아니라 연결 안내를 보여 줘요.
- 가입 창에는 "비밀번호를 잊으면 다시 찾을 수 없어요"를 적어 두었어요(이메일을 받지 않아서 찾아 줄 방법이 없어요).

테스트 계정(`gyultest_…`)이 남아요. `node tests/supabase-test.cjs`를 돌릴 때마다 2개씩 새로 생겨요. 지우려면 SQL Editor에서
`delete from auth.users where email like 'gyultest\_%@users.gyuldogam.invalid';`
