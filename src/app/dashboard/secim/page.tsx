import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RECOMMENDED, agreement, compareSimulations, type Method } from "@/lib/engine";

const NAME: Record<Method, string> = {
  weighted: "Ağırlıklı toplam", ahp: "AHP", topsis: "TOPSIS", ahptopsis: "AHP + TOPSIS",
  vikor: "VIKOR",
};

const NOTES: { m: Method; pro: string; con: string }[] = [
  {
    m: "weighted",
    pro: "En basit ve en kolay anlatılan yöntem. Ağırlıklar kaydırıcıdan verilir.",
    con: "Ağırlıkların neden o değerlerde olduğu savunulamaz. Bir kriterdeki çok düşük puan, diğerleriyle telafi edilebilir.",
  },
  {
    m: "ahp",
    pro: "Ağırlıklar ikili karşılaştırmadan çıkar ve tutarlılık oranıyla denetlenir. Hassaslaşmış hastalara en çok organı veren yöntemlerden biri.",
    con: "Tek başına doğrusal toplamdır, aday ideal çözüme ne kadar yakın diye bakmaz. HLA uyumsuzluğu TOPSIS'e göre daha yüksek kalır.",
  },
  {
    m: "topsis",
    pro: "Adayı ideal ve anti-ideal çözüme uzaklığıyla değerlendirir, HLA uyumsuzluğunu düşürür.",
    con: "Ağırlıkları elle verildiği için gerekçesizdir. Sonuç, seçilen ağırlıklara çok bağlıdır.",
  },
  {
    m: "ahptopsis",
    pro: "AHP ile gerekçeli ve tutarlı ağırlık, TOPSIS ile ideal çözüme yakınlık sıralaması. Hem HLA uyumunda hem hassaslaşmış hasta adaletinde dengeli sonuç verir.",
    con: "İkili karşılaştırma yargıları sabittir. Gerçek kullanımda uzman paneliyle yeniden belirlenmelidir.",
  },
  {
    m: "vikor",
    pro: "Grup faydası ile en büyük pişmanlığı dengeleyen bir uzlaşma çözümü arar.",
    con: "v parametresi öznel. Simülasyonda hassaslaşmış hastaları en çok geride bıraktı, bu da klinik önceliğe ters.",
  },
];

