import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ahpDetail, DEFAULT_WEIGHTS } from "@/lib/engine";

const NAMES: Record<string, string> = { hla: "HLA", cpra: "cPRA", dialysis: "Diyaliz", ms: "MS", risk: "DRI–RRI", age: "Yaş" };

const TECH = [
  ["Next.js 16 (App Router)", "Tüm uygulama", "Sunucu bileşenleri, sayfa yönlendirme, API route, server action, proxy (middleware)"],
  ["React 19", "Arayüz", "Etkileşimli ekranlar (eşleştirme, simülasyon), useActionState ile form yönetimi"],
  ["TypeScript", "Tüm kod", "Tip güvenli motor ve API"],
  ["Tailwind CSS 4 + shadcn/ui", "Arayüz", "Card, Table, Badge, Avatar, Tabs, Button, Input bileşenleri"],
  ["lucide-react / sonner", "Arayüz", "İkonlar ve bildirimler"],
  ["bcryptjs", "Kimlik doğrulama", "Şifrelerin tuzlu hash ile saklanması"],
  ["jose (JWT, HS256)", "Kimlik doğrulama", "7 günlük, httpOnly cookie oturumu; proxy.ts ve sunucu tarafı doğrulaması"],
  ["JSON dosya (users.json)", "Kullanıcı verisi", "Kurulumsuz, küçük ölçekli kullanıcı deposu"],
  ["CSV (candidates / donors)", "Veri", "500 aday, 70 donör; sunucu belleğinde bir kez okunup önbelleğe alınır"],
  ["engine.ts", "Hesaplama", "ABO filtresi, HLA uyumsuzluğu, ağırlıklı toplam, simülasyon"],
  ["AHP (engine.ts)", "Ağırlık belirleme", "Saaty 1–9 matrisi, güç iterasyonuyla öz vektör, CI/CR"],
  ["methods.ts", "Sıralama", "Ağırlıklı toplam, TOPSIS, VIKOR"],
];

export default function Page() {
  const a = ahpDetail();
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Yöntem & Teknoloji</h1>
        <p className="text-sm text-muted-foreground">Sistemin hangi adımda hangi yöntemi ve teknolojiyi kullandığı.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Karar akışı</CardTitle></CardHeader>
        <CardContent>
          <ol className="grid gap-2 text-sm md:grid-cols-2">
            {[
              "1. Uygunluk filtresi: ABO kan grubu uyumu (O evrensel verici, AB evrensel alıcı).",
              "2. Kriter puanları (0–1): HLA, cPRA, diyaliz süresi, MS, DRI–RRI, yaş farkı.",
              "3. AHP: kriter ağırlıkları ikili karşılaştırmadan türetilir, tutarlılık oranı (CR) denetlenir.",
              "4. Sıralama yöntemi: ağırlıklı toplam, AHP, TOPSIS, AHP + TOPSIS veya VIKOR (0–100 puan).",
              "5. Kurallar: Tier A önceliği, aynı kan grubu bonusu, acil durum bonusu.",
              "6. Simülasyon: donörler sırayla işlenir, her aday tek organ alır.",
            ].map((t) => <li key={t} className="rounded-md border p-3">{t}</li>)}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">AHP — ikili karşılaştırma matrisi</CardTitle>
          <CardDescription>Satır kriteri sütun kriterinden kaç kat önemli (Saaty 1–9 ölçeği).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead />{a.criteria.map((c) => <TableHead key={c}>{NAMES[c]}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {a.matrix.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{NAMES[a.criteria[i]]}</TableCell>
                  {row.map((v, j) => <TableCell key={j} className={i === j ? "text-muted-foreground" : ""}>{Number.isInteger(v) ? v : v.toFixed(2)}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap gap-2 text-sm">
            <Badge variant="outline">Tutarlılık oranı CR = {a.cr}</Badge>
            <Badge variant={a.cr < 0.1 ? "default" : "destructive"}>{a.cr < 0.1 ? "Tutarlı (CR < 0.10)" : "Tutarsız"}</Badge>
            <Badge variant="outline">Rastgele indeks RI = {a.ri}</Badge>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Kriter</TableHead><TableHead>AHP ağırlığı</TableHead><TableHead>Varsayılan (elle)</TableHead></TableRow></TableHeader>
            <TableBody>
              {a.criteria.map((c) => (
                <TableRow key={c}>
                  <TableCell>{NAMES[c]}</TableCell>
                  <TableCell>%{a.weights[c]}</TableCell>
                  <TableCell>%{DEFAULT_WEIGHTS[c]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">TOPSIS adımları</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>1. Karar matrisi X: uygun adaylar × 6 kriter.</p>
          <p>2. Vektör normalizasyonu: r<sub>ij</sub> = x<sub>ij</sub> / √(Σ x<sub>ij</sub>²)</p>
          <p>3. Ağırlıklı matris: v<sub>ij</sub> = w<sub>j</sub> · r<sub>ij</sub> (w = AHP ağırlıkları)</p>
          <p>4. İdeal (A⁺) ve anti-ideal (A⁻) çözüm: her kriterin en iyi ve en kötü değeri (tüm kriterler fayda yönlü).</p>
          <p>5. Uzaklıklar: S⁺ ve S⁻ (Öklid).</p>
          <p>6. Yakınlık katsayısı: C = S⁻ / (S⁺ + S⁻); 0–100’e çarpılır, kurallar bonusları eklenir.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Diğer yöntemler</CardTitle>
          <CardDescription>Hepsi aynı 6 kriter matrisi ve ağırlıkları üzerinde çalışır, sonuçlar karşılaştırılabilir.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm md:grid-cols-2">
          <Method
            name="AHP"
            text="Ağırlıklar ikili karşılaştırma matrisinden gelir, adayın puanı kriter puanlarının bu ağırlıklarla toplamıdır. Ağırlıklar elle değiştirilemez."
          />
          <Method
            name="AHP + TOPSIS (önerilen)"
            text="AHP ağırlıkları TOPSIS içinde kullanılır. Ağırlıklar gerekçeli, sıralama ideal çözüme yakınlığa dayalıdır. Ayrıntılı gerekçe Yöntem Seçimi sayfasında."
          />
          <Method
            name="TOPSIS"
            text="TOPSIS adımları yukarıdaki gibi, ama ağırlıklar kaydırıcılardan elle verilir."
          />
          <Method
            name="Ağırlıklı toplam"
            text="Aynı toplama, ama ağırlıklar kaydırıcılardan gelir. En basit ve en kolay açıklanan yöntemdir."
          />
          <Method
            name="VIKOR"
            text="Grup faydası (S) ile en büyük bireysel pişmanlığı (R) v = 0,5 ile birleştirir. Uzlaşma çözümüne en yakın aday öne geçer."
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Kullanılan teknolojiler</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Teknoloji</TableHead><TableHead>Nerede</TableHead><TableHead>Ne için</TableHead></TableRow></TableHeader>
            <TableBody>
              {TECH.map(([t, w, d]) => <TableRow key={t}><TableCell className="font-medium">{t}</TableCell><TableCell>{w}</TableCell><TableCell className="whitespace-normal text-muted-foreground">{d}</TableCell></TableRow>)}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}

function Method({ name, text }: { name: string; text: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="mb-1 font-medium">{name}</div>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}
