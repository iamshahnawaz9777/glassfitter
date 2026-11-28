/**
 * Multi-unit dimension formatters (mm / inch / feet) for fitter shop-floor reports.
 */
export const mmToAll = (mm: number): string => {
  if (!mm && mm !== 0) return '0';
  const inches = mm / 25.4;
  const feet = Math.floor(inches / 12);
  const remInches = inches % 12;
  return `${mm} mm / ${inches.toFixed(2)}" / ${feet}'${remInches.toFixed(1)}"`;
};

export const dimToAll = (dimStr: string): string => {
  if (!dimStr) return '';
  const parts = dimStr.toUpperCase().split('X').map(s => parseFloat(s.trim()) || 0);
  const w = parts[0] || 0;
  const h = parts[1] || 0;
  const wIn = w / 25.4;
  const hIn = h / 25.4;
  const wFt = Math.floor(wIn / 12);
  const wRem = wIn % 12;
  const hFt = Math.floor(hIn / 12);
  const hRem = hIn % 12;
  return `${w}×${h} mm / ${wIn.toFixed(2)}"×${hIn.toFixed(2)}" / ${wFt}'${wRem.toFixed(1)}"×${hFt}'${hRem.toFixed(1)}"`;
};

export const mtrToAll = (mtr: number): string => {
  if (!mtr && mtr !== 0) return '0';
  const mm = Math.round(mtr * 1000);
  const inches = mm / 25.4;
  const feet = Math.floor(inches / 12);
  const remInches = inches % 12;
  return `${mm} mm / ${inches.toFixed(2)}" / ${feet}'${remInches.toFixed(1)}"`;
};
