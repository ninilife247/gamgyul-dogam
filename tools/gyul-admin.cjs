#!/usr/bin/env node
/*
 * 귤도감 관리자 지정 도구 (내 컴퓨터에서만)
 *
 * 관리자 계정은 가입 화면으로 만들 수 없어요. 먼저 가입 화면에서 일반 계정을 만든 뒤,
 * 이 컴퓨터에서 아래 명령으로 그 계정을 관리자로 바꿔요.
 *
 *   node tools/gyul-admin.cjs list              가입자 아이디와 구분(일반/관리자) 보기
 *   node tools/gyul-admin.cjs grant  <아이디>    관리자로 바꾸기
 *   node tools/gyul-admin.cjs revoke <아이디>    일반으로 되돌리기
 *
 * 서버가 켜져 있어도 돼요. 서버는 요청마다 가입자 파일을 다시 읽어서 다음 요청부터 바로 반영돼요.
 * 비밀번호는 보여 주지도, 바꾸지도 않아요.
 * 데이터 폴더는 GYUL_DATA_DIR(기본 ./server-data) 이에요.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.resolve(process.env.GYUL_DATA_DIR || path.join(ROOT, 'server-data'));
const USERS = path.join(DATA, 'users.json');

function load() {
  try { return JSON.parse(fs.readFileSync(USERS, 'utf8')); } catch (e) { return {version: 1, users: []}; }
}
function save(db) {
  const tmp = USERS + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, USERS);
}
const label = u => u.role === 'admin' ? '관리자' : '일반';

const [cmd, name] = process.argv.slice(2);
const db = load();
if (cmd === 'list') {
  if (!db.users.length) console.log('가입자가 없어요.');
  for (const u of db.users) console.log(label(u) + '\t' + u.username + '\t가입 ' + (u.createdAt || '').slice(0, 10));
} else if (cmd === 'grant' || cmd === 'revoke') {
  const id = String(name || '').trim().toLowerCase();
  const u = db.users.find(x => x.username === id);
  if (!u) { console.error('그 아이디의 가입자가 없어요: ' + id); process.exit(1); }
  u.role = cmd === 'grant' ? 'admin' : 'user';
  save(db);
  console.log(u.username + ' 계정을 ' + label(u) + '(으)로 바꿨어요.');
} else {
  console.log('사용법: node tools/gyul-admin.cjs list | grant <아이디> | revoke <아이디>');
  process.exit(cmd ? 1 : 0);
}
