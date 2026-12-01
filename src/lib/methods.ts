// Çok kriterli karar verme yöntemleri. Hepsi n x m karar matrisi (tüm kriterler fayda yönlü, 0-1)
// ve toplamı 1 olan ağırlık vektörü alır, her alternatif için 0-100 arası puan döndürür.

export type Matrix = number[][];

const colMax = (X: Matrix, j: number) => Math.max(...X.map((r) => r[j]));
const colMin = (X: Matrix, j: number) => Math.min(...X.map((r) => r[j]));

export function weightedSum(X: Matrix, w: number[]): number[] {
  return X.map((r) => 100 * r.reduce((s, x, j) => s + x * w[j], 0));
}

export function topsis(X: Matrix, w: number[]): number[] {
  const m = w.length;
  const norm = Array.from({ length: m }, (_, j) => Math.sqrt(X.reduce((s, r) => s + r[j] ** 2, 0)) || 1);
  const V = X.map((r) => r.map((x, j) => (x / norm[j]) * w[j]));
  const best = Array.from({ length: m }, (_, j) => colMax(V, j));
  const worst = Array.from({ length: m }, (_, j) => colMin(V, j));
  return V.map((r) => {
    const dp = Math.hypot(...r.map((x, j) => x - best[j]));
    const dn = Math.hypot(...r.map((x, j) => x - worst[j]));
    return dp + dn === 0 ? 0 : (100 * dn) / (dp + dn);
  });
}

/** VIKOR: grup faydası (S) ile en büyük pişmanlığı (R) v = 0.5 ile birleştirir. */
export function vikor(X: Matrix, w: number[], v = 0.5): number[] {
  const m = w.length;
  const best = Array.from({ length: m }, (_, j) => colMax(X, j));
  const worst = Array.from({ length: m }, (_, j) => colMin(X, j));
  const S: number[] = [], R: number[] = [];
  for (const r of X) {
    let s = 0, mx = 0;
    for (let j = 0; j < m; j++) {
      const span = best[j] - worst[j];
      const t = span ? (w[j] * (best[j] - r[j])) / span : 0;
      s += t; mx = Math.max(mx, t);
    }
    S.push(s); R.push(mx);
  }
  const sMin = Math.min(...S), sMax = Math.max(...S), rMin = Math.min(...R), rMax = Math.max(...R);
  return S.map((s, i) => {
    const qs = sMax > sMin ? (s - sMin) / (sMax - sMin) : 0;
    const qr = rMax > rMin ? (R[i] - rMin) / (rMax - rMin) : 0;
    return 100 * (1 - (v * qs + (1 - v) * qr));
  });
}
