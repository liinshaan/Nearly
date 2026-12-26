/**
 * Checks the access rules of supabase/schema.sql in an in-memory Postgres.
 * Run with: npm test
 */
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const d = new PGlite();
await d.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;create function storage.foldername(n text) returns text[] language sql immutable as $$select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1]$$;grant usage on schema storage to authenticated;grant all on storage.objects to authenticated;grant execute on function storage.foldername(text) to authenticated;`);
await d.exec(fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
const U = ['a', 'b', 'c'].map((x) => x.repeat(8) + '-0000-4000-8000-000000000000');
for (const [i, u] of U.entries())
  await d.query('insert into auth.users values($1,$2)', [u, { name: 'P' + i }]);
const as = async (u, q, p = []) => {
  await d.exec(
    `reset role;select set_config('app.uid','${u || ''}',false);set role ${u ? 'authenticated' : 'anon'}`,
  );
  try {
    return await d.query(q, p);
  } catch (e) {
    return { err: e.message };
  } finally {
    await d.exec('reset role');
  }
};
let bad = 0;
const t = (n, c, x) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
};
const [A, B, C] = U;
let r;
const code = (await as(B, 'select code from invites')).rows;
t('only my own invite code', code.length == 1, code);
for (const u of U) await as(u, "insert into snapshots(user_id,data) values(auth.uid(),'{}')");
await as(B, "insert into posts(body) values('hola')");
await as(B, "insert into storage.objects values('photos',$1)", [B + '/x.jpg']);
t(
  'a stranger sees nothing',
  (await as(A, 'select * from snapshots')).rows.length == 1 &&
    (await as(A, 'select * from posts')).rows.length == 0 &&
    (await as(A, 'select * from profiles')).rows.length == 1 &&
    (await as(A, 'select * from storage.objects')).rows.length == 0,
);
r = await as(A, 'select request_friend($1)', [code[0].code.toLowerCase()]);
t('request friendship', !r.err, r);
t('a pending request sees no progress', (await as(A, 'select * from snapshots')).rows.length == 1);
r = await as(A, 'update friendships set accepted=true');
t('the requester cannot accept', r.err || r.affectedRows == 0, r);
r = await as(A, 'insert into friendships values($1,$2,true)', [A, C]);
t('friendship cannot be forced', !!r.err, r);
r = await as(B, 'update friendships set accepted=true where from_id=$1', [A]);
t('accept', r.affectedRows == 1, r);
t(
  'a friend can see',
  (await as(A, 'select * from snapshots')).rows.length == 2 &&
    (await as(A, 'select * from posts')).rows.length == 1 &&
    (await as(A, 'select * from storage.objects')).rows.length == 1,
);
const pid = (await as(A, 'select id from posts')).rows[0].id;
r = await as(A, 'insert into cheers(to_id,post_id,body) values($1,$2,$3)', [B, pid, '¡Vamos!']);
t('cheer', !r.err, r);
r = await as(C, 'insert into cheers(to_id,body) values($1,$2)', [B, 'x']);
t('a stranger cannot cheer', !!r.err, r);
r = await as(A, 'insert into cheers(from_id,to_id,body) values($1,$2,$3)', [B, A, 'x']);
t('no impersonation', !!r.err, r);
r = await as(A, 'insert into posts(user_id,body) values($1,$2)', [B, 'x']);
t('cannot post as somebody else', !!r.err, r);
r = await as(A, 'delete from posts');
t('cannot delete what is not yours', r.affectedRows == 0, r);
r = await as(A, "insert into storage.objects values('photos',$1)", [B + '/y.jpg']);
t('cannot upload to another folder', !!r.err, r);
t(
  'a third person still sees nothing',
  (await as(C, 'select * from posts')).rows.length == 0 &&
    (await as(C, 'select * from cheers')).rows.length == 0,
);
r = await as(null, 'select * from profiles');
t('no account, no data', !!r.err, r);
r = await as(null, "select request_friend('x')");
t('no account, no functions', !!r.err, r);
r = await as(
  A,
  'insert into snapshots(user_id,data) values(auth.uid(),\'{"a":1}\') on conflict(user_id) do update set data=excluded.data,user_id=excluded.user_id,updated_at=now()',
);
t('update shared progress', !r.err, r);
await as(B, 'delete from friendships');
t('after unfriending, nothing is visible', (await as(A, 'select * from posts')).rows.length == 0);
const up = (u, ts, v) =>
  as(
    u,
    "insert into records(user_id,year,path,data,ts) values(auth.uid(),2027,'goals/a',$2::jsonb,$1) on conflict(user_id,year,path) do update set user_id=excluded.user_id,year=excluded.year,path=excluded.path,data=excluded.data,ts=excluded.ts",
    [ts, v],
  );
r = await up(A, 100, '{"v":1}');
t('save the planner', !r.err, r);
const s1 = (await as(A, 'select seq from records')).rows[0].seq;
await up(A, 200, '{"v":2}');
await up(A, 150, '{"v":"old"}');
r = (await as(A, 'select data,seq from records')).rows[0];
t('the newest change wins', r.data.v == 2 && r.seq > s1, r);
t('not even a friend reads my planner', (await as(B, 'select * from records')).rows.length == 0);
r = await as(B, "insert into records(user_id,year,path,ts) values($1,2027,'goals/b',1)", [A]);
t('nor writes to it', !!r.err, r);
r = await as(B, 'select delete_account()');
t(
  'delete account',
  !r.err &&
    (await d.query('select * from posts')).rows.length == 0 &&
    (await d.query('select * from auth.users')).rows.length == 2,
  r,
);
console.log(bad ? 'FAILED: ' + bad : 'All rules hold');

process.exit(bad ? 1 : 0);
