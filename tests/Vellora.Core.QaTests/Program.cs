using Vellora.Core.Abstractions;
using Vellora.Core.Data;
using Vellora.Core.Domain;
using Vellora.Core.Pricing;
using Vellora.Core.Services;

var tempDb = Path.Combine(Path.GetTempPath(), $"vellora_core_qa_{Guid.NewGuid():N}.db");
int passed = 0;
int failed = 0;
var failures = new List<string>();

void RunTest(string name, Action test)
{
    try
    {
        test();
        passed++;
        Console.WriteLine($"  [PASS] {name}");
    }
    catch (Exception ex)
    {
        failed++;
        var detail = $"{name} -> {ex.GetType().Name}: {ex.Message}";
        failures.Add(detail);
        Console.WriteLine($"  [FAIL] {detail}");
    }
}

void Expect(bool cond, string msg)
{
    if (!cond) throw new InvalidOperationException(msg);
}

void ExpectThrows<TEx>(Action act, string msg) where TEx : Exception
{
    try
    {
        act();
    }
    catch (TEx)
    {
        return;
    }
    catch (Exception other)
    {
        throw new InvalidOperationException($"{msg} (Beklenen: {typeof(TEx).Name}, Fırlatılan: {other.GetType().Name}: {other.Message})");
    }
    throw new InvalidOperationException($"{msg} (Hiç istisna fırlatılmadı)");
}

