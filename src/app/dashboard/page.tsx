import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BarChart, Stat } from "@/components/charts";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ahpDetail, overview, simSummary, simulateCached } from "@/lib/engine";

const LABELS: Record<string, string> = { hla: "HLA uyumu", cpra: "cPRA", dialysis: "Diyaliz süresi", ms: "Öncelik (MS)", risk: "DRI–RRI", age: "Yaş farkı" };

export default function Page() {
  const o = overview();
  const a = ahpDetail();
  const s = simSummary(simulateCached({ method: "ahptopsis" }));
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Genel Bakış</h1>
        <p className="text-sm text-muted-foreground">Bekleme listesi ve donör havuzunun özeti, AHP–TOPSIS simülasyon sonucu.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat title="Bekleyen aday" value={o.candidates} />
        <Stat title="Donör" value={o.donors} />
        <Stat title="Tier A aday" value={o.tierA} note={`%${Math.round((o.tierA / o.candidates) * 100)}`} />
        <Stat title="Yüksek cPRA (≥80)" value={o.highCpra} note="zor eşleşen" />
        <Stat title="Ort. diyaliz süresi" value={o.avgDialysis} note="ay" />
        <Stat title="Ort. aday yaşı" value={o.avgAge} />
        <Stat title="AHP tutarlılık (CR)" value={a.cr} note={a.cr < 0.1 ? "tutarlı (<0.10)" : "tutarsız"} />
        <Stat title="Simülasyon: Tier A alıcı" value={`${s.tierA}/${s.n}`} note="AHP+TOPSIS" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BarChart title="Aday kan grupları" data={o.candBg} />
        <BarChart title="Donör kan grupları" data={o.donorBg} />
        <BarChart title="Tier dağılımı" data={o.tiers} />
        <BarChart title="cPRA (hassaslaşma) dağılımı" data={o.cpraBins} />
        <BarChart title="Alıcı risk indeksi (RRI)" data={o.rri} />
        <BarChart title="Donör risk indeksi (DRI)" data={o.dri} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarChart
          title="AHP kriter ağırlıkları" desc="Saaty ikili karşılaştırma matrisinden öz vektör yöntemiyle"
          data={Object.entries(a.weights).map(([k, v]) => ({ label: LABELS[k], value: v }))} suffix="%"
        />
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AHP + TOPSIS simülasyon özeti</CardTitle>
            <CardDescription>{s.n} donör sırayla işlendi, her aday en fazla bir organ aldı.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row k="Ortalama HLA uyumsuzluğu" v={`${s.avgMismatch} / 6`} />
            <Row k="Tam HLA uyumlu eşleşme" v={s.zeroMismatch} />
            <Row k="Aynı kan grubu eşleşmesi" v={`${s.identicalAbo}/${s.n}`} />
            <Row k="Alıcıların ort. diyaliz süresi" v={`${s.avgDialysis} ay`} />
            <Row k="Alıcıların ort. cPRA" v={`%${s.avgCpra}`} />
            <Link href="/dashboard/simulasyon" className={buttonVariants({ variant: "outline", size: "sm" }) + " mt-2"}>
              Simülasyonu özelleştir <ArrowRight />
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between border-b pb-2 last:border-0"><span className="text-muted-foreground">{k}</span><span className="font-medium">{v}</span></div>;
}
