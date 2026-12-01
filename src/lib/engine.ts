import fs from "node:fs";
import path from "node:path";
import * as M from "./methods";
import { readJsonFile, writeJsonFile } from "./persistence";

export type Candidate = {
  ID: number; bg: string; A1: number; A2: number; B1: number; B2: number; DR1: number; DR2: number;
  age: number; dialysis: number; cPRA: number; Tier: string; MS: number; RRI: string; urgent: number;
};
export type Donor = {
  ID: number; bg: string; A1: number; A2: number; B1: number; B2: number; DR1: number; DR2: number;
  age: number; DRI: string;
};
export type Weights = { hla: number; cpra: number; dialysis: number; ms: number; risk: number; age: number };
export type Method = "weighted" | "ahp" | "topsis" | "ahptopsis" | "vikor";
export const METHODS: Method[] = ["weighted", "ahp", "topsis", "ahptopsis", "vikor"];
/** Ağırlıklarını AHP matrisinden alan yöntemler */
const AHP_WEIGHTED: Method[] = ["ahp", "ahptopsis"];
export const RECOMMENDED: Method = "ahptopsis";
const SCORERS: Record<Method, (X: M.Matrix, w: number[]) => number[]> = {
  weighted: M.weightedSum, ahp: M.weightedSum, topsis: M.topsis, ahptopsis: M.topsis, vikor: M.vikor,
};

export const CRITERIA = ["hla", "cpra", "dialysis", "ms", "risk", "age"] as const;
export const DEFAULT_WEIGHTS: Weights = { hla: 30, cpra: 15, dialysis: 15, ms: 15, risk: 15, age: 10 };

const ABO_COMPAT: Record<string, string[]> = {
  O: ["O", "A", "B", "AB"], A: ["A", "AB"], B: ["B", "AB"], AB: ["AB"],
};
const ABO_IDENTICAL_BONUS = 5;
const TIER_BONUS = 100;
const URGENT_BONUS = 1000;

function parseCsv<T>(file: string): T[] {
  const text = fs.readFileSync(path.join(process.cwd(), "data", file), "utf8").replace(/^\uFEFF/, "");
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((l) => {
    const v = l.split(",");
    const o: Record<string, string | number> = {};
    cols.forEach((c, i) => {
      const n = Number(v[i]);
      o[c] = v[i] !== "" && !isNaN(n) ? n : v[i];
    });
    return o as T;
  });
}

// Veri bir kez okunur ve bellekte tutulur (her istekte diske gidilmez).
let cache: { c: Candidate[]; d: Donor[]; maxDial: number } | null = null;
let registrySignature = "";
export function loadData() {
  const registryPath = path.join(process.cwd(), "data", "registry.json");
  const signature = fs.existsSync(registryPath) ? `${fs.statSync(registryPath).mtimeMs}:${fs.statSync(registryPath).size}` : "";
  if (!cache || signature !== registrySignature) {
    const registry = signature ? readJsonFile<{ candidates: Candidate[]; donors: Donor[] } | null>("registry.json", null) : null;
    const c = registry?.candidates ?? parseCsv<Candidate>("candidates.csv");
    const d = registry?.donors ?? parseCsv<Donor>("donors.csv");
    cache = { c, d, maxDial: Math.max(1, ...c.map((x) => x.dialysis)) };
    registrySignature = signature;
  }
  return cache;
}

export function saveRegistry(c: Candidate[], d: Donor[]) {
  writeJsonFile("registry.json", { candidates: c, donors: d });
  const registryPath = path.join(process.cwd(), "data", "registry.json");
  const stat = fs.statSync(registryPath);
  registrySignature = `${stat.mtimeMs}:${stat.size}`;
  cache = { c, d, maxDial: Math.max(1, ...c.map((x) => x.dialysis)) };
  simCache.clear();
  agreementCache = null;
}

export function hlaMismatch(d: Donor, c: Candidate) {
  const out = { A: 0, B: 0, DR: 0, total: 0 };
  for (const l of ["A", "B", "DR"] as const) {
    const dd = new Set([d[`${l}1`], d[`${l}2`]]);
    const rr = new Set([c[`${l}1`], c[`${l}2`]]);
    out[l] = [...dd].filter((x) => !rr.has(x)).length;
  }
  out.total = out.A + out.B + out.DR;
  return out;
}
const hlaScore = (mm: { A: number; B: number; DR: number }) => 1 - (3 * mm.DR + 2 * mm.B + mm.A) / 12;
const riskScore = (dri: string, rri: string) => 1 - Math.abs(Number(dri[1]) - Number(rri[1])) / 3;
const ageScore = (a: number, b: number) => Math.max(0, 1 - Math.abs(a - b) / 40);

