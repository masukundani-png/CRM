import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
// Runs the migrations on an in-memory Postgres with stand-ins for Supabase's auth and storage, then tries to break the rules.

const OWN='11111111-1111-1111-1111-111111111111',MGR='22222222-2222-2222-2222-222222222222',MGR2='44444444-4444-4444-4444-444444444444',NOBODY='33333333-3333-3333-3333-333333333333';
let pass=0,fail=0;
const db=new PGlite();
async function as(uid){await db.exec('reset role');if(uid){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role authenticated');}else{await db.query("select set_config('request.jwt.claim.sub','',false)");await db.exec('set role anon');}}
async function ok(name,fn){try{await fn();pass++;console.log('  ok  ',name)}catch(e){fail++;console.log('  FAIL',name,'-',e.message)}}
async function rejects(name,sql,params,re){await ok(name,async()=>{let err=null;try{await db.query(sql,params||[])}catch(e){err=e}if(!err)throw new Error('expected an error');if(re&&!re.test(err.message))throw new Error('wrong error: '+err.message)})}
async function zero(name,sql,params){await ok(name,async()=>{const r=await db.query(sql,params||[]);if((r.affectedRows??r.rows.length)!==0)throw new Error('expected 0 rows, got '+(r.affectedRows??r.rows.length))})}
(async()=>{
await db.exec(`
create role anon nologin; create role authenticated nologin;
grant usage on schema public to anon, authenticated;
create schema auth; create schema storage;
grant usage on schema auth, storage to anon, authenticated;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
grant select, insert on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
grant execute on function storage.foldername(text) to authenticated;
`);
for (const f of ['0001_profiles.sql', '0002_crm.sql', '0001_profiles.sql']) await db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
await db.exec(`insert into auth.users(id,email) values ('${OWN}','owner@x.co'),('${MGR}','mgr@x.co'),('${MGR2}','mgr2@x.co'),('${NOBODY}','none@x.co');`);
await db.exec(`delete from public.profiles where id='${NOBODY}'; update public.profiles set role='Owner' where id='${OWN}';`);
console.log('profiles:',(await db.query('select email,role from public.profiles order by email')).rows.map(r=>r.email+':'+r.role).join(' '));

console.log('\nprofiles');
await as(MGR);
await zero('manager cannot promote self',`update public.profiles set role='Owner' where id='${MGR}'`);
await as(NOBODY);
await ok('user without profile sees no profiles',async()=>{if((await db.query('select * from public.profiles')).rows.length)throw new Error('saw rows')});


const q=async(sql,p)=>(await db.query(sql,p)).rows;
console.log('\ncrm');
await as(MGR);
await ok('manager adds a company; owner_id is forced',async()=>{const r=(await q(`insert into public.crm_companies(id,owner_id,data) values ('comp_1','${OWN}','{"name":"Acme"}') returning owner_id`))[0];if(r.owner_id!==MGR)throw new Error('owner spoofed')});
await rejects('company needs a name',`insert into public.crm_companies(id,data) values ('comp_2','{"name":" "}')`,[],/name is required/);
await rejects('id must be a safe string',`insert into public.crm_companies(id,data) values ('a b','{"name":"X"}')`,[],/check/);
await rejects('data must be an object',`insert into public.crm_companies(id,data) values ('comp_3','[1]')`,[],/name is required|check/);
await ok('deal accepted',async()=>{await db.query(`insert into public.crm_deals(id,data) values ('deal_1','{"title":"Big","stage":"Proposal","value":50000,"probability":60,"priority":"High"}')`)});
await rejects('deal stage must be known',`insert into public.crm_deals(id,data) values ('deal_2','{"title":"x","stage":"Won-ish","value":1}')`,[],/Unknown deal stage/);
await rejects('deal value cannot be negative',`insert into public.crm_deals(id,data) values ('deal_3','{"title":"x","stage":"Lead","value":-5}')`,[],/negative/);
await rejects('probability 0-100',`insert into public.crm_deals(id,data) values ('deal_4','{"title":"x","stage":"Lead","value":5,"probability":150}')`,[],/between 0 and 100/);
await ok('another staff member can move the deal stage',async()=>{await as(OWN);await db.query(`update public.crm_deals set data = data || '{"stage":"Negotiation"}' where id='deal_1'`);const r=(await q(`select owner_id, data->>'stage' s from public.crm_deals where id='deal_1'`))[0];if(r.s!=='Negotiation'||r.owner_id!==MGR)throw new Error(JSON.stringify(r))});
await ok('cannot change the id or owner by update',async()=>{await as(MGR2);await db.query(`update public.crm_deals set id='deal_x', owner_id='${MGR2}' where id='deal_1'`);const r=(await q(`select id, owner_id from public.crm_deals`))[0];if(r.id!=='deal_1'||r.owner_id!==MGR)throw new Error(JSON.stringify(r))});
await ok('someone else cannot delete a record they did not make',async()=>{await as(MGR2);const r=await db.query(`delete from public.crm_deals where id='deal_1'`);if(r.affectedRows!==0)throw new Error('deleted')});
await ok('the Owner can delete any record',async()=>{await as(OWN);const r=await db.query(`delete from public.crm_deals where id='deal_1'`);if(r.affectedRows!==1)throw new Error('not deleted')});
await as(MGR);
await ok('maker can delete their own record',async()=>{const r=await db.query(`delete from public.crm_companies where id='comp_1'`);if(r.affectedRows!==1)throw new Error('not deleted')});
await rejects('task status must be known',`insert into public.crm_tasks(id,data) values ('task_1','{"title":"x","status":"Maybe"}')`,[],/Unknown task status/);
await ok('activity log is write-once',async()=>{await db.query(`insert into public.crm_activities(id,data) values ('act_1','{"summary":"Called"}')`);let e=null;try{await db.query(`update public.crm_activities set data='{"summary":"Edited"}'`)}catch(x){e=x}if(!e||!/cannot be edited/.test(e.message))throw new Error('expected write-once: '+(e&&e.message))});
await ok('any staff can create the workspace profile once',async()=>{await db.query(`insert into public.crm_profile(id,data) values ('workspace','{"displayName":"X","currency":"USD"}')`)});
await rejects('profile id is fixed',`insert into public.crm_profile(id,data) values ('other','{}')`,[],/duplicate|check/);
await ok('manager changing settings changes nothing',async()=>{let e=null;try{const r=await db.query(`update public.crm_profile set data='{"currency":"EUR"}'`);if(r.affectedRows!==0)throw new Error('changed')}catch(x){e=x}if(e&&e.message==='changed')throw e});
await as(OWN);
await ok('Owner changes settings',async()=>{await db.query(`update public.crm_profile set data='{"displayName":"X","currency":"EUR"}'`)});
await rejects('unknown currency rejected',`update public.crm_profile set data='{"currency":"ZZZ"}'`,[],/Unknown currency/);
await as(NOBODY);
await ok('non-staff sees nothing',async()=>{for(const t of['crm_companies','crm_deals','crm_activities','crm_profile'])if((await q('select * from public.'+t)).length)throw new Error('saw '+t)});
await rejects('non-staff cannot add',`insert into public.crm_companies(id,data) values ('comp_9','{"name":"X"}')`,[],/row-level security/);
await as(null);
await rejects('anonymous cannot read',`select * from public.crm_deals`,[],/permission denied/);
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
