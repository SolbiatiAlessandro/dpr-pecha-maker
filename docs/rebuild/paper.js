export const marginSides = ['top', 'bottom', 'left', 'right'];
// Early web documents had one shared margin. Keep that representation readable.
export function paperMargins(paper) {
  return paper.margins ?? Object.fromEntries(marginSides.map(side => [side, paper.margin]));
}
export function normalizePaperMargins(value) {
  if (value == null) return null;
  if (typeof value !== 'object' || Array.isArray(value) ||
      marginSides.some(side => !Object.hasOwn(value, side) || !Number.isFinite(value[side]) || value[side] < 0))
    throw Error('Paper margins must contain non-negative top, bottom, left and right values.');
  return Object.fromEntries(marginSides.map(side => [side, value[side]]));
}
