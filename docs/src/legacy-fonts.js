// Font-family recognition is separate from available Unicode conversion maps.
const LegacyFonts = (() => {
  // Original Sambhota families: eight base slots, three suffixed sets,
  // and vowel/symbol slots. Exact boundaries and ASCII case folding only.
  const isSambhotaFont = name => typeof name === 'string' && /^(?:Dedris|Ededris|Drutsa|Khamdris|Ume)-(?:[a-h][1-3]?|vowa|syma)$/i.test(name);
  return {isSambhotaFont};
})();
if (typeof module !== 'undefined') module.exports = LegacyFonts;
