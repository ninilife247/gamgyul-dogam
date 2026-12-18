-- 귤도감 Supabase 데이터베이스 (표 · 접근 규칙 · 관리자 함수)
--
-- Supabase 대시보드 → SQL Editor 에 붙여 넣고 한 번 실행해요. 비어 있는 새 프로젝트 기준이에요.
-- 구조 설명: docs/기능_Supabase.md
--
-- 지키는 것
--  - 비밀번호는 Supabase Auth(auth.users)가 bcrypt 해시로만 저장해요. 이 파일의 표에는 비밀번호가 없어요.
--  - 화면은 공개용 키(publishable)만 써요. 누가 무엇을 할 수 있는지는 아래 접근 규칙(RLS)과 함수가 정해요.
--  - 가입하면 언제나 일반(user)이에요. 관리자는 이 SQL Editor 에서만 바꿀 수 있어요:
--      update public.profiles set role = 'admin' where username = '아이디';

-- ─────────────────────────────────────────────────────────────
-- 0. 화면에서 부를 수 없는 내부 함수용 스키마 (Data API 에 내보내지 않아요)
-- ─────────────────────────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 입력 검사 도우미
create or replace function private.s(v jsonb, maxlen int) returns text
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'string'
    then left(btrim(regexp_replace(v #>> '{}', '[[:cntrl:]]', ' ', 'g')), maxlen) else '' end
$$;
create or replace function private.k(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[A-Za-z0-9_-]{1,40}$', false)
$$;
create or replace function private.i(v jsonb, lo numeric, hi numeric) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'number' and v::numeric = trunc(v::numeric) and v::numeric between lo and hi, false)
$$;
create or replace function private.n(v jsonb, lo numeric, hi numeric) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'number' and v::numeric between lo and hi, false)
$$;
create or replace function private.d(v jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(jsonb_typeof(v), '') <> 'string' or (v #>> '{}') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  perform (v #>> '{}')::date;
  return true;
exception when others then return false;
end $$;
create or replace function private.one_of(v jsonb, list text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'string' and (v #>> '{}') = any(list), false)
$$;
create or replace function private.bad() returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '보낸 내용이 올바르지 않아요.' using errcode = '22023';
end $$;

-- ─────────────────────────────────────────────────────────────
-- ② 회원 정보 profiles (가입자 1명당 1행. 가입하면 자동으로 만들어져요)
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_]{4,20}$'),
  role       text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- 자기 행만 읽어요. 쓰기·고치기·지우기 규칙은 없어서 화면에서는 아무도 못 바꿔요(역할 포함).
create policy "profiles_read_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

-- 관리자인지 (접근 규칙과 관리자 함수에서 써요)
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

-- 가입하면 회원 정보를 만들어요. 아이디는 가짜 메일 주소 앞부분에서 가져오고, 구분은 언제나 user 예요.
-- 귤도감 형식이 아닌 주소(진짜 메일 등)로는 가입할 수 없어요.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or new.email !~ '^[a-z0-9_]{4,20}@users\.gyuldogam\.invalid$' then
    raise exception '아이디는 영어 소문자·숫자·밑줄(_)로 4~20자예요.' using errcode = '22023';
  end if;
  insert into public.profiles (id, username, role) values (new.id, split_part(new.email, '@', 1), 'user');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- ③ 기록 records (사람마다 자기 기록만)
-- ─────────────────────────────────────────────────────────────
create table public.records (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type       text not null check (type in ('taste', 'buy', 'custom', 'quiz', 'trip', 'fav')),
  data       jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index records_user_idx on public.records (user_id, updated_at desc);
alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select, insert, update, delete on public.records to authenticated;
create policy "records_read_own"   on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy "records_insert_own" on public.records for insert to authenticated with check (user_id = (select auth.uid()));
create policy "records_update_own" on public.records for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "records_delete_own" on public.records for delete to authenticated using (user_id = (select auth.uid()));

-- 기록 종류별로 받을 항목만 골라 담아요. 목록에 없는 항목(이름·연락처 등)은 버려요.
create or replace function private.clean_record() returns trigger
language plpgsql set search_path = '' as $$
declare
  d jsonb := new.data;
  o jsonb;
  m jsonb;
  dd jsonb := '[]'::jsonb;
  x jsonb;
  cnt int;
begin
  if tg_op = 'UPDATE' then
    new.id := old.id; new.user_id := old.user_id; new.created_at := old.created_at;
    if new.type <> old.type then perform private.bad(); end if;
  else
    new.user_id := auth.uid(); new.created_at := now();
    select count(*) into cnt from public.records where user_id = new.user_id;
    if cnt >= 500 then raise exception '기록은 500개까지 저장할 수 있어요.' using errcode = '22023'; end if;
  end if;
  new.updated_at := now();
  if jsonb_typeof(d) is distinct from 'object' then perform private.bad(); end if;

  case new.type
  when 'taste' then -- 맛 기록
    if not (private.k(d->'varietyId') and private.i(d->'stars', 0, 5)) then perform private.bad(); end if;
    o := jsonb_build_object('varietyId', d->'varietyId', 'stars', d->'stars',
      'tried', coalesce(d->'tried' = 'true'::jsonb, false), 'memo', private.s(d->'memo', 200));
  when 'buy' then -- 구매 기록
    if not (private.k(d->'ref') and private.k(d->'varietyId') and private.d(d->'date')
            and private.i(d->'price', 1, 100000000) and private.n(d->'kg', 0, 1000)) then perform private.bad(); end if;
    o := jsonb_build_object('ref', d->'ref', 'varietyId', d->'varietyId', 'varietyName', private.s(d->'varietyName', 60),
      'date', d->'date', 'price', d->'price', 'kg', d->'kg', 'shop', private.s(d->'shop', 40), 'memo', private.s(d->'memo', 200));
  when 'custom' then -- 직접 추가한 품종
    m := d->'months';
    if not (private.k(d->'ref') and private.s(d->'name', 30) <> '' and jsonb_typeof(m) = 'array' and jsonb_array_length(m) = 2
            and private.i(m->0, 1, 12) and private.i(m->1, 1, 12)) then perform private.bad(); end if;
    o := jsonb_build_object('ref', d->'ref', 'name', private.s(d->'name', 30), 'months', jsonb_build_array(m->0, m->1));
  when 'quiz' then -- 추천 기록
    -- 고른 맛: 여러 개(tastes). 예전 기록의 taste 한 개도 받아요. '잘 모르겠어요(any)'는 혼자만.
    m := case when jsonb_typeof(d->'tastes') = 'array' then d->'tastes'
              when jsonb_typeof(d->'taste') = 'string' then jsonb_build_array(d->'taste') else '[]'::jsonb end;
    if jsonb_array_length(m) not between 1 and 3
       or exists (select 1 from jsonb_array_elements(m) t(v) where not private.one_of(v, array['sweet', 'sour', 'aroma', 'any']))
       or (m @> '["any"]'::jsonb and jsonb_array_length(m) > 1) then perform private.bad(); end if;
    if not (private.i(d->'month', 1, 12)
            and jsonb_typeof(d->'purposes') = 'array' and jsonb_array_length(d->'purposes') between 1 and 3
            and jsonb_typeof(d->'picks') = 'array' and jsonb_array_length(d->'picks') between 1 and 6) then perform private.bad(); end if;
    if exists (select 1 from jsonb_array_elements(d->'purposes') t(v) where not private.one_of(v, array['me', 'gift', 'easy']))
       or exists (select 1 from jsonb_array_elements(d->'picks') t(v) where not private.k(v)) then perform private.bad(); end if;
    o := jsonb_build_object('month', d->'month',
      'tastes', (select jsonb_agg(v order by o2) from (select v, min(ord) o2 from jsonb_array_elements(m) with ordinality t(v, ord) group by v) s),
      'purposes', (select jsonb_agg(v order by o2) from (select v, min(ord) o2 from jsonb_array_elements(d->'purposes') with ordinality t(v, ord) group by v) s),
      'picks', d->'picks');
  when 'trip' then -- 장보기 계획
    if not (private.d(d->'start') and private.i(d->'nights', 0, 6) and private.one_of(d->'stay', array['jeju', 'sgp', 'east', 'west', 'all'])
            and private.one_of(d->'when', array['during', 'last', 'any'])
            and jsonb_typeof(d->'days') = 'array' and jsonb_array_length(d->'days') between 1 and 7) then perform private.bad(); end if;
    for x in select * from jsonb_array_elements(d->'days') loop
      if not (jsonb_typeof(x) = 'object' and private.d(x->'date') and jsonb_typeof(x->'markets') = 'array' and jsonb_array_length(x->'markets') <= 25)
         or exists (select 1 from jsonb_array_elements(x->'markets') t(v) where not private.k(v)) then perform private.bad(); end if;
      dd := dd || jsonb_build_array(jsonb_build_object('date', x->'date', 'markets', x->'markets'));
    end loop;
    o := jsonb_build_object('start', d->'start', 'nights', d->'nights', 'stay', d->'stay', 'when', d->'when', 'days', dd);
  when 'fav' then -- 찜
    if not (private.one_of(d->'kind', array['variety', 'market', 'farm']) and private.s(d->'targetId', 40) <> '') then perform private.bad(); end if;
    o := jsonb_build_object('kind', d->'kind', 'targetId', private.s(d->'targetId', 40), 'name', private.s(d->'name', 40));
  end case;
  new.data := o;
  return new;
end $$;
create trigger records_clean before insert or update on public.records
  for each row execute function private.clean_record();

-- ─────────────────────────────────────────────────────────────
-- ④ 관리자가 고친 서비스 데이터 service_data (누구나 읽기, 고치기는 관리자 함수로만)
-- ─────────────────────────────────────────────────────────────
create table public.service_data (
  kind       text primary key check (kind in ('farm', 'market')),
  items      jsonb not null check (jsonb_typeof(items) = 'array'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.service_data enable row level security;
revoke all on public.service_data from anon, authenticated;
-- 고친 사람(updated_by)은 공개하지 않아요.
grant select (kind, items, updated_at) on public.service_data to anon, authenticated;
create policy "service_read_all" on public.service_data for select to anon, authenticated using (true);

-- ─────────────────────────────────────────────────────────────
-- ⑤ 관리자 활동 기록 admin_log (관리자만 읽기, 값·비밀번호는 남기지 않아요)
-- ─────────────────────────────────────────────────────────────
create table public.admin_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  admin_id uuid references auth.users (id) on delete set null,
  action   text not null check (action in ('add', 'edit', 'delete', 'reset')),
  kind     text not null,
  item_id  text,
  fields   text[] not null default '{}'
);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from anon, authenticated;
grant select on public.admin_log to authenticated;
create policy "admin_log_read_admin" on public.admin_log for select to authenticated using (private.is_admin());

-- ─────────────────────────────────────────────────────────────
-- 관리자 함수 — 모두 첫 줄에서 관리자인지 다시 확인해요. 로그인 안 한 사람은 부를 수도 없어요.
-- ─────────────────────────────────────────────────────────────
create or replace function private.need_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin() then raise exception '관리자만 쓸 수 있어요.' using errcode = '42501'; end if;
end $$;
grant execute on function private.need_admin() to authenticated;

-- 회원 목록: 비밀번호 해시·메일 주소는 내보내지 않아요.
create or replace function public.admin_users()
returns table (id uuid, username text, role text, created_at timestamptz, last_sign_in_at timestamptz, record_count int, by_type jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.need_admin();
  return query
    select p.id, p.username, p.role, p.created_at, u.last_sign_in_at,
      (select count(*)::int from public.records r where r.user_id = p.id),
      coalesce((select jsonb_object_agg(t.type, t.c) from (select r.type, count(*) c from public.records r where r.user_id = p.id group by r.type) t), '{}'::jsonb)
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at;
end $$;

-- 회원 한 명의 기록: 자유 메모는 내용 대신 hasMemo 로만 알려 줘요.
create or replace function public.admin_user_records(target uuid)
returns table (id uuid, type text, created_at timestamptz, updated_at timestamptz, data jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.need_admin();
  return query
    select r.id, r.type, r.created_at, r.updated_at,
      case when r.data ? 'memo' then (r.data - 'memo') || jsonb_build_object('hasMemo', coalesce(r.data->>'memo', '') <> '') else r.data end
    from public.records r where r.user_id = target
    order by r.updated_at desc;
end $$;

-- 전체 통계 (합친 숫자만)
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.need_admin();
  select jsonb_build_object(
    'users', (select jsonb_build_object(
        'total', count(*), 'admin', count(*) filter (where p.role = 'admin'), 'user', count(*) filter (where p.role = 'user'),
        'joined7d', count(*) filter (where p.created_at > now() - interval '7 days'),
        'active7d', count(*) filter (where u.last_sign_in_at > now() - interval '7 days'))
      from public.profiles p join auth.users u on u.id = p.id),
    'records', jsonb_build_object('total', (select count(*) from public.records),
      'byType', coalesce((select jsonb_object_agg(type, c) from (select type, count(*) c from public.records group by type) t), '{}'::jsonb)),
    'favVariety', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', data->>'targetId', 'name', max(data->>'name'), 'count', count(*), 'people', count(distinct user_id)) x
        from public.records where type = 'fav' and data->>'kind' = 'variety' group by data->>'targetId' order by count(*) desc limit 10) s), '[]'::jsonb),
    'favMarket', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', data->>'targetId', 'name', max(data->>'name'), 'count', count(*), 'people', count(distinct user_id)) x
        from public.records where type = 'fav' and data->>'kind' = 'market' group by data->>'targetId' order by count(*) desc limit 10) s), '[]'::jsonb),
    'favFarm', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', data->>'targetId', 'name', max(data->>'name'), 'count', count(*), 'people', count(distinct user_id)) x
        from public.records where type = 'fav' and data->>'kind' = 'farm' group by data->>'targetId' order by count(*) desc limit 10) s), '[]'::jsonb),
    'quizPicks', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', t.v #>> '{}', 'name', t.v #>> '{}', 'count', count(*), 'people', count(distinct user_id)) x
        from public.records, jsonb_array_elements(data->'picks') t(v) where type = 'quiz' group by t.v #>> '{}' order by count(*) desc limit 10) s), '[]'::jsonb),
    'tripStays', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', data->>'stay', 'name', data->>'stay', 'count', count(*), 'people', count(distinct user_id)) x
        from public.records where type = 'trip' group by data->>'stay' order by count(*) desc limit 10) s), '[]'::jsonb),
    'stars', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', data->>'varietyId', 'name', data->>'varietyId', 'avg', round(avg((data->>'stars')::numeric), 1), 'count', count(*), 'people', count(distinct user_id)) x
        from public.records where type = 'taste' and (data->>'stars')::int > 0 group by data->>'varietyId' order by count(*) desc limit 10) s), '[]'::jsonb),
    'buyByMonth', coalesce((select jsonb_object_agg(mo, c) from (select substr(data->>'date', 6, 2)::int mo, count(*) c from public.records where type = 'buy' group by 1) t), '{}'::jsonb),
    'buyPrice', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('key', data->>'varietyId', 'name', split_part(max(data->>'varietyName'), ' (', 1), 'perKg', round(avg((data->>'price')::numeric / (data->>'kg')::numeric)), 'count', count(*), 'people', count(distinct user_id)) x
        from public.records where type = 'buy' and (data->>'kg')::numeric > 0 group by data->>'varietyId' order by count(*) desc limit 10) s), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- 서비스 데이터 저장: 화면에서 "바뀐 내용 확인 → 네, 저장할게요"를 거친 뒤 불러요.
