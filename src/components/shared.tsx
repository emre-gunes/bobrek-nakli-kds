"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type W = { hla: number; cpra: number; dialysis: number; ms: number; risk: number; age: number };
export const LABELS: Record<keyof W, string> = {
  hla: "HLA uyumu", cpra: "cPRA", dialysis: "Diyaliz süresi", ms: "Öncelik puanı (MS)", risk: "DRI–RRI", age: "Yaş farkı",
};
export const selCls = "h-9 rounded-md border bg-background px-3 text-sm shadow-xs";

export type Method = "weighted" | "ahp" | "topsis" | "ahptopsis" | "vikor";
export const METHOD_LABEL: Record<Method, string> = {
  weighted: "Ağırlıklı toplam", ahp: "AHP", topsis: "TOPSIS", ahptopsis: "AHP + TOPSIS",
  vikor: "VIKOR",
};
export const RECOMMENDED: Method = "ahptopsis";
const AHP_LOCKED: Method[] = ["ahp", "ahptopsis"];
export const METHOD_KEYS = Object.keys(METHOD_LABEL) as Method[];

export function useWeights(defaults: W, ahp: W) {
  const [method, setMethod] = useState<Method>(RECOMMENDED);
  const [weights, setWeights] = useState<W>(defaults);
  const [strictTier, setStrictTier] = useState(true);
  // AHP tabanlı yöntemlerde ağırlıklar matristen gelir, elle değiştirilemez
  const locked = AHP_LOCKED.includes(method);
  return { method, pick: setMethod, weights: locked ? ahp : weights, setWeights, strictTier, setStrictTier, locked };
}

export function WeightPanel({ s, ahp, defaults }: { s: ReturnType<typeof useWeights>; ahp: W; defaults: W }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Yöntem ve ağırlıklar</CardTitle>
        <CardDescription>AHP ve AHP + TOPSIS ağırlıkları ikili karşılaştırma matrisinden alır (kilitli). Diğer yöntemlerde kaydırıcılarla değiştirilebilir.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Yöntem</Label>
            <select className={selCls} value={s.method} onChange={(e) => s.pick(e.target.value as Method)}>
              {METHOD_KEYS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}{m === RECOMMENDED ? " (önerilen)" : ""}</option>)}
            </select>
          </div>
          <label className="flex h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={s.strictTier} onChange={(e) => s.setStrictTier(e.target.checked)} /> Tier A öncelikli
          </label>
          <Button variant="outline" size="sm" disabled={s.locked} onClick={() => s.setWeights(ahp)}>AHP ağırlıklarını yükle</Button>
          <Button variant="outline" size="sm" disabled={s.locked} onClick={() => s.setWeights(defaults)}>Varsayılan</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(LABELS) as (keyof W)[]).map((k) => (
            <div key={k} className="space-y-1">
              <div className="flex justify-between text-sm"><Label>{LABELS[k]}</Label><span className="text-muted-foreground">{s.weights[k]}</span></div>
              <input type="range" min={0} max={50} step={0.5} value={s.weights[k]} disabled={s.locked} className="w-full accent-primary"
                onChange={(e) => s.setWeights({ ...s.weights, [k]: Number(e.target.value) })} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/** Her yeni istek eskisini iptal eder. */
export function useApi() {
  const [loading, setLoading] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  async function call<T>(body: object): Promise<T | undefined> {
    ctl.current?.abort();
    const c = (ctl.current = new AbortController());
    setLoading(true);
    try {
      const r = await fetch("/api/rank", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: c.signal });
      if (!r.ok) throw new Error((await r.json()).error ?? "Hata");
      return (await r.json()) as T;
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    } finally {
      if (ctl.current === c) setLoading(false);
    }
  }
  return { call, loading };
}

export function useDebounced<T>(v: T, ms = 250) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

export const TierBadge = ({ t }: { t: string }) => <Badge variant={t === "A" ? "default" : "secondary"}>{t}</Badge>;
export const Spinner = () => <Loader2 className="size-4 animate-spin" />;
export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const content = [headers, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