function components(d: Donor, c: Candidate, maxDial: number) {
  const mm = hlaMismatch(d, c);
  let hla = hlaScore(mm);
  if (c.cPRA >= 80 && mm.total >= 3) hla *= 0.5;
  return {
    mm,
    comp: {
      hla, cpra: c.cPRA / 100, dialysis: c.dialysis / maxDial, ms: c.MS / 10,
      risk: riskScore(d.DRI, c.RRI), age: ageScore(d.age, c.age),
    } as Record<(typeof CRITERIA)[number], number>,
  };
}

export type Ranked = {
  rank: number; ID: number; bg: string; Tier: string; age: number; dialysis: number; cPRA: number;
  MS: number; RRI: string; mm_total: number; mm_DR: number; score: number;
  comp: Record<(typeof CRITERIA)[number], number>; // 0-1 kriter puanları (açıklanabilirlik)
  weightPct: Record<(typeof CRITERIA)[number], number>;
  contribution: Record<(typeof CRITERIA)[number], number> | null;
  baseScore: number;
  bonuses: { abo: number; tier: number; urgent: number };
};

export type DonorOrder = "data" | "reverse";
export type SimulationOptions = Parameters<typeof rank>[2] & { donorOrder?: DonorOrder };

export function rank(d: Donor, cands: Candidate[], opts: { weights?: Partial<Weights>; strictTier?: boolean; method?: Method } = {}): Ranked[] {
  const w = { ...DEFAULT_WEIGHTS, ...opts.weights };
  const strict = opts.strictTier ?? true;
  const maxDial = loadData().maxDial;
  const ok = cands.filter((c) => ABO_COMPAT[d.bg].includes(c.bg));
  if (!ok.length) return [];
  const items = ok.map((c) => ({ c, ...components(d, c, maxDial) }));
  const method = opts.method ?? "weighted";
  const wv: Weights = AHP_WEIGHTED.includes(method) ? ahpDetail().weights : w;
  const tw = CRITERIA.reduce((s, k) => s + wv[k], 0) || 1;
  const wn = CRITERIA.map((k) => wv[k] / tw);
  const weightPct = Object.fromEntries(CRITERIA.map((k, i) => [k, Math.round(wn[i] * 1000) / 10])) as Record<(typeof CRITERIA)[number], number>;
  const X = items.map((i) => CRITERIA.map((k) => i.comp[k]));
  const base = SCORERS[method](X, wn);

  const rows = items.map((i, idx) => {
    const bonuses = {
      abo: d.bg === i.c.bg ? ABO_IDENTICAL_BONUS : 0,
      tier: strict && i.c.Tier === "A" ? TIER_BONUS : 0,
      urgent: i.c.urgent ? URGENT_BONUS : 0,
    };
    const score = base[idx] + bonuses.abo + bonuses.tier + bonuses.urgent;
    const contribution = method === "weighted" || method === "ahp"
      ? Object.fromEntries(CRITERIA.map((k, j) => [k, Math.round(i.comp[k] * wn[j] * 10000) / 100])) as Record<(typeof CRITERIA)[number], number>
      : null;
    return {
      ID: i.c.ID, bg: i.c.bg, Tier: i.c.Tier, age: i.c.age, dialysis: i.c.dialysis, cPRA: i.c.cPRA,
      MS: i.c.MS, RRI: i.c.RRI, mm_total: i.mm.total, mm_DR: i.mm.DR, score: Math.round(score * 100) / 100,
      comp: i.comp, weightPct, contribution, baseScore: Math.round(base[idx] * 100) / 100, bonuses,
    };
  });
  rows.sort((a, b) => b.score - a.score);
  return rows.map((r, i) => ({ rank: i + 1, ...r }));
}

