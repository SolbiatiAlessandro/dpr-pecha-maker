const assert = require('node:assert/strict');
const PdfRead = require('../src/pdfread.js');
const page = [
 {text:'བོད་ཡིག',size:28,tibetan:true},
 {text:'བོད་ཡིག་',size:12,tibetan:true},
 {text:'{page}<script>literal text</script>',size:12,tibetan:false},
 {text:'བོད་ཡིག།',size:12,tibetan:true},
];
const mixed=PdfRead.compose([page],true),tibetan=PdfRead.compose([page],false);
assert.equal(mixed.title,'བོད་ཡིག');assert(mixed.body.includes('{page}<script>literal text</script>'));
assert(!tibetan.body.includes('<script>'));assert(mixed.text.startsWith('{c}{28}'+mixed.title));
assert.deepEqual(PdfRead.compose([],false),{text:'',title:'',body:''});
const broken=PdfRead.lineRecord('ཆོས་\u0000ེ་དང་',12);
assert.equal(PdfRead.repairPage([broken],['ཆོས','རྗེ','དང'],true).filled,1);
assert.equal(PdfRead.isDamaged('བསྒྲུབས'),false);
console.log('PASS: structured PDF title/body, mixed text, literal markup, empty text and Tibetan repair.');
