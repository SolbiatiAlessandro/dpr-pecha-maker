import assert from 'node:assert/strict';
import {nativeSelectedDeletion} from '../rebuild/native-selection.js';
const f=(op,a,b=127,c=127)=>[17,op,a,b,c,17],fn=f(32,0),fn1=f(32,1),size=f(33,127,24,0),bold=f(35,1),off=f(35,0),stack=[20,127,1,180,127,20],tab=f(72,1);
let count=0;
function check(name,bytes,from,to,want,caret){
 const source={tokens:bytes.map((bytes,i)=>({id:'n'+i,bytes}))},before=structuredClone(source);
 const result=nativeSelectedDeletion(source,from,to);assert.deepEqual(result.tokens.map(t=>t.bytes),want,name);assert.equal(result.at,caret,name+' caret');assert.deepEqual(source,before,name+' immutable');assert(result.tokens.every(t=>source.tokens.includes(t)),name+' surviving identity');count++;
}
check('interior font change persists',[fn,[65],[66],fn1,[67],[90]],2,5,[fn,[65],fn1,[90]],2);
check('text-only deletion cleans redundant font before selection',[fn,[65],fn,[66],[67],[68],[90]],4,6,[fn,[65],[66],[90]],3);
check('adjacent styles collapse to last payload',[fn,[65],[66],bold,off,[67],[90]],2,6,[fn,[65],off,[90]],2);
check('text after an active style keeps it',[fn,bold,[65],[66],off,[67],[90]],3,6,[fn,bold,[65],off,[90]],3);
check('leading default reset is removed',[off,fn,[65],[66],[90]],3,4,[fn,[65],[90]],2);
check('color default requires all three zero channels',[f(34,0,0,0),f(34,0,1,0),fn,[65],[66],[90]],4,5,[f(34,0,1,0),fn,[65],[90]],3);
check('payload padding affects redundancy',[fn,bold,[65],f(35,1,19,27),[66],[67],[90]],5,6,[fn,bold,[65],f(35,1,19,27),[66],[90]],5);
check('stack and both tab forms delete',[fn,[65],[66],stack,tab,[9],[67],[90]],2,7,[fn,[65],[90]],2);
check('EOF truncates selected styles and skips cleanup',[fn,[65],fn,[66],bold,[67],[90]],3,7,[fn,[65],fn],3);
check('LF does not consume style',[fn,bold,[10],off,[65],[66],[90]],5,6,[fn,[10],off,[65],[90]],4);
check('CR consumes style',[fn,bold,[13],off,[65],[66],[90]],5,6,[fn,bold,[13],off,[65],[90]],5);
check('stack consumes style',[fn,bold,stack,off,[65],[66],[90]],5,6,[fn,bold,stack,off,[65],[90]],5);
check('font tab does not consume style',[fn,bold,tab,off,[65],[66],[90]],5,6,[fn,tab,off,[65],[90]],4);
check('size cleanup preserves final command identity',[fn,size,[65],size,[66],[67],[90]],5,6,[fn,size,[65],[66],[90]],4);
for(const [from,to]of [[-1,1],[0,0],[1,0],[0,2],[.5,1]])assert.equal(nativeSelectedDeletion({tokens:[{id:'n0',bytes:[65]}]},from,to),null);
console.log(`PASS: ${count} native selected-deletion/cleanup fixtures, EOF, source identity, caret, payload comparisons and invalid ranges.`);
