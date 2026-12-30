# Vellora Rent A Car — C# / DevExpress Masaüstü Otomasyonu & Web Platformu

**Nesne Tabanlı Programlama Dönem Projesi** kapsamında geliştirilen **Vellora Rent A Car**, aynı **SQLite (`vellora.db`)** veritabanını paylaşan iki entegre uygulamadan oluşur:

1. **`Vellora.Desktop` + `Vellora.Core` (C# · .NET 8 · Windows Forms · DevExpress):**
   Yöneticiler ve şube personeli için hazırlanmış tam CRUD destekli, katmanlı OOP mimarisine sahip masaüstü otomasyonu ve **Vella Yapay Zeka Danışmanı**.
2. **`rentacar-site` (Node.js · SQLite · Gemini AI):**
   Müşterilerin çevrimiçi araç incelemesi, anlık müsaitlik/fiyat hesaplaması ve rezervasyon yapması için koyu temalı vitrin platformu.

> **Proje Dokümantasyonu:** [Vellora Dönem Projesi Raporu (PDF)](docs/Vellora_Donem_Projesi_Raporu.pdf)
> **Windows Kurulum Dosyası:** [Vellora_Setup.exe (v1.0.0 İndir)](https://github.com/250542008-sanat/vellora-rentacar/releases/download/v1.0.0/Vellora_Setup.exe)

---

## Proje Yapısı (Katmanlı Mimari)

```text
├── Vellora.sln                  # Visual Studio Solution dosyası
├── Vellora.Core/                # İş mantığı, OOP varlıkları, fiyat stratejileri, AI ve SQLite veri katmanı
│   ├── Abstractions/            # IRepository<T>, IPricingRule, IAiAssistantService arayüzleri
│   ├── Domain/                  # BaseEntity (abstract), varlık sınıfları, özel istisnalar
│   ├── Pricing/                 # Çok biçimli fiyat/indirim stratejileri (Strategy Pattern)
│   ├── Data/                    # VelloraDatabase (SQLite şema + 104 araçlık tohum veri)
│   ├── Repositories/            # Generic IRepository<T> SQLite somut sınıfları (Tam CRUD)
│   ├── Services/                # RentalService (iş kuralları, atomik rezervasyon, raporlama)
│   └── AI/                      # GeminiAssistantService (HttpClient) + Yerel Yedek Analiz Motoru
├── Vellora.Desktop/             # C# Windows Forms + DevExpress masaüstü arayüzü
│   ├── Forms/LoginForm.cs       # DevExpress XtraForm yönetici giriş ekranı
│   ├── Forms/MainForm.cs        # 6 sekmeli DevExpress ana otomasyon formu (GridControl, LookUpEdit vb.)
│   └── Theme/UiFactory.cs       # Koyu tema ve Excel/PDF dışa aktarma yardımcıları
├── Vellora.Tests/               # C# OOP, CRUD, çakışma ve fiyat motoru birim testleri
├── docs/                        # YMH219 proje dokümantasyonu (PDF raporu)
└── rentacar-site/               # Ortak SQLite veritabanını kullanan çevrimiçi müşteri web platformu
```

---

## Nesne Tabanlı Programlama (OOP) İlkeleri Eşleştirmesi

| OOP Kavramı | Uygulamadaki Karşılığı | Dosya |
|---|---|---|
| **Soyut Sınıf (`abstract class`)** | `BaseEntity` (`Id`, soyut `Validate()`, sanal `DisplaySummary`) | `Vellora.Core/Domain/BaseEntity.cs` |
| **Kalıtım (`inheritance`)** | `Vehicle`, `CarModel`, `Category`, `Customer`, `Reservation`, `Location`, `ExtraService`, `SupportMessage` → `BaseEntity` | `Vellora.Core/Domain/Entities.cs` |
| **Kapsülleme (`encapsulation`)** | Özel alanlar (`_plate`, `_phone`, `_dailyPrice`), otomatik plaka (`23 VLR ...`) ve telefon (`05xx...`) normalizasyonu, doğrulama | `Vellora.Core/Domain/Entities.cs` |
| **Arayüzler (`interface`)** | `IRepository<T>`, `IPricingRule`, `IAiAssistantService` | `Vellora.Core/Abstractions/Interfaces.cs` |
| **Çok Biçimlilik (`polymorphism`)** | `PricingEngine` içinde `IPricingRule` stratejilerinin (`FirstBookingFreeDriverRule`, `WeekendDiscountRule`, `LongTermDiscountRule`) polimorfik çalıştırılması; `ResilientAiAssistantService` | `Vellora.Core/Pricing/PricingEngine.cs`, `Vellora.Core/AI/AiAssistantServices.cs` |
| **Generic Yapılar & Koleksiyonlar** | `IRepository<T> where T : BaseEntity`, `List<T>`, `IReadOnlyList<T>`, `Dictionary<string, int>` (sınıf bazlı ciro) | `Vellora.Core/Repositories/SqliteRepositories.cs`, `Vellora.Core/Services/RentalService.cs` |
| **Özel İstisna Yönetimi (`try/catch`)** | `VelloraException` → `ValidationException`, `ConflictException`, `NotFoundException`; arayüzde `ExecuteSafely` ile `XtraMessageBox` gösterimi | `Vellora.Core/Domain/Exceptions.cs`, `Vellora.Desktop/Forms/MainForm.cs` |

---

## Veritabanı Tasarımı (SQLite ER Şeması)

```mermaid
erDiagram
    LOCATIONS ||--o{ VEHICLES : barindirir
    CATEGORIES ||--o{ MODELS : icerir
    MODELS ||--o{ VEHICLES : uretir
    CUSTOMERS ||--o{ RESERVATIONS : yapar
    VEHICLES ||--o{ RESERVATIONS : atanir
    RESERVATIONS ||--o{ RESERVATION_EXTRAS : kapsar
    EXTRAS ||--o{ RESERVATION_EXTRAS : tanimlar
```

---

## Çalıştırma Rehberi (UTM Windows + Visual Studio + DevExpress)

### 0. Projeyi Klonlama
```bash
git clone https://github.com/250542008-sanat/vellora-rentacar.git
cd vellora-rentacar
```

### 1. Ortam Değişkenleri (Yapay Zeka & Yönetici Şifresi)
1. Ana dizindeki `.env.example` dosyasını `.env` olarak kopyalayın:
   ```bash
   cp .env.example .env
   ```
2. Canlı bulut yapay zeka yanıtları için `GEMINI_API_KEY` alanına Google AI Studio anahtarınızı yazın (anahtar girilmezse uygulama hata vermez, yerleşik analiz motoruna otomatik geçer).
3. Varsayılan yönetici girişi: **`admin`** / **`vellora2025`**.

### 2. Masaüstü Otomasyonunu Çalıştırma (UTM Windows / Visual Studio)
1. Proje klasörünü UTM Windows sanal makinenizle paylaşın (UTM Shared Directory) veya Windows masaüstüne kopyalayın.
   > *İpucu:* Klasörü ortak paylaşımlı açarsanız `Vellora.Desktop` otomatik olarak `rentacar-site/data/vellora.db` dosyasına bağlanır; web sitesinden yapılan rezervasyonlar masaüstü otomasyonunda anında görünür!
2. **Visual Studio** içinde `Vellora.sln` dosyasını açın.
3. Çözüm Gezgini'nde (*Solution Explorer*) **`Vellora.Desktop`** projesine sağ tıklayıp **Set as Startup Project** (*Başlangıç Projesi Olarak Ayarla*) seçin.
4. DevExpress yerel paket kaynağı (*DevExpress Local*) üzerinden NuGet paketleri otomatik çözülür; **`F5`** tuşuyla uygulamayı başlatın.

### 3. Testleri Çalıştırma (macOS veya Windows)
```bash
# C# OOP ve SQLite birim & QA testleri
dotnet run --project Vellora.Tests/Vellora.Tests.csproj
dotnet run --project tests/Vellora.Core.QaTests/Vellora.Core.QaTests.csproj

# Web platformu birim & QA entegrasyon testleri
cd rentacar-site && npm test
node --test tests/*.test.js
```

---

## Yapay Zeka Kullanım Beyanı ve Akademik Not

Bu proje, Nesne Tabanlı Programlama dersi dönem projesi yönergesine uygun olarak geliştirilmiştir. Uygulama içinde yer alan **"Vella Yapay Zeka Danışmanı"** özelliği `HttpClient` aracılığıyla Google Gemini API (`gemini-2.5-flash`) kullanır; geliştirme sürecinde kod yapılandırması ve görsel hazırlığında yapay zeka araçlarından yararlanılmıştır. `.env` dosyaları ve API anahtarları `.gitignore` ile sürüm kontrolü dışında tutulmuştur.
