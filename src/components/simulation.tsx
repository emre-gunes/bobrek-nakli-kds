"use client";
import { useEffect, useState } from "react";
import { Download, GitCompare, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Stat } from "@/components/charts";
import {
  METHOD_LABEL, RECOMMENDED, Spinner, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TierBadge,
  downloadCsv, selCls, useApi, useDebounced, useWeights, WeightPanel, type Method, type W,
} from "@/components/shared";

type Sim = { donor: number; donor_bg: string; DRI: string; cand: number; cand_bg: string; Tier: string; RRI: string; mm_total: number; cPRA: number; dialysis: number; score: number };
type Summary = { n: number; tierA: number; avgMismatch: number; zeroMismatch: number; avgDialysis: number; avgCpra: number; identicalAbo: number };
type Scenario = { id: string; name: string; method: Method; weights: W; strictTier: boolean; donorOrder: "data" | "reverse"; summary: Summary; updatedAt: string };
type OrderComparison = { data: Summary; reverse: Summary; dataOrder: Sim[]; reverseOrder: Sim[] };

export function Simulation({ defaults, ahp }: { defaults: W; ahp: W }) {
  const s = useWeights(defaults, ahp);
  const [log, setLog] = useState<Sim[]>([]);
  const [sum, setSum] = useState<Summary | null>(null);
  const [cmpRows, setCmpRows] = useState<(Summary & { method: Method })[]>([]);
  const [donorOrder, setDonorOrder] = useState<"data" | "reverse">("data");
  const [orderComparison, setOrderComparison] = useState<OrderComparison | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [scenarioName, setScenarioName] = useState("");
  const api = useApi();
  const cmpApi = useApi();
  const orderApi = useApi();
  const weights = useDebounced(s.weights, 400);

  useEffect(() => {
    cmpApi.call<{ rows: (Summary & { method: Method })[] }>({ mode: "simcompare", strictTier: s.strictTier }).then((j) => j && setCmpRows(j.rows));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.strictTier]);

  useEffect(() => {
    api.call<{ log: Sim[]; summary: Summary }>({ mode: "simulate", weights, method: s.method, strictTier: s.strictTier, donorOrder }).then((j) => {
      if (j) { setLog(j.log); setSum(j.summary); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weights, s.method, s.strictTier, donorOrder]);

  useEffect(() => {
    fetch("/api/scenarios").then((r) => r.ok ? r.json() : null).then((j) => j && setScenarios(j.scenarios));
  }, []);

  const changedAssignments = orderComparison ? (() => {
    const reversed = new Map(orderComparison.reverseOrder.map((x) => [x.donor, x.cand]));
    return orderComparison.dataOrder.filter((x) => reversed.has(x.donor) && reversed.get(x.donor) !== x.cand).length;
  })() : 0;

  async function saveScenario() {
    try {
      const response = await fetch("/api/scenarios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", name: scenarioName, method: s.method, weights: s.weights, strictTier: s.strictTier, donorOrder }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Senaryo kaydedilemedi.");
      setScenarios(body.scenarios); setScenarioName(""); toast.success("Senaryo kaydedildi.");
    } catch (e) { toast.error((e as Error).message); }
  }

  async function deleteScenario(id: string) {
    try {
      const response = await fetch("/api/scenarios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Senaryo silinemedi.");
      setScenarios(body.scenarios);
    } catch (e) { toast.error((e as Error).message); }
  }

  function applyScenario(scenario: Scenario) {
    s.pick(scenario.method); s.setWeights(scenario.weights); s.setStrictTier(scenario.strictTier); setDonorOrder(scenario.donorOrder);
    toast.success(`“${scenario.name}” ayarları yüklendi.`);
  }

  function compareOrders() {
    orderApi.call<OrderComparison>({ mode: "ordercompare", weights: s.weights, method: s.method, strictTier: s.strictTier }).then((j) => j && setOrderComparison(j));
  }

  function exportMatches() {
    downloadCsv("simulasyon-eslesmeleri.csv", ["Donör ID", "Donör kan grubu", "DRI", "Aday ID", "Aday kan grubu", "Tier", "RRI", "HLA uyumsuzluğu", "cPRA", "Diyaliz ay", "Puan"],
      log.map((x) => [x.donor, x.donor_bg, x.DRI, x.cand, x.cand_bg, x.Tier, x.RRI, x.mm_total, x.cPRA, x.dialysis, x.score]));
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Simülasyon</h1>
          <p className="text-sm text-muted-foreground">Tüm donörler sırayla işlenir, her aday en fazla bir organ alır. Ayar değişince otomatik yeniden hesaplanır.</p>
        </div>
        {api.loading && <Spinner />}
      </div>

      <Card><CardContent className="flex flex-wrap items-end gap-4 pt-6">
        <div className="space-y-1.5"><Label>Donör işleme sırası</Label><select className={selCls} value={donorOrder} onChange={(e) => setDonorOrder(e.target.value as "data" | "reverse")}>
          <option value="data">Veri dosyasındaki sıra</option><option value="reverse">Ters sıra</option>
        </select></div>
        <Button variant="outline" onClick={compareOrders} disabled={orderApi.loading}><GitCompare /> Sıra etkisini karşılaştır</Button>
        <Button variant="outline" onClick={exportMatches} disabled={!log.length || api.loading}><Download /> CSV indir</Button>
      </CardContent></Card>

      <WeightPanel s={s} ahp={ahp} defaults={defaults} />

      <Card>
        <CardHeader><CardTitle className="text-base">Senaryoyu kaydet ve karşılaştır</CardTitle><CardDescription>Yöntem, ağırlıklar, Tier A ayarı ve donör sırası sonuç özetiyle birlikte hesabınıza kaydedilir.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2"><input className={selCls} maxLength={60} placeholder="Örn. HLA öncelikli sıra" value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} />
            <Button onClick={saveScenario} disabled={!sum || api.loading || scenarioName.trim().length < 2}><Save /> Mevcut senaryoyu kaydet</Button></div>
          {scenarios.length > 0 && <div className="overflow-x-auto"><Table>
            <TableHeader><TableRow>{["Senaryo", "Yöntem", "Sıra", "Eşleşme", "Tier A", "Ort. HLA", "Ort. cPRA", "İşlem"].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{sum && <TableRow className="bg-muted/50"><TableCell className="font-medium">Şu anki ayar</TableCell><TableCell>{METHOD_LABEL[s.method]}</TableCell><TableCell>{donorOrder === "data" ? "Veri" : "Ters"}</TableCell><TableCell>{sum.n}</TableCell><TableCell>{sum.tierA}</TableCell><TableCell>{sum.avgMismatch}</TableCell><TableCell>%{sum.avgCpra}</TableCell><TableCell>Canlı</TableCell></TableRow>}{scenarios.map((x) => <TableRow key={x.id}><TableCell className="font-medium">{x.name}</TableCell><TableCell>{METHOD_LABEL[x.method]}</TableCell><TableCell>{x.donorOrder === "data" ? "Veri" : "Ters"}</TableCell><TableCell>{x.summary.n}</TableCell><TableCell>{x.summary.tierA}</TableCell><TableCell>{x.summary.avgMismatch}</TableCell><TableCell>%{x.summary.avgCpra}</TableCell><TableCell><div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => applyScenario(x)}>Yükle</Button><Button size="icon" variant="ghost" aria-label={`${x.name} senaryosunu sil`} onClick={() => deleteScenario(x.id)}><Trash2 /></Button></div></TableCell></TableRow>)}</TableBody>
          </Table></div>}
        </CardContent>
      </Card>

      {orderComparison && <Card><CardHeader><CardTitle className="text-base">Donör sırasının etkisi</CardTitle><CardDescription>Aynı yöntem ve ağırlıklarla veri sırası ve ters sıra karşılaştırılır. Ortak donörlerde aday değişimi: {changedAssignments}.</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto"><Table><TableHeader><TableRow>{["Sıra", "Eşleşme", "Tier A", "Ort. HLA uyumsuzluğu", "Tam uyum", "Ort. cPRA"].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{[["Veri sırası", orderComparison.data], ["Ters sıra", orderComparison.reverse]].map(([name, raw]) => { const x=raw as Summary; return <TableRow key={name as string}><TableCell className="font-medium">{name as string}</TableCell><TableCell>{x.n}</TableCell><TableCell>{x.tierA}</TableCell><TableCell>{x.avgMismatch}</TableCell><TableCell>{x.zeroMismatch}</TableCell><TableCell>%{x.avgCpra}</TableCell></TableRow>; })}</TableBody></Table></CardContent>
      </Card>}

      {sum && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat title="İşlenen donör" value={sum.n} note={METHOD_LABEL[s.method]} />
          <Stat title="Tier A alıcı" value={`${sum.tierA}/${sum.n}`} />
          <Stat title="Ort. HLA uyumsuzluğu" value={`${sum.avgMismatch}/6`} note={`${sum.zeroMismatch} tam uyum`} />
          <Stat title="Ort. diyaliz / cPRA" value={`${sum.avgDialysis} ay`} note={`%${sum.avgCpra}`} />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Yöntemlerin karşılaştırması</CardTitle>
          <CardDescription>Donörler CSV sırasıyla işlenir. Ayarlardan bağımsızdır: AHP tabanlı yöntemler AHP ağırlıklarını, diğerleri varsayılan ağırlıkları kullanır.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>{["Yöntem", "Tier A alıcı", "Ort. HLA uyumsuzluğu", "Tam uyum", "Ort. diyaliz (ay)", "Ort. cPRA (%)"].map((h, i) => <TableHead key={i}>{h}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {cmpRows.map((r) => (
                <TableRow key={r.method}>
                  <TableCell className="font-medium">{METHOD_LABEL[r.method]}{r.method === RECOMMENDED && <Badge className="ml-2" variant="outline">önerilen</Badge>}</TableCell>
                  <TableCell>{r.tierA}/{r.n}</TableCell><TableCell>{r.avgMismatch}</TableCell><TableCell>{r.zeroMismatch}</TableCell>
                  <TableCell>{r.avgDialysis}</TableCell><TableCell>{r.avgCpra}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Eşleşme listesi</CardTitle>
          <CardDescription><Badge variant="outline">{log.length} eşleşme</Badge></CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>{["Donör", "Donör kan", "DRI", "Aday", "Aday kan", "Tier", "HLA uyumsuz", "cPRA", "Diyaliz", "Puan"].map((h, i) => <TableHead key={i}>{h}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {log.map((x) => (
                <TableRow key={x.donor}>
                  <TableCell>#{x.donor}</TableCell><TableCell>{x.donor_bg}</TableCell><TableCell>{x.DRI}</TableCell>
                  <TableCell>#{x.cand}</TableCell><TableCell>{x.cand_bg}</TableCell><TableCell><TierBadge t={x.Tier} /></TableCell>
                  <TableCell>{x.mm_total}/6</TableCell><TableCell>%{x.cPRA}</TableCell><TableCell>{x.dialysis} ay</TableCell>
                  <TableCell className="font-semibold">{x.score.toFixed(1)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
