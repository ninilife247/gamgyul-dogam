// 귤도감 Supabase 연결 정보 — 공개용 값만 넣어요.
// url 과 publishableKey(sb_publishable_…)는 브라우저에 보이도록 만든 공개 값이에요.
// 누가 무엇을 읽고 고칠 수 있는지는 Supabase 접근 규칙(supabase/schema.sql)이 정해요.
// 비밀 키(sb_secret_… 또는 service_role)는 여기에도, 다른 어느 파일에도 넣지 마세요.
// 비워 두면 Supabase를 쓰지 않고 내 컴퓨터 테스트 서버(tools/gyul-server.cjs)로 동작해요.
window.GYUL_SUPABASE = {
  url: 'https://ssgezzsxzaylgsdlhqtu.supabase.co',
  publishableKey: 'sb_publishable_3lrSmrH6h9k92Dn7mizLAQ_F709-oHu'
};