try
{
    Console.WriteLine("=== Vellora.Core C# QA Birim & Entegrasyon Test Paketi ===");
    var db = new VelloraDatabase(tempDb);
    var svc = new RentalService(db);

    DateTime FutureMonday(int offsetDays)
    {
        var d = DateTime.Today.AddDays(offsetDays);
        while (d.DayOfWeek != DayOfWeek.Monday) d = d.AddDays(1);
        return d;
    }

    var baseMon = FutureMonday(20);

    RunTest("C# QA 1: İzole veritabanı canlı vellora.db dosyasından tamamen bağımsızdır", () =>
    {
        Expect(!db.DatabasePath.Contains("rentacar-site"), "Canlı veritabanı kullanılmamalı");
        Expect(svc.Categories.GetAll().Count == 7, "7 araç sınıfı olmalı");
        Expect(svc.Models.GetAll().Count == 15, "15 model olmalı");
    });

    RunTest("C# QA 2: Çifte Rezervasyon (birebir aynı, başlangıç, bitiş, ara gün ve kapsayan çakışmalar)", () =>
    {
        var ankara = svc.Locations.GetAll().First(l => l.Name == "Ankara Esenboğa");
        var luks = svc.Categories.GetAll().First(c => c.Slug == "luks");
        var luksModel = svc.Models.GetAll().First(m => m.CategoryId == luks.Id);

        var start = baseMon;
        var end = baseMon.AddDays(5);

        var r1 = svc.CreateReservation(new ReservationRequest
        {
            CustomerFullName = "Cemil Kaya",
            CustomerPhone = "0532 101 01 01",
            LocationId = ankara.Id,
            CategoryId = luks.Id,
            ModelId = luksModel.Id,
            PickupDate = start,
            DropoffDate = end
        });
        Expect(r1.Status == ReservationStatus.Active, "İlk rezervasyon aktif olmalı");

        var cases = new (DateTime p, DateTime d, string label)[]
        {
            (start, end, "Birebir aynı tarih"),
            (start.AddDays(-2), start.AddDays(2), "Başlangıç çakışması"),
            (end.AddDays(-2), end.AddDays(2), "Bitiş çakışması"),
            (start.AddDays(1), end.AddDays(-1), "Ara gün çakışması"),
            (start.AddDays(-3), end.AddDays(3), "Dıştan kapsayan çakışma")
        };

        foreach (var c in cases)
        {
            ExpectThrows<ConflictException>(() => svc.CreateReservation(new ReservationRequest
            {
                CustomerFullName = "İkinci Müşteri",
                CustomerPhone = "0533 202 02 02",
                LocationId = ankara.Id,
                CategoryId = luks.Id,
                ModelId = luksModel.Id,
                PickupDate = c.p,
                DropoffDate = c.d
            }), $"{c.label} ConflictException fırlatmalıydı");
        }
    });

    RunTest("C# QA 3: Geçersiz tarihler (geçmiş tarih, 0 gün, negatif süre ve >60 gün) reddedilir", () =>
    {
        var suv = svc.Categories.GetAll().First(c => c.Slug == "suv");
        ExpectThrows<ValidationException>(
            () => svc.CalculateQuote(suv.Id, DateTime.Today.AddDays(-1), DateTime.Today.AddDays(2), Array.Empty<string>(), null),
            "Geçmiş tarih reddedilmeli");
        ExpectThrows<ValidationException>(
            () => svc.CalculateQuote(suv.Id, baseMon, baseMon, Array.Empty<string>(), null),
            "0 günlük kiralama reddedilmeli");
        ExpectThrows<ValidationException>(
            () => svc.CalculateQuote(suv.Id, baseMon.AddDays(4), baseMon.AddDays(1), Array.Empty<string>(), null),
            "Negatif süreli kiralama reddedilmeli");
        ExpectThrows<ValidationException>(
            () => svc.CalculateQuote(suv.Id, baseMon, baseMon.AddDays(61), Array.Empty<string>(), null),
            "61 günlük kiralama reddedilmeli");
    });

    RunTest("C# QA 4: PricingEngine negatif araç fiyatı, negatif ekstra fiyatı, negatif indirim ve >%100 indirimi reddeder", () =>
    {
        var engine = new PricingEngine();
        var negCat = new Category { Id = 99, Name = "Bozuk", Slug = "bozuk", DailyPrice = -500 };
        ExpectThrows<ValidationException>(
            () => engine.Calculate(negCat, baseMon, baseMon.AddDays(3), Array.Empty<ExtraService>(), false),
            "Negatif günlük araç fiyatı ValidationException fırlatmalı");

        var validCat = new Category { Id = 1, Name = "SUV", Slug = "suv", DailyPrice = 1450 };
        var negExtra = new ExtraService { Id = 99, Key = "bad", Name = "Bozuk Ekstra", Price = -200, ChargeType = ExtraChargeType.PerDay };
        ExpectThrows<ValidationException>(
            () => engine.Calculate(validCat, baseMon, baseMon.AddDays(2), new[] { negExtra }, false),
            "Negatif ekstra ücreti ValidationException fırlatmalı");

        var over100Engine = new PricingEngine(new IPricingRule[] { new CustomPercentDiscountRule(1.25m) });
        ExpectThrows<ValidationException>(
            () => over100Engine.Calculate(validCat, baseMon, baseMon.AddDays(2), Array.Empty<ExtraService>(), false),
            "%100'den büyük indirim ValidationException fırlatmalı");

        var negDiscEngine = new PricingEngine(new IPricingRule[] { new CustomPercentDiscountRule(-0.20m) });
        ExpectThrows<ValidationException>(
            () => negDiscEngine.Calculate(validCat, baseMon, baseMon.AddDays(2), Array.Empty<ExtraService>(), false),
            "Negatif indirim ValidationException fırlatmalı");
    });

    RunTest("C# QA 5: İptal edilen ilk rezervasyon ücretsiz ek sürücü hakkını yakmaz", () =>
    {
        var sedan = svc.Categories.GetAll().First(c => c.Slug == "sedan");
        var phone = "0542 909 09 09";

        var r1 = svc.CreateReservation(new ReservationRequest
        {
            CustomerFullName = "Selma Yıldız",
            CustomerPhone = phone,
            LocationId = 1,
            CategoryId = sedan.Id,
            PickupDate = baseMon.AddDays(12),
            DropoffDate = baseMon.AddDays(14),
            ExtraKeys = new List<string> { "driver" }
        });
        svc.CancelReservation(r1.Code, adminOverride: true);

        var qRetry = svc.CalculateQuote(sedan.Id, baseMon.AddDays(16), baseMon.AddDays(18), new[] { "driver" }, phone);
        Expect(qRetry.FirstDriverFreeApplied, "İptal edilmiş rezervasyon ilk kiralama hakkını yakmamalı");
    });

    RunTest("C# QA 6: Bakımdaki veya bugün kirada olan araç yönetimi ve iptal sonrası müsaitliğe dönüş", () =>
    {
        var izmir = svc.Locations.GetAll().First(l => l.Name == "İzmir Adnan Menderes");
        var luks = svc.Categories.GetAll().First(c => c.Slug == "luks");
        var luksModel = svc.Models.GetAll().First(m => m.CategoryId == luks.Id);

        // Bugün başlayan aktif kiralama oluştur -> araç bugün kirada olmalı
        var rToday = svc.CreateReservation(new ReservationRequest
        {
            CustomerFullName = "Aktif Sürücü",
            CustomerPhone = "0536 404 04 04",
            LocationId = izmir.Id,
            CategoryId = luks.Id,
            ModelId = luksModel.Id,
            PickupDate = DateTime.Today,
            DropoffDate = DateTime.Today.AddDays(3)
        });

        var rentedVeh = svc.Vehicles.GetById(rToday.VehicleId)!;
        Expect(rentedVeh.IsRentedToday, "Araç bugün kirada görünmeli");

        // Bugün müşteride kirada olan aracın bakıma alınması engellenmeli
        rentedVeh.Status = VehicleStatus.Maintenance;
        ExpectThrows<ConflictException>(
            () => svc.Vehicles.Update(rentedVeh),
            "Bugün müşteride kirada olan araç bakıma alınamamalı");

        // Rezervasyon iptal edilince araç tekrar müsait duruma dönmeli
        svc.CancelReservation(rToday.Code, adminOverride: true);
        var freedVeh = svc.Vehicles.GetById(rToday.VehicleId)!;
        Expect(!freedVeh.IsRentedToday && freedVeh.Status == VehicleStatus.Active, "İptal sonrası araç müsait olmalı");
    });

    RunTest("C# QA 7: Geçersiz plaka il kodları (00/82/99), rakamlı müşteri adı ve bozuk e-posta reddedilir", () =>
    {
        foreach (var badPlate in new[] { "00 VLR 100", "82 ABC 123", "99 ZZZ 999", "23 VLR 000" })
        {
            var v = new Vehicle { ModelId = 1, LocationId = 1, Plate = badPlate, Year = 2025 };
            ExpectThrows<ValidationException>(() => v.Validate(), $"Geçersiz plaka reddedilmeliydi: {badPlate}");
        }

        foreach (var badName in new[] { "123 456", "$$$ @@@", "<script> x" })
        {
            var c = new Customer { FullName = badName, Phone = "0532 111 22 33" };
            ExpectThrows<ValidationException>(() => c.Validate(), $"Geçersiz müşteri adı reddedilmeliydi: {badName}");
        }

        foreach (var badEmail in new[] { "a@...", "test@..com", "user@domain." })
        {
            var c = new Customer { FullName = "Ahmet Yılmaz", Phone = "0532 111 22 33", Email = badEmail };
            ExpectThrows<ValidationException>(() => c.Validate(), $"Geçersiz e-posta reddedilmeliydi: {badEmail}");
        }
    });

    Console.WriteLine($"\nSonuç: {passed} PASS, {failed} FAIL");
    if (failed > 0) Environment.ExitCode = 1;
}
finally
{
    foreach (var ext in new[] { "", "-wal", "-shm" })
    {
        if (File.Exists(tempDb + ext)) File.Delete(tempDb + ext);
    }
}

sealed class CustomPercentDiscountRule : IPricingRule
{
    private readonly decimal _rate;
    public CustomPercentDiscountRule(decimal rate) => _rate = rate;
    public string RuleName => $"Özel İndirim %{_rate * 100}";
    public void Apply(PricingContext context)
    {
        context.DiscountAmount += (int)Math.Round(context.RentalBase * _rate, MidpointRounding.AwayFromZero);
    }
}