export default function Page() {
  const sims = compareSimulations();
  const agr = Object.fromEntries(agreement().map((a) => [a.method, a]));
  const minMm = Math.min(...sims.map((s) => s.avgMismatch));
  const maxCpra = Math.max(...sims.map((s) => s.avgCpra));
  const best = sims.find((s) => s.method === RECOMMENDED)!;

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Yöntem Seçimi</h1>
        <p className="text-sm text-muted-foreground">Beş yöntemden hangisini, neden seçtiğimiz. Tablodaki sayılar bu verilerle canlı hesaplanır.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">Seçilen yöntem: AHP + TOPSIS <Badge>önerilen</Badge></CardTitle>
          <CardDescription>Kriter ağırlıkları AHP ile belirlenir, adaylar TOPSIS ile sıralanır.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm md:grid-cols-2">
          <Reason
            title="Ağırlıklar savunulabilir"
            text="Ağırlıkları elle vermek yerine kriterleri ikili karşılaştırıyoruz. Tutarlılık oranı 0,10 altında kaldığı için yargılar birbiriyle çelişmiyor. Neden HLA'ya en yüksek ağırlık verildiği matristen görülebiliyor."
          />
          <Reason
            title={`HLA uyumu en iyi (${best.avgMismatch}/6)`}
            text={`Simülasyonda ortalama HLA uyumsuzluğu tüm yöntemlerin en düşüğü${best.avgMismatch === minMm ? "" : "ne yakın"}. Böbrek ömrü ve ret riski açısından bu en önemli göstergedir.`}
          />
          <Reason
            title={`Hassaslaşmış hastayı geride bırakmıyor (ort. cPRA %${best.avgCpra})`}
            text="Yüksek cPRA'lı hastaya uygun organ nadir çıkar. Bu yöntem onlara, öncelik vermeyen yöntemlere göre belirgin şekilde daha fazla organ verdi."
          />
          <Reason
            title="Dengeli ve açıklanabilir"
            text="TOPSIS tek bir kriterin yüksekliğiyle diğerini telafi etmek yerine ideal çözüme yakınlığa bakar. Eşleştirme sayfasında her adayın neden o sırada olduğu kriter çubuklarıyla görülebilir."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Simülasyon sonuçları</CardTitle>
          <CardDescription>70 donör sırayla işlendi, her aday en fazla bir organ aldı. Kalın değerler sütunun en iyisi.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {["Yöntem", "Ort. HLA uyumsuzluğu (düşük iyi)", "Ort. cPRA % (yüksek iyi)", "Ort. diyaliz (ay)", "Tier A alıcı", "Öneriyle aynı birinci aday", "Öneriyle sıra korelasyonu"].map((h, i) => <TableHead key={i}>{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sims.map((s) => (
                <TableRow key={s.method} className={s.method === RECOMMENDED ? "bg-muted/60" : ""}>
                  <TableCell className="font-medium">{NAME[s.method]}</TableCell>
                  <TableCell className={s.avgMismatch === minMm ? "font-bold" : ""}>{s.avgMismatch}</TableCell>
                  <TableCell className={s.avgCpra === maxCpra ? "font-bold" : ""}>{s.avgCpra}</TableCell>
                  <TableCell>{s.avgDialysis}</TableCell>
                  <TableCell>{s.tierA}/{s.n}</TableCell>
                  <TableCell>%{agr[s.method].sameWinner}</TableCell>
                  <TableCell>{agr[s.method].spearman.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Yöntemlerin değerlendirmesi</CardTitle>
          <CardDescription>Her yöntemin güçlü ve zayıf yanı, neden seçilmedikleri.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {NOTES.map((n) => (
            <div key={n.m} className="space-y-2 rounded-md border p-3 text-sm">
              <div className="flex items-center gap-2 font-medium">
                {NAME[n.m]} {n.m === RECOMMENDED && <Badge>seçildi</Badge>}
              </div>
              <p><span className="font-medium">Artı: </span><span className="text-muted-foreground">{n.pro}</span></p>
              <p><span className="font-medium">Eksi: </span><span className="text-muted-foreground">{n.con}</span></p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Seçimde kullandığımız ölçütler</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p><span className="font-medium text-foreground">1. Klinik sonuç:</span> Düşük HLA uyumsuzluğu, yani daha uzun böbrek ömrü.</p>
          <p><span className="font-medium text-foreground">2. Adalet:</span> Hassaslaşmış (yüksek cPRA) ve uzun süredir bekleyen hastaların geride kalmaması.</p>
          <p><span className="font-medium text-foreground">3. Gerekçelendirilebilirlik:</span> Ağırlıkların nereden geldiğinin gösterilebilmesi ve tutarlılığın ölçülmesi.</p>
          <p><span className="font-medium text-foreground">4. Açıklanabilirlik:</span> Sıralamanın karar vericiye kriter bazında anlatılabilmesi.</p>
          <p><span className="font-medium text-foreground">5. Kararlılık:</span> Parametre bağımlılığı az olması. VIKOR v değerine bağlıdır.</p>
          <p><span className="font-medium text-foreground">6. Hız:</span> Tüm yöntemler 500 aday için anlık çalışır, bu ölçüt ayırt edici olmadı.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Sınırlar</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>Sonuçlar tek bir örnek veri setindeki simülasyona dayanır. Başka veriyle sıralama değişebilir.</p>
          <p>AHP yargıları bu çalışmada sabittir. Gerçek kullanımda nakil ekibinden oluşan bir uzman panelinin belirlemesi gerekir.</p>
          <p>Sistem bir karar destek aracıdır. Son karar nakil ekibine aittir.</p>
        </CardContent>
      </Card>
    </>
  );
}

function Reason({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="mb-1 font-medium">{title}</div>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}
