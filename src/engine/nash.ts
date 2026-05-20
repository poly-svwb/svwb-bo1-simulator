export function solveNash2x2(
  m00: number, m01: number, m10: number, m11: number
): [p: number, q: number, v: number] {
  const denom = m00 - m01 - m10 + m11;
  if (Math.abs(denom) > 1e-12) {
    const p = (m11 - m10) / denom;
    const q = (m11 - m01) / denom;
    if (p >= 0 && p <= 1 && q >= 0 && q <= 1) {
      const v = p * m00 + (1 - p) * m10;
      return [p, q, v];
    }
  }

  const equilibria: [number, number, number][] = [];
  for (const pTry of [0, 1]) {
    for (const qTry of [0, 1]) {
      const vTry = pTry * qTry * m00 + pTry * (1 - qTry) * m01
                 + (1 - pTry) * qTry * m10 + (1 - pTry) * (1 - qTry) * m11;
      const v0 = qTry * m00 + (1 - qTry) * m01;
      const v1 = qTry * m10 + (1 - qTry) * m11;
      const rowBR = v0 >= v1 - 1e-12 ? 1 : 0;
      const c0 = pTry * m00 + (1 - pTry) * m10;
      const c1 = pTry * m01 + (1 - pTry) * m11;
      const colBR = c0 <= c1 + 1e-12 ? 1 : 0;
      if (Math.abs(rowBR - pTry) < 1e-9 && Math.abs(colBR - qTry) < 1e-9) {
        equilibria.push([pTry, qTry, vTry]);
      }
    }
  }
  if (equilibria.length > 0) {
    const best = equilibria.reduce((a, b) => b[2] > a[2] ? b : a);
    return best;
  }

  const v0mm = Math.min(m00, m01);
  const v1mm = Math.min(m10, m11);
  if (v0mm >= v1mm) {
    return [1, m00 <= m01 ? 1 : 0, v0mm];
  } else {
    return [0, m10 <= m11 ? 1 : 0, v1mm];
  }
}
