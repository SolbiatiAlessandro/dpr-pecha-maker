const origins = new Set(['https://makepecha.com','https://www.makepecha.com','https://pechamaker-rebuild-demo.lessand-ro.chatgpt.site']);
const response = (data, status=200, origin='') => new Response(JSON.stringify(data), {status,headers:{
  'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  ...(origins.has(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})
}});
export function validateFeedback(value) {
  if (!value || !['bug','feature','general'].includes(value.kind)) throw Error('Choose a feedback type.');
  const result = {kind:value.kind};
  for (const [key,max,required] of [['summary',2000,true],['details',4000,false],['contact',200,false],['context',300,false]]) {
    if (typeof value[key] !== 'string' || value[key].length>max || (required&&!value[key].trim())) throw Error('Please shorten or complete your feedback.');
    result[key]=value[key].trim();
  }
  if (typeof value.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(value.id)) throw Error('Invalid submission ID. Please start a new report.');
  return {id:value.id,...result};
}
async function hash(value) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function authorized(request, env) {
  if (!env.FEEDBACK_ADMIN_TOKEN) return false;
  // Hashes avoid length differences and compare every byte.
  const a=await hash(request.headers.get('Authorization')||''),b=await hash('Bearer '+env.FEEDBACK_ADMIN_TOKEN);
  let diff=0; for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
}
export default {async fetch(request, env) {
  const url=new URL(request.url),origin=request.headers.get('Origin')||'';
  try {
    if (url.pathname==='/health' && request.method==='GET') {
      await env.DB.prepare('SELECT id FROM feedback LIMIT 1').first();
      return response({ok:true},200,origin);
    }
    if (url.pathname==='/admin/feedback') {
      if (!await authorized(request,env)) return response({error:'Unauthorized'},401);
      if (request.method!=='GET') return response({error:'Method not allowed'},405);
      const after=url.searchParams.get('after')||'1970-01-01T00:00:00.000Z';
      if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(after)) return response({error:'Invalid cursor'},400);
      const afterId=url.searchParams.get('after_id')||'';
      if(afterId && !/^[0-9a-f-]{36}$/i.test(afterId))return response({error:'Invalid cursor'},400);
      const rows=await env.DB.prepare('SELECT * FROM feedback WHERE created > ? OR (created = ? AND id > ?) ORDER BY created ASC, id ASC LIMIT 200').bind(after,after,afterId).all();
      return response({feedback:rows.results});
    }
    if (url.pathname!=='/feedback') return response({service:'PechaMaker feedback',privacy:'Reports are private. Only feedback explicitly submitted in the assistant is collected; documents are never uploaded.'});
    if (!origins.has(origin)) return response({error:'Use the assistant on makepecha.com.'},403);
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
    if (request.method!=='POST') return response({error:'Method not allowed'},405,origin);
    if (!(request.headers.get('Content-Type')||'').startsWith('application/json')) return response({error:'JSON required'},415,origin);
    // Stream a bounded body, including when Content-Length is missing or false.
    const reader=request.body?.getReader(); let text='',bytes=0; const decoder=new TextDecoder();
    if (!reader) return response({error:'Empty report'},400,origin);
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16000){await reader.cancel();return response({error:'Report too large'},413,origin);}text+=decoder.decode(value,{stream:true});} text+=decoder.decode();
    let data; try{data=validateFeedback(JSON.parse(text));}catch(e){return response({error:e.message},400,origin);}
    const day=new Date().toISOString().slice(0,10),now=new Date().toISOString();
    const ip=await hash(day+':'+(request.headers.get('CF-Connecting-IP')||'unknown')+':'+env.FEEDBACK_ADMIN_TOKEN);
    const keys=[day+':all',day+':'+ip];
    const limits=await env.DB.batch(keys.map(key=>env.DB.prepare('INSERT INTO limits (key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(key,day)));
    if (limits[0].results[0].count>1000||limits[1].results[0].count>30) return response({error:'Too many reports today. Your draft is kept; please try again tomorrow.'},429,origin);
    // A stable client ID makes retry after a lost connection idempotent.
    await env.DB.prepare('INSERT OR IGNORE INTO feedback (id,created,kind,summary,details,contact,context) VALUES (?,?,?,?,?,?,?)').bind(data.id,now,data.kind,data.summary,data.details,data.contact,data.context).run();
    await env.DB.prepare('DELETE FROM limits WHERE expires < ?').bind(day).run();
    return response({ok:true,id:data.id},201,origin);
  } catch {return response({error:'Feedback is temporarily unavailable. Your draft is kept; please try again.'},503,origin);}
}};