export function simulate(donors: Donor[], cands: Candidate[], opts: SimulationOptions = {}) {
  const taken = new Set<number>();
  const log: { donor: number; donor_bg: string; DRI: string; cand: number; cand_bg: string; Tier: string; RRI: string; mm_total: number; cPRA: number; dialysis: number; score: number }[] = [];
  const ordered = opts.donorOrder === "reverse" ? [...donors].reverse() : donors;
  for (const d of ordered) {
    const r = rank(d, cands.filter((c) => !taken.has(c.ID)), opts);
    if (!r.length) continue;
    const t = r[0];
    taken.add(t.ID);
    log.push({ donor: d.ID, donor_bg: d.bg, DRI: d.DRI, cand: t.ID, cand_bg: t.bg, Tier: t.Tier, RRI: t.RRI, mm_total: t.mm_total, cPRA: t.cPRA, dialysis: t.dialysis, score: t.score });
  }
  return log;
}

// ---- AHP ----
const J: Record<string, number> = {
  "hla,cpra": 2, "hla,dialysis": 3, "hla,ms": 2, "hla,risk": 3, "hla,age": 5,
  "cpra,dialysis": 2, "cpra,ms": 1, "cpra,risk": 2, "cpra,age": 4,
  "dialysis,ms": 0.5, "dialysis,risk": 1, "dialysis,age": 3,
  "ms,risk": 2, "ms,age": 3, "risk,age": 2,
};
const RI = [0, 0, 0, 0.58, 0.9, 1.12, 1.24];

/** Güç iterasyonu ile AHP öz vektörü ve tutarlılık oranı (CR). */
export function ahp() {
  const n = CRITERIA.length;
  const M = Array.from({ length: n }, () => Array(n).fill(1));
  for (const [k, v] of Object.entries(J)) {
    const [a, b] = k.split(",");
    const i = CRITERIA.indexOf(a as never), j = CRITERIA.indexOf(b as never);
    M[i][j] = v; M[j][i] = 1 / v;
  }
  let w = Array(n).fill(1 / n);
  for (let it = 0; it < 200; it++) {
    const nw = M.map((r) => r.reduce((s, x, j) => s + x * w[j], 0));
    const sum = nw.reduce((a, b) => a + b, 0);
    w = nw.map((x) => x / sum);
  }
  const Mw = M.map((r) => r.reduce((s, x, j) => s + x * w[j], 0));
  const lam = Mw.reduce((s, x, i) => s + x / w[i], 0) / n;
  const ci = (lam - n) / (n - 1);
  const cr = ci / RI[n];
  const weights = Object.fromEntries(CRITERIA.map((k, i) => [k, Math.round(w[i] * 1000) / 10])) as Weights;
  return { weights, cr: Math.round(cr * 1000) / 1000 };
}

/** AHP ayrıntısı: ikili karşılaştırma matrisi + ağırlıklar + CI/CR (bir kez hesaplanır). */
let ahpCache: ReturnType<typeof buildAhpDetail> | null = null;
function buildAhpDetail() {
  const n = CRITERIA.length;
  const M = Array.from({ length: n }, () => Array(n).fill(1));
  for (const [k, v] of Object.entries(J)) {
    const [a, b] = k.split(",");
    const i = CRITERIA.indexOf(a as never), j = CRITERIA.indexOf(b as never);
    M[i][j] = v; M[j][i] = 1 / v;
  }
  const { weights, cr } = ahp();
  return { criteria: [...CRITERIA], matrix: M, weights, cr, ri: RI[n] };
}
export function ahpDetail() {
  return (ahpCache ??= buildAhpDetail());
}

/** Genel bakış istatistikleri (kan grubu, tier, risk dağılımı vb.). */
export function overview() {
  const { c, d } = loadData();
  const count = <T,>(arr: T[], f: (x: T) => string) => {
    const m: Record<string, number> = {};
    arr.forEach((x) => { const k = f(x); m[k] = (m[k] ?? 0) + 1; });
    return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])).map(([label, value]) => ({ label, value }));
  };
  const avg = (a: number[]) => Math.round((a.reduce((s, x) => s + x, 0) / a.length) * 10) / 10;
  const bins = ["0-10", "11-79", "80-100"];
  return {
    candidates: c.length, donors: d.length,
    tierA: c.filter((x) => x.Tier === "A").length,
    avgDialysis: avg(c.map((x) => x.dialysis)),
    avgAge: avg(c.map((x) => x.age)),
    highCpra: c.filter((x) => x.cPRA >= 80).length,
    candBg: count(c, (x) => x.bg), donorBg: count(d, (x) => x.bg),
    tiers: count(c, (x) => `Tier ${x.Tier}`), rri: count(c, (x) => x.RRI), dri: count(d, (x) => x.DRI),
    cpraBins: bins.map((label) => ({
      label,
      value: c.filter((x) => (label === "0-10" ? x.cPRA <= 10 : label === "11-79" ? x.cPRA > 10 && x.cPRA < 80 : x.cPRA >= 80)).length,
    })),
  };
}