-- p_base 는 화면이 불러왔을 때의 updated_at(없으면 null). 그사이 다른 사람이 고쳤으면 막아요.
create or replace function public.admin_save_service(p_kind text, p_items jsonb, p_base timestamptz, p_action text, p_item_id text, p_fields text[])
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  cur timestamptz;
  allowed text[];
  el jsonb;
  clean jsonb := '[]'::jsonb;
  ids text[] := '{}';
  now_at timestamptz := now();
begin
  perform private.need_admin();
  if p_kind not in ('farm', 'market') or p_action not in ('add', 'edit', 'delete') then perform private.bad(); end if;
  select updated_at into cur from public.service_data where kind = p_kind for update;
  if cur is distinct from p_base then
    raise exception '그사이 데이터가 바뀌었어요. 새로고침한 뒤 다시 해 주세요.' using errcode = '40001';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 300 then perform private.bad(); end if;
  allowed := case p_kind
    when 'farm' then array['id', 'name', 'addr', 'area', 'fruits', 'season', 'months', 'kids', 'house', 'check', 'src']
    else array['id', 'name', 'official', 'region', 'area', 'addr', 'opened', 'areaM2', 'type', 'days', 'near', 'size', 'priority', 'check', 'tags', 'note', 'noteSource', 'aka'] end;
  for el in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(el) <> 'object' or coalesce(el->>'id', '') !~ '^[A-Za-z0-9][A-Za-z0-9-]{1,39}$' or el->>'id' = any(ids)
       or private.s(el->'name', 60) = '' or private.s(el->'addr', 80) = ''
       or private.one_of(el->'area', array['city', 'west', 'east', 'sgp', 'southwest', 'southeast']) = false then
      raise exception '목록에 올바르지 않은 항목이 있어요: %', coalesce(el->>'id', '(아이디 없음)') using errcode = '22023';
    end if;
    if p_kind = 'farm' and coalesce(el->>'src', '') !~ '^https://[^\s"''<>]{4,300}$' then
      raise exception '출처 주소(https)가 필요해요: %', el->>'id' using errcode = '22023';
    end if;
    if p_kind = 'market' and (not private.one_of(el->'type', array['daily', 'oil'])
        or jsonb_typeof(el->'days') <> 'array'
        or (el->>'type' = 'oil' and jsonb_array_length(el->'days') = 0)
        or exists (select 1 from jsonb_array_elements(el->'days') t(v) where not private.i(v, 0, 9))) then
      raise exception '시장 종류나 장날이 올바르지 않아요: %', el->>'id' using errcode = '22023';
    end if;
    ids := ids || (el->>'id');
    clean := clean || jsonb_build_array((select jsonb_object_agg(key, value) from jsonb_each(el) where key = any(allowed)));
  end loop;
  insert into public.service_data (kind, items, updated_at, updated_by) values (p_kind, clean, now_at, auth.uid())
    on conflict (kind) do update set items = excluded.items, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  insert into public.admin_log (admin_id, action, kind, item_id, fields)
    values (auth.uid(), p_action, p_kind, left(p_item_id, 40), coalesce((select array_agg(left(f, 40)) from unnest(p_fields[1:30]) t(f)), '{}'));
  return now_at;
