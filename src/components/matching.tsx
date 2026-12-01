"use client";
import { useEffect, useState } from "react";
import { Download, GitCompare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  LABELS, METHOD_LABEL, Spinner, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TierBadge,
  downloadCsv, selCls, useApi, useDebounced, useWeights, WeightPanel, type Method, type W,
} from "@/components/shared";

type DonorLite = { ID: number; bg: string; age: number; DRI: string };
type Row = { rank: number; ID: number; bg: string; Tier: string; age: number; dialysis: number; cPRA: number; MS: number; RRI: string; mm_total: number; score: number; comp: W; weightPct: W; contribution: W | null; baseScore: number; bonuses: { abo: number; tier: number; urgent: number } };
type Cmp = { methods: Method[]; top: Record<Method, Row[]>; spearman: number[][] };
type WeightCmp = { current: Row[]; baseline: Row[] };

export function Matching({ donors, defaults, ahp }: { donors: DonorLite[]; defaults: W; ahp: W }) {
  const s = useWeights(defaults, ahp);
  const [donorId, setDonorId] = useState(donors[0]?.ID ?? 1);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [cmp, setCmp] = useState<Cmp | null>(null);
  const [weightCmp, setWeightCmp] = useState<WeightCmp | null>(null);
  const [sel, setSel] = useState<Row | null>(null);
  const api = useApi();
  const compareApi = useApi();
  const weights = useDebounced(s.weights);
  const donor = donors.find((d) => d.ID === donorId);
  const changeRows = weightCmp ? [...new Set([...weightCmp.baseline, ...weightCmp.current].map((r) => r.ID))].map((id) => ({
    id,
    baseline: weightCmp.baseline.findIndex((r) => r.ID === id) + 1 || null,
    current: weightCmp.current.findIndex((r) => r.ID === id) + 1 || null,
  })) : [];

  function compareWeights() {
    compareApi.call<WeightCmp>({ mode: "weightscompare", donorId, weights: s.weights, method: s.method, strictTier: s.strictTier, baselineWeights: defaults }).then((j) => j && setWeightCmp(j));
  }

  function exportRanking() {
    downloadCsv(`donor-${donorId}-aday-siralamasi.csv`, ["Sıra", "Aday ID", "Kan grubu", "Tier", "Yaş", "Diyaliz ay", "cPRA", "MS", "RRI", "HLA uyumsuzluğu", "Puan"],
      rows.map((r) => [r.rank, r.ID, r.bg, r.Tier, r.age, r.dialysis, r.cPRA, r.MS, r.RRI, r.mm_total, r.score]));
  }

  // Donör/ayar değişince otomatik hesapla (buton gerekmez).
  useEffect(() => {
    api.call<{ ranking: Row[]; total: number }>({ donorId, weights, method: s.method, strictTier: s.strictTier }).then((j) => {
      if (j) { setRows(j.ranking); setTotal(j.total); setSel(j.ranking[0] ?? null); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donorId, weights, s.method, s.strictTier]);

  useEffect(() => {
    api.call<Cmp>({ mode: "compare", donorId, strictTier: s.strictTier }).then((j) => j && setCmp(j));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donorId, s.strictTier]);

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Donör–Alıcı Eşleştirme</h1>
        <p className="text-sm text-muted-foreground">Donör seçin; ABO uyumlu adaylar seçilen yönteme göre otomatik sıralanır.</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <div className="space-y-1.5">
            <Label>Donör</Label>
            <select className={selCls} value={donorId} onChange={(e) => setDonorId(Number(e.target.value))}>
              {donors.map((d) => <option key={d.ID} value={d.ID}>#{d.ID} · {d.bg} · {d.age} yaş · {d.DRI}</option>)}
            </select>
          </div>
          {donor && <div className="text-sm text-muted-foreground">Kan grubu <b className="text-foreground">{donor.bg}</b> · yaş <b className="text-foreground">{donor.age}</b> · risk <b className="text-foreground">{donor.DRI}</b></div>}
          {api.loading && <Spinner />}
        </CardContent>
      </Card>

      <WeightPanel s={s} ahp={ahp} defaults={defaults} />

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">İlk 20 aday — {METHOD_LABEL[s.method]}</CardTitle>
            <CardDescription>ABO uyumlu {total} adaydan en iyi 20 tanesi. Adayın ölçüt puanlarını görmek için satırı seçin.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="mb-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={compareWeights} disabled={compareApi.loading || s.locked}><GitCompare /> Varsayılan ağırlıklarla karşılaştır</Button>
              {s.locked && <span className="self-center text-xs text-muted-foreground">AHP tabanlı yöntemde ağırlıklar sabittir; karşılaştırma için başka bir yöntem seçin.</span>}
              <Button variant="outline" size="sm" onClick={exportRanking} disabled={!rows.length || api.loading}><Download /> CSV indir</Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  {["#", "Aday", "Kan", "Tier", "Yaş", "Diyaliz", "cPRA", "MS", "RRI", "HLA uyumsuz", "Puan"].map((h, i) => <TableHead key={i}>{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.ID} onClick={() => setSel(r)} className={`cursor-pointer ${sel?.ID === r.ID ? "bg-muted" : ""}`}>
                    <TableCell className="font-medium">{r.rank}</TableCell><TableCell>#{r.ID}</TableCell><TableCell>{r.bg}</TableCell>
                    <TableCell><TierBadge t={r.Tier} /></TableCell><TableCell>{r.age}</TableCell><TableCell>{r.dialysis} ay</TableCell>
                    <TableCell>%{r.cPRA}</TableCell><TableCell>{r.MS}</TableCell><TableCell>{r.RRI}</TableCell>
                    <TableCell>{r.mm_total}/6</TableCell><TableCell className="font-semibold">{r.score.toFixed(1)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle className="text-base">{sel ? `Aday #${sel.ID} — neden bu sırada?` : "Aday detayı"}</CardTitle>
            <CardDescription>{sel?.contribution ? "Kriter puanı, ağırlık ve doğrusal puana katkı" : "Kriter puanı ve yöntemde kullanılan ağırlık"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {sel && (Object.keys(LABELS) as (keyof W)[]).map((k) => (
              <div key={k} className="space-y-1">
                <div className="flex justify-between text-xs"><span>{LABELS[k]}</span><span>{Math.round(sel.comp[k] * 100)} / %{sel.weightPct[k]}{sel.contribution ? ` · +${sel.contribution[k]}` : ""}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${sel.comp[k] * 100}%` }} /></div>
              </div>
            ))}
            {sel && <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
              <div>Yöntem puanı <b className="text-foreground">{sel.baseScore.toFixed(2)}</b></div>
              <div>Bonuslar: aynı kan grubu +{sel.bonuses.abo}, Tier A +{sel.bonuses.tier}, acil durum +{sel.bonuses.urgent}</div>
              <div>Toplam puan <b className="text-foreground">{sel.score.toFixed(2)}</b></div>
            </div>}
          </CardContent>
        </Card>
      </div>

      {weightCmp && <Card>
        <CardHeader><CardTitle className="text-base">Ağırlık değişiminin sıralamaya etkisi</CardTitle><CardDescription>Aynı yöntem ve donörle, varsayılan ağırlıkların ilk 10 sonucu seçili ağırlıkların ilk 10 sonucuyla karşılaştırılır.</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto"><Table>
          <TableHeader><TableRow><TableHead>Aday</TableHead><TableHead>Varsayılan sıra</TableHead><TableHead>Seçili sıra</TableHead><TableHead>Değişim</TableHead></TableRow></TableHeader>
          <TableBody>{changeRows.map((r) => <TableRow key={r.id}><TableCell>#{r.id}</TableCell><TableCell>{r.baseline ?? "İlk 10 dışında"}</TableCell><TableCell>{r.current ?? "İlk 10 dışında"}</TableCell><TableCell>{r.baseline && r.current ? (r.baseline - r.current > 0 ? `↑ ${r.baseline - r.current}` : r.baseline - r.current < 0 ? `↓ ${r.current - r.baseline}` : "—") : "Yeni / listeden çıktı"}</TableCell></TableRow>)}</TableBody>
        </Table></CardContent>
      </Card>}

      {cmp && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Yöntem karşılaştırması (bu donör için)</CardTitle>
            <CardDescription>Aynı aday havuzu, aynı ön ayarlarla beş yöntemin ilk 5 adayı ve sıralamalar arası Spearman korelasyonu.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sıra</TableHead>
                  {cmp.methods.map((m) => <TableHead key={m}>{METHOD_LABEL[m]}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {[0, 1, 2, 3, 4].map((i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{i + 1}</TableCell>
                    {cmp.methods.map((m) => <TableCell key={m}>#{cmp.top[m][i]?.ID ?? "-"}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Spearman</TableHead>
                  {cmp.methods.map((m) => <TableHead key={m}>{METHOD_LABEL[m]}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {cmp.methods.map((m, i) => (
                  <TableRow key={m}>
                    <TableCell className="font-medium">{METHOD_LABEL[m]}</TableCell>
                    {cmp.spearman[i].map((v, j) => <TableCell key={j} className={v >= 0.9 ? "font-medium" : "text-muted-foreground"}>{v.toFixed(2)}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  );
}
