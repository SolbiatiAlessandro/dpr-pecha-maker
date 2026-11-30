import assert from 'node:assert/strict';
import {rinchenCandidates, rinchenEvents, rinchenVowelCount} from '../rinchen-pung.js';
let checks = 0;
function check(name, text, expected, options = {}, eventOptions = {}) {
  const events = rinchenEvents(text, eventOptions), before = JSON.stringify(events);
  const actual = rinchenCandidates(events, {eligible:true,...options});
  assert.deepEqual(actual, expected, name);
  assert.equal(JSON.stringify(events), before, name+' must not mutate source');
  checks++;
}
check('ordinary leading syllable', 'བོད།', [3]);
check('one trailing tsheg', 'བོད་།', [4]);
check('second syllable blocks conversion', 'བོད་ཡིག།', []);
check('two vowel signs without tsheg block conversion', 'ཀིཁུ།', []);
check('multiple consonants do not count as vowels', 'བསྒྲགས།', [6]);
check('subjoined stack and vowel', 'སྐུ།', [3]);
check('long precomposed vowel counts once', 'ཀཱི།', [2]);
check('long decomposed vowel counts once', 'ཀཱི།', [3]);
check('two long vowels block conversion', 'ཀཱིུ།', []);
check('explicit Rinchen Pung remains source text', 'ཀ༑ །', []);
check('hard shad terminates eligibility', 'ཀ། །', [], {}, {hardShads:[1]});
check('hard second shad preserves first conversion', 'ཀ། །', [1], {}, {hardShads:[3]});
check('Yang permits separated second shad', 'ཀ། །', [1,3]);
check('Yang disabled leaves second shad ordinary', 'ཀ། །', [1], {yang:false});
check('multiple spaces before Yang shad', 'ཀ།   །', [1,5]);
check('adjacent shads cancel candidate', 'ཀ།།', []);
check('later words do not restart scanning', 'ཀ། ཁ།', [1]);
check('third shad is outside first pair', 'ཀ། ། །', [1,3]);
check('repeated tsheg stops conversion', 'ཀ་་།', []);
check('line gate disables conversion', 'ཀ།', [], {eligible:false});
check('unrecognized first font disables conversion', 'ཀ།', [], {}, {recognized:false});
check('leading shad unresolved by default', '། །', []);
check('leading shad requires explicit context', '། །', [0,2], {leadingShad:true});
check('Latin text is not a Tibetan Unicode syllable', 'ABC།', []);
const changedFont = rinchenEvents('ཀ།');changedFont[1].recognized=false;
assert.deepEqual(rinchenCandidates(changedFont,{eligible:true}),[]);checks++;
for(const [char,n] of [['ཀ',0],['ྐ',0],['ཱ',0],['ི',1],['ུ',1],['ཱུ',1],['ཱི',1],['ེ',1],['ཻ',1],['ོ',1],['ཽ',1],['ྀ',1],['ཾ',0]]) {assert.equal(rinchenVowelCount(char),n,char);checks++;}
console.log(`PASS: ${checks} Rinchen Pung analyzer assertions; source events unchanged; rendering not connected.`);
