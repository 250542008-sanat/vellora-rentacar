# Vellora Rent A Car

Koyu temalı, Apple esintili araç kiralama web uygulaması (prototip). Sıfır harici npm bağımlılığı ile Node.js (22.5+) yerleşik `http` ve `node:sqlite` modülleri üzerinde çalışır.

## Özellikler

- **7 Araç Sınıfı, 15 Farklı Model, 102 Araçlık Filo:** Ekonomik Hatchback, Hibrit Konfor, Prestige Sedan, Premium SUV, Aile & Minivan (8 kişilik), Elektrikli GT ve Lüks Cabrio.
- **Etkileşimli Filo Kataloğu & Arama:** Sınıfa göre sekme filtreleme, model detay penceresi, sınıf içi model geçişi ve anlık araç arama.
- **Gerçek Zamanlı Müsaitlik & Fiyatlandırma:** Teslim noktası ve tarihe göre sınıf + model bazında müsaitlik kontrolü (bakımdaki ve çakışan rezervasyonlu araçlar otomatik düşülür).
- **Dinamik Kampanya & Ek Hizmetler:**
  - Hafta sonu (Cumartesi/Pazar) başlayan kiralamalarda **%15 indirim**
  - Yeni müşterilerin ilk rezervasyonunda **ek sürücü ücretsiz**
  - Ek sürücü, bebek koltuğu, tam kasko ve adrese teslimat seçenekleri
- **Rezervasyon Yönetimi:** Benzersiz kod (`VL-XXXXXX`), kod + telefon ile sorgulama, alıştan 24 saat öncesine kadar ücretsiz iptal.
- **Vella Yapay Zeka Asistanı:** `.env` dosyasında `GEMINI_API_KEY` tanımlıysa Gemini API üzerinden canlı yanıt verir; anahtar yoksa yerleşik kural tabanlı yedek asistan otomatik devreye girer. Önerilen araç tek tıkla rezervasyon formuna aktarılır.
- **Yönetim Paneli (`/admin.html`):** Yalnızca yerel makineden (`localhost`) ve yönetici girişiyle (`HttpOnly` oturum çerezi) erişilebilir. Varsayılan giriş `.env` içinden yapılandırılır (`ADMIN_USER=admin`, `ADMIN_PASS=vellora2025`). Özet istatistikler, rezervasyon iptali, araç bakım durumu güncelleme, **yeni araç/model + görsel yükleme**, canlı fiyat yönetimi, müşteri listesi ve destek mesajları.

## Kurulum ve Çalıştırma

Gereksinim: **Node.js 22.5 veya üzeri** (`node:sqlite` yerleşik modülü için).

```bash
cd rentacar-site

# (İsteğe bağlı) Yapay zeka asistanı için Gemini API anahtarı ekleyin
cp .env.example .env
# .env içindeki GEMINI_API_KEY alanını doldurun

# Sunucuyu başlatın (ilk çalıştırmada data/vellora.db otomatik oluşturulur)
node server.js
```

- Ana sayfa: `http://localhost:3000`
- Yönetim paneli: `http://localhost:3000/admin.html`

> `.env` dosyası `.gitignore` içinde yer alır; API anahtarları kesinlikle git deposuna eklenmez.

## Testler

```bash
npm test
```

## Veritabanı Şeması (SQLite)

Veritabanı `data/vellora.db` dosyasında tutulur ve yabancı anahtar (`PRAGMA foreign_keys = ON`) ile WAL modunda çalışır:

- `locations (id, name, city)` — 6 teslim noktası
- `categories (id, slug, name, daily_price, seats, bags, transmission, fuel, description, image)` — 7 araç sınıfı
- `models (id, category_id, name, color, image)` — 15 araç modeli (`categories 1─N models`)
- `vehicles (id, model_id, location_id, plate, year, status)` — filodaki fiziksel araçlar (`models 1─N vehicles`, `locations 1─N vehicles`)
- `customers (id, full_name, phone, email, created_at)`
- `extras (id, key, name, price, per)`
- `reservations (id, code, customer_id, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, status, created_at, cancelled_at)`
- `reservation_extras (reservation_id, extra_id, price)` — `reservations N─M extras`
- `messages (id, name, phone, message, created_at)` — destek formu mesajları

## API Uç Noktaları

| Metot | Yol | Açıklama |
|---|---|---|
| `GET` | `/api/status` | Yapay zeka (Gemini) yapılandırma durumu |
| `GET` | `/api/bootstrap` | Sınıflar, modeller, noktalar, ekstralar, istatistikler ve kurallar |
| `GET` | `/api/availability?location=&pickup=&dropoff=` | Sınıf ve model bazında anlık müsaitlik |
| `POST` | `/api/quote` | Sunucu taraflı fiyat ve indirim hesabı |
| `POST` | `/api/reservations` | Rezervasyon oluşturma (atomik transaction) |
| `POST` | `/api/reservations/lookup` | Kod ve telefon ile rezervasyon sorgulama |
| `POST` | `/api/reservations/mine` | Kayıtlı rezervasyonların güncel durumları |
| `POST` | `/api/reservations/:code/cancel` | Rezervasyon iptali (24 saat kuralı) |
| `POST` | `/api/messages` | Destek mesajı kaydetme |
| `POST` | `/api/chat` | Gemini sohbet proxy'si |
| `GET` | `/api/admin/overview` | Yönetim özeti (sadece `localhost`) |
| `POST` | `/api/admin/vehicles/:id/status` | Araç `active` / `maintenance` geçişi (sadece `localhost`) |
| `POST` | `/api/admin/reservations/:code/cancel` | Yönetici iptali (sadece `localhost`) |

## Yapay Zeka Kullanım Beyanı

Bu proje prototipi Nesne Tabanlı Programlama dönem projesi kapsamında geliştirilmiştir. Vitrin görselleri yapay zeka ile, katalogdaki model fotoğrafları açık lisanslı (Wikimedia Commons CC) kaynaklardan derlenmiştir; sitedeki "Vella" asistanı Google Gemini API (anahtar yoksa yerleşik kural tabanlı yedek motor) ile çalışır. Marka, fiyat, plaka ve iletişim bilgileri örnektir.
