import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from './worker.js';
const db=new DatabaseSync(':memory:');
for(const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')))db.exec(readFileSync('drizzle/'+name,'utf8'));
const DB={prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}},async batch(items){return Promise.all(items.map(i=>i.all()))}};
const env={DB,FEEDBACK_ADMIN_TOKEN:'test-secret-only'};
const origin='https://makepecha.com';
const report={id:crypto.randomUUID(),kind:'bug',summary:'Test only',details:'Expected x, got y',contact:'',context:'release test'};
const call=(path,init={})=>worker.fetch(new Request('https://feedback.example'+path,init),env);
const post=(data=report,extra={})=>call('/feedback',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(data)});
test('durable, private, idempotent report collection',async()=>{
  let r=await post();assert.equal(r.status,201);assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal((await r.json()).id,report.id);
  assert.equal((await post()).status,201);
  assert.equal(db.prepare('SELECT count(*) AS n FROM feedback').get().n,1);
  assert.equal((await call('/admin/feedback')).status,401);
  assert.equal((await call('/admin/feedback',{headers:{Authorization:'Bearer wrong'}})).status,401);
  r=await call('/admin/feedback',{headers:{Authorization:'Bearer test-secret-only'}});
  assert.equal((await r.json()).feedback[0].summary,'Test only');
});
test('bounds, CORS and rate limiting',async()=>{
  assert.equal((await post(report,{Origin:'https://other.example'})).status,403);
  assert.equal((await post({...report,summary:''})).status,400);
  assert.equal((await post({...report,summary:'x'.repeat(2001)})).status,400);
  assert.equal((await post({...report,details:'x'.repeat(20000)})).status,413);
  const options=await call('/feedback',{method:'OPTIONS',headers:{Origin:origin}});assert.equal(options.status,204);
  for(let i=0;i<30;i++)await post({...report,id:crypto.randomUUID()});
  assert.equal((await post()).status,429);
});
test('database outage never acknowledges a saved report',async()=>{
  const broken={...env,DB:{prepare(){throw Error('DB unavailable')}}};
  const r=await worker.fetch(new Request('https://feedback.example/health'),broken);assert.equal(r.status,503);
});
