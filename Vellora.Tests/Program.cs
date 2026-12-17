using Vellora.Core.Abstractions;
using Vellora.Core.AI;
using Vellora.Core.Data;
using Vellora.Core.Domain;
using Vellora.Core.Services;

var tempDb = Path.Combine(Path.GetTempPath(), $"vellora_csharp_{Guid.NewGuid():N}.db");
int passed = 0;

void Check(string name, Action test)
{
    test();
    passed++;
    Console.WriteLine($"  [PASS] {name}");
}

void Assert(bool cond, string msg = "Assertion failed")
{
    if (!cond) throw new Exception(msg);
}

void AssertThrows<TEx>(Action act) where TEx : Exception
{
    try { act(); }
    catch (TEx) { return; }
    throw new Exception($"Expected {typeof(TEx).Name} was not thrown.");
}

try
{
    Console.WriteLine("Vellora.Core OOP & SQLite Test Paketi çalışıyor...");
    var db = new VelloraDatabase(tempDb);
    var svc = new RentalService(db);

    Check("1. SQLite şema ve tohum verisi (7 sınıf, 15 model, 9 şube, 149+ araç)", () =>
    {
        Assert(svc.Categories.GetAll().Count == 7, "7 sınıf olmalı");
        Assert(svc.Models.GetAll().Count == 15, "15 model olmalı");
        Assert(svc.Locations.GetAll().Count == 9, "9 şube olmalı");
        var vehicles = svc.Vehicles.GetAll();
        Assert(vehicles.Count >= 149, $"En az 149 araç bekleniyordu, {vehicles.Count} bulundu");
        Assert(vehicles.All(v => v.Plate.StartsWith("23 VLR ")), "Tüm plakalar 23 VLR ile başlamalı");
    });

    Check("2. Kapsülleme + BaseEntity polimorfik Validate() kontrolleri", () =>
    {
        var v = new Vehicle { ModelId = 1, LocationId = 1, Plate = "23vlr555", Year = 2025 };
        Assert(v.Plate == "23 VLR 555", "Plaka otomatik normalize edilmeli");

        var c = new Customer { FullName = "  Ahmet   Kaya ", Phone = "+90 (532) 111-22-33" };
        Assert(c.FullName == "Ahmet Kaya" && c.Phone == "05321112233", "Ad ve telefon normalize edilmeli");

        BaseEntity invalidEntity = new Vehicle { ModelId = 1, LocationId = 1, Plate = "GECERSIZ", Year = 2025 };
        AssertThrows<ValidationException>(() => invalidEntity.Validate());
    });

    Check("3. Çok biçimli IPricingRule stratejileri (hafta sonu %15, ilk kiralama ek sürücü, 7+ gün %10)", () =>
    {
        var sat = DateTime.Today.AddDays(3);
        while (sat.DayOfWeek != DayOfWeek.Saturday) sat = sat.AddDays(1);

        var suv = svc.Categories.GetAll().First(c => c.Slug == "suv");
        var qWeekend = svc.CalculateQuote(suv.Id, sat, sat.AddDays(2), new[] { "driver" }, "0532 999 88 77");
        Assert(qWeekend.FirstDriverFreeApplied, "Yeni müşteride ek sürücü ücretsiz olmalı");
        Assert(qWeekend.WeekendApplied && qWeekend.Discount == (int)Math.Round(2 * suv.DailyPrice * 0.15m, MidpointRounding.AwayFromZero));

        var mon = sat.AddDays(2); // Pazartesi
        var qLong = svc.CalculateQuote(suv.Id, mon, mon.AddDays(7), Array.Empty<string>(), null);
        Assert(qLong.Discount == (int)Math.Round(7 * suv.DailyPrice * 0.10m, MidpointRounding.AwayFromZero), "7+ günde %10 indirim uygulanmalı");
    });

    Check("4. Generic IRepository<T> tam CRUD (Araç, Model, Müşteri, Sınıf Fiyatı)", () =>
    {
        var modelId = svc.Models.GetAll()[0].Id;
        var newVehId = svc.Vehicles.Add(new Vehicle { ModelId = modelId, LocationId = 1, Plate = "23 VLR 888", Year = 2025 });
        var loaded = svc.Vehicles.GetById(newVehId)!;
        Assert(loaded.Plate == "23 VLR 888");

        loaded.Status = VehicleStatus.Maintenance;
        loaded.Year = 2026;
        svc.Vehicles.Update(loaded);
        Assert(svc.Vehicles.GetById(newVehId)!.Status == VehicleStatus.Maintenance);

        svc.Vehicles.Delete(newVehId);
        Assert(svc.Vehicles.GetById(newVehId) is null);

        var custId = svc.Customers.Add(new Customer { FullName = "Zeynep Demir", Phone = "0544 222 33 44", Email = "zeynep@example.com" });
        var cust = svc.Customers.GetById(custId)!;
        cust.FullName = "Zeynep Demir Yılmaz";
        svc.Customers.Update(cust);
        Assert(svc.Customers.GetById(custId)!.FullName == "Zeynep Demir Yılmaz");
        svc.Customers.Delete(custId);
    });

    Check("5. Rezervasyon oluşturma, çakışma önleme ve iptal akışı", () =>
    {
        var pick = DateTime.Today.AddDays(12);
        while (pick.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday) pick = pick.AddDays(1);
        var luks = svc.Categories.GetAll().First(c => c.Slug == "luks");
        var luksModel = svc.Models.GetAll().First(m => m.CategoryId == luks.Id);

        var res = svc.CreateReservation(new ReservationRequest
        {
            CustomerFullName = "Mert Çelik",
            CustomerPhone = "0533 444 55 66",
            LocationId = 3, // Ankara: bu modelden 1 araç var
            CategoryId = luks.Id,
            ModelId = luksModel.Id,
            PickupDate = pick,
            DropoffDate = pick.AddDays(3),
            ExtraKeys = new List<string> { "driver", "full" }
        });

        Assert(res.Code.StartsWith("VL-") && res.Status == ReservationStatus.Active);
        // Aynı şube + aynı model + çakışan tarih -> ConflictException
        AssertThrows<ConflictException>(() => svc.CreateReservation(new ReservationRequest
        {
            CustomerFullName = "Başka Müşteri",
            CustomerPhone = "0535 777 88 99",
            LocationId = 3,
            CategoryId = luks.Id,
            ModelId = luksModel.Id,
            PickupDate = pick.AddDays(1),
            DropoffDate = pick.AddDays(4)
        }));

        svc.CancelReservation(res.Code, adminOverride: true);
        Assert(svc.GetAllReservations().First(r => r.Code == res.Code).Status == ReservationStatus.Cancelled);
    });

    Check("6. IAiAssistantService canlı filo analizi yanıtı", () =>
    {
        IAiAssistantService ai = new LocalRuleBasedAssistantService();
        var snap = svc.BuildFleetSnapshot();
        var answer = ai.AskAsync("Bakımdaki araçlar hangileri?", snap).GetAwaiter().GetResult();
        Assert(answer.Contains("Antalya"), "Antalya'daki bakımdaki araçları raporlamalı");
    });

    Check("7. Kiralama tamamlama, geç teslim cezası, KDV ve müsaitliğe dönüş", () =>
    {
        var pick = DateTime.Today.AddDays(20);
        while (pick.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday) pick = pick.AddDays(1);
        var luks = svc.Categories.GetAll().First(c => c.Slug == "luks");
        var luksModel = svc.Models.GetAll().First(m => m.CategoryId == luks.Id);

        var res = svc.CreateReservation(new ReservationRequest
        {
            CustomerFullName = "Selin Aydın",
            CustomerPhone = "0536 888 77 66",
            LocationId = 3,
            CategoryId = luks.Id,
            ModelId = luksModel.Id,
            PickupDate = pick,
            DropoffDate = pick.AddDays(2)
        });

        Assert(svc.GetAvailableVehicles(3, luks.Id, luksModel.Id, pick, pick.AddDays(2)).Count == 0,
            "Kiralanan tek araç dolu görünmeli");

        var receipt = svc.CompleteReservation(res.Code, lateDays: 2);
        int expectedPenalty = (int)Math.Round(2 * luks.DailyPrice * 1.5m, MidpointRounding.AwayFromZero);
        Assert(receipt.LatePenalty == expectedPenalty, "2 gün geç teslim cezası 1.5x günlük tarife olmalı");
        Assert(receipt.FinalTotal == receipt.BaseTotal + expectedPenalty, "Son toplam gecikme cezasını içermeli");
        Assert(receipt.NetAmount + receipt.VatAmount == receipt.FinalTotal, "KDV dahil toplam KDV+Net toplamına eşit olmalı");

        var reloaded = svc.GetAllReservations().First(r => r.Code == res.Code);
        Assert(reloaded.Status == ReservationStatus.Completed, "Durum Completed olmalı");
        Assert(svc.GetAvailableVehicles(3, luks.Id, luksModel.Id, pick, pick.AddDays(2)).Count == 1,
            "Tamamlanan kiralama sonrası araç tekrar müsait olmalı");

        AssertThrows<ConflictException>(() => svc.CancelReservation(res.Code, adminOverride: true));
    });

    Console.WriteLine($"\nTüm C# testleri başarıyla geçti ({passed}/7)!");
}
finally
{
    foreach (var ext in new[] { "", "-wal", "-shm" })
    {
        if (File.Exists(tempDb + ext)) File.Delete(tempDb + ext);
    }
}

