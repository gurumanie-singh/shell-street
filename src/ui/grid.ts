// Works out how big a letter is, so that a classic 80 by 24 terminal fills the window.

export interface Grid {
  cols: number;
  /** Whole rows that fit in the window. */
  rows: number;
  /** Width of one letter in CSS pixels. Rows are twice as tall. */
  cw: number;
}

const WIDE = 80;

export function measure(width: number, height: number, dpr: number): Grid {
  const margin = width < 700 ? 8 : 24;
  const room = width - margin * 2;
  const wanted = Math.min(room / WIDE, height / 50, 26);
  // An art pixel is half a letter, so letters are kept an even number of device pixels wide.
  const snap = (v: number) => Math.max(1, Math.floor((v * dpr) / 2)) * (2 / dpr);
  if (wanted >= 8.5) {
    const cw = snap(wanted);
    return { cols: WIDE, rows: Math.floor(height / (cw * 2)), cw };
  }
  // Too narrow for 80 letters: keep them readable and show fewer.
  const cols = Math.max(34, Math.min(WIDE, Math.floor(room / 9)));
  const cw = Math.max(1, Math.floor((room / cols) * dpr)) / dpr;
  return { cols, rows: Math.floor(height / (cw * 2)), cw };
}