end $$;

-- 이 항목을 가리키는 회원 기록(찜·장보기 계획) 수 — 지우거나 바꾸기 전에 알려 주려고 세요(누구인지는 안 알려 줘요).
create or replace function public.admin_ref_count(p_kind text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.need_admin();
  select jsonb_build_object('records', count(*), 'people', count(distinct r.user_id)) into result
  from public.records r
  where (r.type = 'fav' and r.data->>'kind' = p_kind and r.data->>'targetId' = p_id)
     or (p_kind = 'market' and r.type = 'trip' and exists (
          select 1 from jsonb_array_elements(r.data->'days') t(d) where (t.d->'markets') ? p_id));
  return result;
end $$;

-- 원래 파일로 되돌리기 (고친 목록을 지워요)
create or replace function public.admin_reset_service(p_kind text, p_base timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare cur timestamptz;
begin
  perform private.need_admin();
  select updated_at into cur from public.service_data where kind = p_kind for update;
  if cur is null then raise exception '고친 적이 없어서 되돌릴 내용이 없어요.' using errcode = '22023'; end if;
  if cur is distinct from p_base then raise exception '그사이 데이터가 바뀌었어요. 새로고침한 뒤 다시 해 주세요.' using errcode = '40001'; end if;
  delete from public.service_data where kind = p_kind;
  insert into public.admin_log (admin_id, action, kind) values (auth.uid(), 'reset', p_kind);
end $$;

-- 관리자 함수는 로그인한 사람만 부를 수 있고(그 안에서 다시 관리자인지 확인), 로그인 안 한 사람은 못 불러요.
revoke all on function public.admin_users() from public, anon;
revoke all on function public.admin_user_records(uuid) from public, anon;
revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_save_service(text, jsonb, timestamptz, text, text, text[]) from public, anon;
revoke all on function public.admin_reset_service(text, timestamptz) from public, anon;
revoke all on function public.admin_ref_count(text, text) from public, anon;
grant execute on function public.admin_users() to authenticated;
grant execute on function public.admin_user_records(uuid) to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_save_service(text, jsonb, timestamptz, text, text, text[]) to authenticated;
grant execute on function public.admin_reset_service(text, timestamptz) to authenticated;
grant execute on function public.admin_ref_count(text, text) to authenticated;
