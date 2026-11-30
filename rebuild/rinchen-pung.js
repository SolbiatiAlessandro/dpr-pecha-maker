// Unicode adaptation of the original line-local conversion state machine.
// This analyzer is deliberately not connected to rendering yet: callers must
// resolve native page/line eligibility and supply original (unconverted) text.
const vowelSigns = /[\u0f72\u0f74\u0f7a-\u0f7d\u0f80]/gu;
export function rinchenVowelCount(character) {
  // Decompose long I/U and vocalic forms without changing source offsets.
  // A long-vowel length mark alone does not add another vowel. Legacy fonts
  // can pack multiple signs into one unclassified glyph; this Unicode count
  // deliberately does not claim byte-for-byte equivalence for those forms.
  return (character.normalize('NFD').match(vowelSigns) || []).length;
}

// Events represent original characters, in visual-line order. `offset` is an
// opaque source position returned unchanged. Font transitions must be supplied
// by the caller; false recognition, hard shads and explicit Rinchen Pung shads
// stop automatic conversion. Static native character ordinals are 1-based, so a leading shad is eligible
// too; adjacent double shads still cancel. Runtime verification remains open.
export function rinchenCandidates(events, {eligible = false, yang = true, leadingShad = true} = {}) {
  if (!eligible || !events.length || events[0].recognized !== true) return [];
  let state = 2, vowels = 0, tsheg = false, seenLetter = false;
  const candidates = [];
  let firstIndex = -1;
  for (let i = 0; i < events.length && state; i++) {
    const event = events[i], char = event.text;
    if (event.hard || char === '༑' || char === '༔') break;
    if (char === ' ') {
      if (state === 1 && !yang) break;
      continue;
    }
    if (event.recognized !== true) break;
    if (char === '་' || char === '༌') {
      if (tsheg) break;
      tsheg = true;
      continue;
    }
    if (char === '།') {
      // Adjacent double shads cancel the first candidate as well. A spaced
      // second shad is allowed by Yang; a third shad is outside this pair.
      if (firstIndex === i - 1 && candidates.length) return [];
      if (!seenLetter && !leadingShad) break;
      candidates.push(event.offset);
      firstIndex = i;
      state = state === 2 ? 1 : 0;
      continue;
    }
    if (state === 1 || tsheg || !/^[\u0f40-\u0f6c\u0f71-\u0f84\u0f90-\u0fbc]$/u.test(char)) break;
    if (/[\u0f40-\u0f6c\u0f90-\u0fbc]/u.test(char)) seenLetter = true;
    vowels += rinchenVowelCount(char);
    if (vowels >= 2) break;
  }
  return candidates;
}

// Convenience for synthetic Unicode specimens. Production callers must retain
// font/run recognition and hard-shad metadata from the document model.
export function rinchenEvents(text, {recognized = true, hardShads = []} = {}) {
  const hard = new Set(hardShads), events = [];
  let offset = 0;
  for (const char of text) {
    events.push({text:char, offset, recognized, hard:hard.has(offset)});
    offset += char.length;
  }
  return events;
}

// Static 2.9 gate: documentLine is the 1-based global line-record index, not
// the line within its page. The older guide describes title-page first lines
// differently; native runtime confirmation remains necessary before UI parity.
export function rinchenLineEligible({enabled = false, titlePages = false, afterYigo = false} = {},
  {documentLine, pecha = false, title = false, yigoShad = false} = {}) {
  if (!enabled || !Number.isInteger(documentLine) || documentLine < 1) return false;
  if (yigoShad && !afterYigo) return false;
  if (!pecha) return documentLine !== 1;
  if (title) return documentLine !== 1 && titlePages;
  return true;
}
