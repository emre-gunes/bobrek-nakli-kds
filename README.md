# Böbrek Nakli Karar Destek Sistemi

Donör–alıcı eşleştirmesi için çok kriterli karar destek uygulaması.

## Kurulum

```
npm install
npm run dev
```

http://localhost:3000 adresinde `/register` ile hesap oluşturun. `.env.local` içindeki `AUTH_SECRET` değerini kendi değerinizle değiştirin.

Üretim için: `npm run build` ve `npm start`.

## Özellikler

- Eşleştirme ekranında aday kriter puanları, etkin ağırlıklar ve puana uygulanan öncelik bonusları açıklanır.
- Ağırlık değişiminin aday sıralamasına etkisi karşılaştırılır; sıralamalar CSV olarak indirilebilir.
- Simülasyon, donörleri veri veya ters sırada işler ve iki sıranın sonuçlarını karşılaştırır.
- Simülasyon ayarları ve sonuç özetleri kullanıcı hesabına bağlı senaryo olarak saklanıp yeniden yüklenebilir.
- Aday ve donör kayıtları eklenir, düzenlenir, silinir ve alan kurallarına göre doğrulanır.
- Sıralama, simülasyon, senaryo ve veri işlemleri kullanıcıya özel işlem geçmişinde listelenir.

## Yapı

| Yol | İçerik |
|---|---|
| `src/lib/engine.ts` | ABO filtresi, HLA uyumsuzluğu, kriter puanları, AHP, simülasyon, istatistikler |
| `src/lib/methods.ts` | Ağırlıklı toplam, TOPSIS, VIKOR |
| `src/lib/auth.ts` | bcrypt + JWT (jose) oturum yönetimi |
| `src/proxy.ts` | Giriş yapmamış kullanıcıyı `/login` sayfasına yönlendirir |
| `src/app/dashboard/*` | Genel Bakış, Eşleştirme, Simülasyon, Yöntem sayfaları |
| `data/` | CSV kaynak verileri; kullanıcı, senaryo, işlem geçmişi ve düzenlenen kayıtlar için çalışma zamanı JSON dosyaları |

## Yöntemler

Kriterler: HLA uyumu, cPRA, diyaliz süresi, MS, DRI–RRI uyumu, yaş farkı.
AHP ağırlıkları ikili karşılaştırma matrisinden (Saaty) hesaplanır. Diğer yöntemler kaydırıcılardaki ağırlıkları kullanır.
Tier A önceliği, aynı kan grubu bonusu ve acil durum bonusu tüm yöntemlere sonradan eklenir.
