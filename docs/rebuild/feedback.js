// Guided feedback, with no model, provider account or API key in the browser.
const endpoint = 'https://pecha-feedback.lessand-ro.chatgpt.site/feedback';
const key = 'pechamaker-feedback-draft-v1';
const initial = () => ({step:'kind',id:crypto.randomUUID(),kind:'',summary:'',details:'',contact:'',context:'MakePecha web · 2026-12-01'});
let draft=initial(),busy=false;
try {const saved=JSON.parse(localStorage.getItem(key));if(saved&&['kind','summary','details','contact','review','sent'].includes(saved.step)&&typeof saved.id==='string')draft={...draft,...saved};}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(draft));}catch{}};
const launcher=document.createElement('button');launcher.id='feedback-launcher';launcher.type='button';
launcher.setAttribute('aria-controls','pecha-assistant');launcher.setAttribute('aria-expanded','false');
launcher.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 3V6a2 2 0 0 1 2-2Z"/><path d="M7 9h10M7 13h7"/></svg> MakePecha Assistant <small>How is it going?</small>';
const panel=document.createElement('aside');panel.id='pecha-assistant';panel.hidden=true;panel.setAttribute('aria-labelledby','assistant-title');
panel.innerHTML=`<header><div><h2 id="assistant-title">MakePecha Assistant</h2><span>Guided feedback</span></div><button type="button" id="feedback-close" aria-label="Close assistant">×</button></header>
  <div class="assistant-body"><p class="assistant-welcome">How is MakePecha going? Tell us about a bug, a feature you need, or what’s working well.</p>
  <div id="feedback-conversation"></div><form id="feedback-form"><label for="feedback-answer" id="feedback-question"></label><textarea id="feedback-answer" rows="3" maxlength="2000"></textarea><div id="feedback-options"></div><div class="feedback-actions"><button type="submit" id="feedback-next">Continue</button><button type="button" id="feedback-restart">Start over</button></div></form>
  <p id="feedback-status" role="status"></p><p class="feedback-privacy">This guided chat collects feedback; it does not generate AI replies. Only the report you choose to send is shared privately with the MakePecha team. Your document is never uploaded. Contact details are optional.</p></div>`;
document.body.append(launcher,panel);
const $=s=>panel.querySelector(s);
const text=(tag,content,className)=>{const el=document.createElement(tag);el.textContent=content;if(className)el.className=className;return el;};
function open(){panel.hidden=false;launcher.setAttribute('aria-expanded','true');render();($('#feedback-options button')||$('#feedback-answer')).focus();}
function close(){panel.hidden=true;launcher.setAttribute('aria-expanded','false');launcher.focus();}
launcher.onclick=()=>panel.hidden?open():close();$('#feedback-close').onclick=close;
panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close();});
$('#feedback-restart').onclick=()=>{if(busy)return;draft=initial();save();$('#feedback-status').textContent='';render();};
function render(){
  const history=$('#feedback-conversation');history.replaceChildren();
  if(draft.kind)history.append(text('p',{bug:'Report a bug',feature:'Request a feature',general:'General feedback'}[draft.kind],'feedback-user'));
  for(const [field,label] of [['summary','Your feedback'],['details','More detail'],['contact','Contact']])if(draft[field])history.append(text('p',label+': '+draft[field],'feedback-user'));
  const input=$('#feedback-answer'),question=$('#feedback-question'),options=$('#feedback-options'),next=$('#feedback-next');
  options.replaceChildren();input.hidden=!['summary','details','contact'].includes(draft.step);input.value=draft[draft.step]||'';input.required=draft.step==='summary';input.maxLength=draft.step==='details'?4000:draft.step==='contact'?200:2000;
  next.hidden=['kind','sent'].includes(draft.step);next.disabled=busy;
  $('#feedback-restart').hidden=draft.step==='kind';$('#feedback-restart').disabled=busy;
  question.textContent=({kind:'What would you like to share?',summary:draft.kind==='bug'?'What went wrong?':draft.kind==='feature'?'What would you like MakePecha to do?':'What has your experience been like?',details:draft.kind==='bug'?'What did you expect, what happened, and how can we reproduce it? (Optional)':'How would this help your work? (Optional)',contact:'Where can we follow up? Email or another contact is optional.',review:'Here is your report. Ready to send it privately to the team?',sent:'Thank you. Your feedback has been saved for the team to review.'})[draft.step];
  next.textContent=draft.step==='review'?(busy?'Sending…':'Send feedback'):draft.step==='summary'?'Continue':'Continue / skip';
  if(draft.step==='kind')for(const [kind,label] of [['bug','Report a bug'],['feature','Request a feature'],['general','Share feedback']]){const b=text('button',label);b.type='button';b.onclick=()=>{draft.kind=kind;draft.step='summary';save();render();input.focus();};options.append(b);}
  if(draft.step==='review'){const b=text('button','Edit report');b.type='button';b.onclick=()=>{draft.step='summary';save();render();input.value=draft.summary;input.focus();};options.append(b);}
  if(draft.step==='sent')history.append(text('p','Reference: '+draft.id.slice(0,8),'feedback-reference'));
}
$('#feedback-form').onsubmit=async event=>{
  event.preventDefault();if(busy)return;
  const input=$('#feedback-answer');
  if(['summary','details','contact'].includes(draft.step)){
    const value=input.value.trim();if(draft.step==='summary'&&!value){input.setCustomValidity('Please add a short description.');input.reportValidity();return;}
    draft[draft.step]=value;draft.step={summary:'details',details:'contact',contact:'review'}[draft.step];save();render();if(!input.hidden)input.focus();return;
  }
  if(draft.step!=='review')return;
  busy=true;$('#feedback-status').textContent='Sending your report…';render();
  try{
    const {id,kind,summary,details,contact,context}=draft;
    const result=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,kind,summary,details,contact,context}),signal:AbortSignal.timeout(20000)});
    const data=await result.json();if(!result.ok||!data.ok||data.id!==id)throw Error(data.error||'Your report could not be saved.');
    draft.step='sent';save();$('#feedback-status').textContent='Report received.';
  }catch(e){$('#feedback-status').textContent=(e.name==='TimeoutError'?'The connection timed out.':e.message)+' Your draft is kept here. Please try Send feedback again.';}
  finally{busy=false;render();}
};
$('#feedback-answer').oninput=()=>{$('#feedback-answer').setCustomValidity('');if(['summary','details','contact'].includes(draft.step)){draft[draft.step]=$('#feedback-answer').value;save();}};
render();