/** Tüm yöntemleri aynı donör için çalıştırır: ilk 5, kazanan ve yöntemler arası Spearman sıra korelasyonu. */
export function compareMethods(d: Donor, strictTier = true) {
  const { c } = loadData();
  const ranks = METHODS.map((m) => rank(d, c, { method: m, strictTier }));
  const pos = ranks.map((r) => new Map(r.map((x) => [x.ID, x.rank])));
  const n = ranks[0].length;
  const spearman = ranks.map((ra) =>
    ranks.map((_, j) => {
      const dsq = ra.reduce((s, x) => s + (x.rank - (pos[j].get(x.ID) ?? 0)) ** 2, 0);
      return n > 1 ? Math.round((1 - (6 * dsq) / (n * (n * n - 1))) * 1000) / 1000 : 1;
    }),
  );
  return {
    methods: METHODS,
    top: Object.fromEntries(METHODS.map((m, i) => [m, ranks[i].slice(0, 5)])) as Record<Method, Ranked[]>,
    spearman,
  };
}

/**
 * Tüm donörler için her yöntemin önerilen yönteme (AHP + TOPSIS) ne kadar benzediği:
 * ortalama Spearman korelasyonu ve birinci adayın aynı olduğu donör oranı.
 */
let agreementCache: ReturnType<typeof buildAgreement> | null = null;
function buildAgreement() {
  const { c, d } = loadData();
  const ref = d.map((x) => rank(x, c, { method: RECOMMENDED }));
  return METHODS.map((m) => {
    let rho = 0, same = 0;
    d.forEach((donor, i) => {
      const r = m === RECOMMENDED ? ref[i] : rank(donor, c, { method: m });
      const pos = new Map(r.map((x) => [x.ID, x.rank]));
      const n = r.length;
      const dsq = ref[i].reduce((s, x) => s + (x.rank - (pos.get(x.ID) ?? 0)) ** 2, 0);
      rho += n > 1 ? 1 - (6 * dsq) / (n * (n * n - 1)) : 1;
      if (r[0]?.ID === ref[i][0]?.ID) same++;
    });
    return { method: m, spearman: Math.round((rho / d.length) * 1000) / 1000, sameWinner: Math.round((same / d.length) * 100) };
  });
}
export const agreement = () => (agreementCache ??= buildAgreement());

/** Her yöntemle tam simülasyon, karşılaştırma tablosu için. */
export function compareSimulations(strictTier = true) {
  return METHODS.map((m) => ({ method: m, ...simSummary(simulateCached({ method: m, strictTier })) }));
}


let simCache = new Map<string, ReturnType<typeof simulate>>();
/** Simülasyon sonucu önbelleğe alınır (aynı ayarlar tekrar hesaplanmaz). */
export function simulateCached(opts: SimulationOptions = {}) {
  const key = JSON.stringify(opts);
  let r = simCache.get(key);
  if (!r) {
    const { c, d } = loadData();
    r = simulate(d, c, opts);
    if (simCache.size > 50) simCache = new Map();
    simCache.set(key, r);
  }
  return r;
}

export function simSummary(log: ReturnType<typeof simulate>) {
  const n = log.length || 1;
  const avg = (f: (x: (typeof log)[number]) => number) => Math.round((log.reduce((s, x) => s + f(x), 0) / n) * 100) / 100;
  return {
    n: log.length,
    tierA: log.filter((x) => x.Tier === "A").length,
    avgMismatch: avg((x) => x.mm_total),
    zeroMismatch: log.filter((x) => x.mm_total === 0).length,
    avgDialysis: avg((x) => x.dialysis),
    avgCpra: avg((x) => x.cPRA),
    identicalAbo: log.filter((x) => x.cand_bg === x.donor_bg).length,
  };
}
