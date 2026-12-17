using System.Security.Cryptography;
using Microsoft.Data.Sqlite;
using Vellora.Core.Abstractions;
using Vellora.Core.Data;
using Vellora.Core.Domain;
using Vellora.Core.Pricing;
using Vellora.Core.Repositories;

namespace Vellora.Core.Services;

public sealed record CategoryRevenueRow(
    string CategoryName,
    int DailyPrice,
    int ActiveVehicles,
    int ReservationCount,
    int Revenue
);

public sealed record CompletionReceipt(
    string Code,
    string Plate,
    string CustomerName,
    int BaseTotal,
    int LateDays,
    int LatePenalty,
    int FinalTotal,
    int NetAmount,
    int VatAmount
);

public sealed record DashboardSummary(
    int TotalVehicles,
    int AvailableToday,
    int RentedToday,
    int InMaintenance,
    int ActiveReservations,
    int CancelledReservations,
    int TotalCustomers,
    int ActiveRevenue,
    int SupportMessages,
    Dictionary<string, int> RevenueByCategory,
    IReadOnlyList<CategoryRevenueRow> CategoryBreakdown
);

public sealed class ReservationRequest
{
    public string CustomerFullName { get; set; } = string.Empty;
    public string CustomerPhone { get; set; } = string.Empty;
    public string? CustomerEmail { get; set; }
    public int LocationId { get; set; }
    public int CategoryId { get; set; }
    public int? ModelId { get; set; }
    public DateTime PickupDate { get; set; }
    public DateTime DropoffDate { get; set; }
    public List<string> ExtraKeys { get; set; } = new();
    public string? DeliveryAddress { get; set; }
}

/// <summary>
/// Rezervasyon, müsaitlik, fiyat hesaplama ve raporlama işlemlerini koordine eden iş mantığı servisi.
/// </summary>
public sealed class RentalService
{
    private const string CodeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private readonly VelloraDatabase _db;
    private readonly PricingEngine _pricing;

    public LocationRepository Locations { get; }
    public CategoryRepository Categories { get; }
    public CarModelRepository Models { get; }
    public VehicleRepository Vehicles { get; }
    public CustomerRepository Customers { get; }
    public ExtraServiceRepository Extras { get; }
    public SupportMessageRepository Messages { get; }

    public RentalService(VelloraDatabase db, PricingEngine? pricing = null)
    {
        _db = db;
        _pricing = pricing ?? new PricingEngine();
        Locations = new LocationRepository(db);
        Categories = new CategoryRepository(db);
        Models = new CarModelRepository(db);
        Vehicles = new VehicleRepository(db);
        Customers = new CustomerRepository(db);
        Extras = new ExtraServiceRepository(db);
        Messages = new SupportMessageRepository(db);
    }

    public IReadOnlyList<Vehicle> GetAvailableVehicles(
        int locationId,
        int categoryId,
        int? modelId,
        DateTime pickup,
        DateTime dropoff)
    {
        ValidateDates(pickup, dropoff);
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT v.id, v.model_id, m.name, m.color, c.id, c.name, c.daily_price,
                   v.location_id, l.name, v.plate, v.year, m.image
            FROM vehicles v
            JOIN models m ON m.id = v.model_id
            JOIN categories c ON c.id = m.category_id
            JOIN locations l ON l.id = v.location_id
            WHERE c.id = $cid
              AND ($mid = 0 OR m.id = $mid)
              AND v.location_id = $lid
              AND v.status = 'active'
              AND NOT EXISTS (
                  SELECT 1 FROM reservations r
                  WHERE r.vehicle_id = v.id AND r.status = 'active'
                    AND r.pickup_date < $dropoff AND r.dropoff_date > $pickup
              )
            ORDER BY v.id;
            """;
        cmd.Parameters.AddWithValue("$cid", categoryId);
        cmd.Parameters.AddWithValue("$mid", modelId ?? 0);
        cmd.Parameters.AddWithValue("$lid", locationId);
        cmd.Parameters.AddWithValue("$pickup", pickup.ToString("yyyy-MM-dd"));
        cmd.Parameters.AddWithValue("$dropoff", dropoff.ToString("yyyy-MM-dd"));

        using var r = cmd.ExecuteReader();
        var list = new List<Vehicle>();
        while (r.Read())
        {
            list.Add(new Vehicle
            {
                Id = r.GetInt32(0),
                ModelId = r.GetInt32(1),
                ModelName = r.GetString(2),
                Color = r.GetString(3),
                CategoryId = r.GetInt32(4),
                CategoryName = r.GetString(5),
                DailyPrice = r.GetInt32(6),
                LocationId = r.GetInt32(7),
                LocationName = r.GetString(8),
                Plate = r.GetString(9),
                Year = r.GetInt32(10),
                Status = VehicleStatus.Active,
                Image = r.IsDBNull(11) ? "images/hero-sedan.png" : r.GetString(11)
            });
        }
        return list;
    }

    public PriceQuote CalculateQuote(
        int categoryId,
        DateTime pickup,
        DateTime dropoff,
        IEnumerable<string> extraKeys,
        string? customerPhone)
    {
        ValidateDates(pickup, dropoff);
        var cat = Categories.GetById(categoryId)
            ?? throw new NotFoundException("Araç sınıfı bulunamadı.");

        var allExtras = Extras.GetAll();
        var chosen = extraKeys
            .Distinct()
            .Select(k => allExtras.FirstOrDefault(e => e.Key == k) ?? throw new ValidationException($"Geçersiz ek hizmet: {k}"))
            .ToList();

        bool firstFree = IsFirstReservationForPhone(customerPhone);
        return _pricing.Calculate(cat, pickup, dropoff, chosen, firstFree);
    }

    public Reservation CreateReservation(ReservationRequest req)
    {
        var customerCheck = new Customer
        {
            FullName = req.CustomerFullName,
            Phone = req.CustomerPhone,
            Email = req.CustomerEmail
        };
        customerCheck.Validate();

        if (Locations.GetById(req.LocationId) is null)
            throw new ValidationException("Geçerli bir teslim noktası seçin.");

        if (req.ModelId is int mid && mid > 0)
        {
            var m = Models.GetById(mid) ?? throw new ValidationException("Seçilen model bulunamadı.");
            if (m.CategoryId != req.CategoryId)
                throw new ValidationException("Seçilen model bu araç sınıfına ait değil.");
        }

        var quote = CalculateQuote(req.CategoryId, req.PickupDate, req.DropoffDate, req.ExtraKeys, customerCheck.Phone);
        var needsDelivery = quote.Lines.Any(l => l.Key == "delivery");
        var address = (req.DeliveryAddress ?? string.Empty).Trim();
        if (needsDelivery && address.Length < 8)
            throw new ValidationException("Adrese teslimat seçildiğinde açık adres (en az 8 karakter) zorunludur.");

        using var conn = _db.OpenConnection();
        using var tx = conn.BeginTransaction();
        try
        {
            // Atomik müsait araç seçimi
            int? vehicleId = null;
            using (var vCmd = conn.CreateCommand())
            {
                vCmd.Transaction = tx;
                vCmd.CommandText = """
                    SELECT v.id FROM vehicles v
                    JOIN models m ON m.id = v.model_id
                    WHERE m.category_id = $cid AND ($mid = 0 OR m.id = $mid)
                      AND v.location_id = $lid AND v.status = 'active'
                      AND NOT EXISTS (
                          SELECT 1 FROM reservations r
                          WHERE r.vehicle_id = v.id AND r.status = 'active'
                            AND r.pickup_date < $drop AND r.dropoff_date > $pick
                      )
                    ORDER BY v.id LIMIT 1;
                    """;
                vCmd.Parameters.AddWithValue("$cid", req.CategoryId);
                vCmd.Parameters.AddWithValue("$mid", req.ModelId ?? 0);
                vCmd.Parameters.AddWithValue("$lid", req.LocationId);
                vCmd.Parameters.AddWithValue("$pick", req.PickupDate.ToString("yyyy-MM-dd"));
                vCmd.Parameters.AddWithValue("$drop", req.DropoffDate.ToString("yyyy-MM-dd"));
                var scalar = vCmd.ExecuteScalar();
                if (scalar is not null && scalar != DBNull.Value) vehicleId = Convert.ToInt32(scalar);
            }

            if (vehicleId is null)
                throw new ConflictException("Seçilen tarih ve teslim noktasında bu kriterlere uygun müsait araç kalmadı.");

            // Müşteri ekle / güncelle
            int customerId;
            using (var cSel = conn.CreateCommand())
            {
                cSel.Transaction = tx;
                cSel.CommandText = "SELECT id FROM customers WHERE phone = $p;";
                cSel.Parameters.AddWithValue("$p", customerCheck.Phone);
                var existing = cSel.ExecuteScalar();
                if (existing is not null && existing != DBNull.Value)
                {
                    customerId = Convert.ToInt32(existing);
                    if (!string.IsNullOrWhiteSpace(customerCheck.Email))
                    {
                        using var cUpd = conn.CreateCommand();
                        cUpd.Transaction = tx;
                        cUpd.CommandText = "UPDATE customers SET email = COALESCE(NULLIF($e, ''), email) WHERE id = $id;";
                        cUpd.Parameters.AddWithValue("$e", customerCheck.Email);
                        cUpd.Parameters.AddWithValue("$id", customerId);
                        cUpd.ExecuteNonQuery();
                    }
                }
                else
                {
                    using var cIns = conn.CreateCommand();
                    cIns.Transaction = tx;
                    cIns.CommandText = "INSERT INTO customers (full_name, phone, email) VALUES ($n, $p, $e); SELECT last_insert_rowid();";
                    cIns.Parameters.AddWithValue("$n", customerCheck.FullName);
                    cIns.Parameters.AddWithValue("$p", customerCheck.Phone);
                    cIns.Parameters.AddWithValue("$e", (object?)customerCheck.Email ?? DBNull.Value);
                    customerId = Convert.ToInt32(cIns.ExecuteScalar());
                }
            }

            var code = GenerateUniqueCode(conn, tx);
            int reservationId;
            using (var rIns = conn.CreateCommand())
            {
                rIns.Transaction = tx;
                rIns.CommandText = """
                    INSERT INTO reservations
                      (code, customer_id, customer_name, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, payment_method, payment_status)
                    VALUES ($co, $cu, $cn, $ve, $pi, $dr, $da, $drt, $ex, $di, $to, $ad, 'pay_at_pickup', 'pay_at_pickup');
                    SELECT last_insert_rowid();
                    """;
                rIns.Parameters.AddWithValue("$co", code);
                rIns.Parameters.AddWithValue("$cu", customerId);
                rIns.Parameters.AddWithValue("$cn", customerCheck.FullName);
                rIns.Parameters.AddWithValue("$ve", vehicleId.Value);
                rIns.Parameters.AddWithValue("$pi", req.PickupDate.ToString("yyyy-MM-dd"));
                rIns.Parameters.AddWithValue("$dr", req.DropoffDate.ToString("yyyy-MM-dd"));
                rIns.Parameters.AddWithValue("$da", quote.Days);
                rIns.Parameters.AddWithValue("$drt", quote.DailyRate);
                rIns.Parameters.AddWithValue("$ex", quote.ExtrasTotal);
                rIns.Parameters.AddWithValue("$di", quote.Discount);
                rIns.Parameters.AddWithValue("$to", quote.Total);
                rIns.Parameters.AddWithValue("$ad", needsDelivery ? address : DBNull.Value);
                reservationId = Convert.ToInt32(rIns.ExecuteScalar());
            }

            foreach (var line in quote.Lines)
            {
                using var exIns = conn.CreateCommand();
                exIns.Transaction = tx;
                exIns.CommandText = """
                    INSERT INTO reservation_extras (reservation_id, extra_id, price)
                    VALUES ($rid, (SELECT id FROM extras WHERE key = $k), $pr);
                    """;
                exIns.Parameters.AddWithValue("$rid", reservationId);
                exIns.Parameters.AddWithValue("$k", line.Key);
                exIns.Parameters.AddWithValue("$pr", line.TotalPrice);
                exIns.ExecuteNonQuery();
            }

            tx.Commit();
            return GetAllReservations().First(r => r.Id == reservationId);
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public IReadOnlyList<Reservation> GetAllReservations()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT r.id, r.code, r.customer_id, COALESCE(NULLIF(r.customer_name, ''), c.full_name) AS full_name, c.phone,
                   r.vehicle_id, v.plate, m.name, m.color, cat.name, l.name,
                   r.pickup_date, r.dropoff_date, r.days, r.daily_rate, r.extras_total,
                   r.discount, r.total, r.delivery_address, r.status, r.created_at, r.cancelled_at,
                   COALESCE((SELECT GROUP_CONCAT(e.name, ', ')
                             FROM reservation_extras re JOIN extras e ON e.id = re.extra_id
                             WHERE re.reservation_id = r.id), '') AS extras_summary,
                   COALESCE(r.payment_method, 'online_card'),
                   COALESCE(r.payment_status, 'paid'),
                   r.card_last4
            FROM reservations r
            JOIN customers c ON c.id = r.customer_id
            JOIN vehicles v ON v.id = r.vehicle_id
            JOIN models m ON m.id = v.model_id
            JOIN categories cat ON cat.id = m.category_id
            JOIN locations l ON l.id = v.location_id
            ORDER BY r.id DESC;
            """;
        using var r = cmd.ExecuteReader();
        var list = new List<Reservation>();
        while (r.Read())
        {
            list.Add(new Reservation
            {
                Id = r.GetInt32(0),
                Code = r.GetString(1),
                CustomerId = r.GetInt32(2),
                CustomerName = r.GetString(3),
                CustomerPhone = r.GetString(4),
                VehicleId = r.GetInt32(5),
                Plate = r.GetString(6),
                ModelName = r.GetString(7),
                Color = r.GetString(8),
                CategoryName = r.GetString(9),
                LocationName = r.GetString(10),
                PickupDate = DateTime.Parse(r.GetString(11)),
                DropoffDate = DateTime.Parse(r.GetString(12)),
                Days = r.GetInt32(13),
                DailyRate = r.GetInt32(14),
                ExtrasTotal = r.GetInt32(15),
                Discount = r.GetInt32(16),
                Total = r.GetInt32(17),
                DeliveryAddress = r.IsDBNull(18) ? null : r.GetString(18),
                Status = r.GetString(19) switch
                {
                    "cancelled" => ReservationStatus.Cancelled,
                    "completed" => ReservationStatus.Completed,
                    _ => ReservationStatus.Active
                },
                CreatedAt = r.GetString(20),
                CancelledAt = r.IsDBNull(21) ? null : r.GetString(21),
                ExtrasSummary = r.GetString(22),
                PaymentMethod = r.GetString(23),
                PaymentStatus = r.GetString(24),
                CardLast4 = r.IsDBNull(25) ? null : r.GetString(25)
            });
        }
        return list;
    }

    public void CancelReservation(string code, bool adminOverride = true)
    {
        var res = GetAllReservations().FirstOrDefault(r => string.Equals(r.Code, code.Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new NotFoundException("Rezervasyon bulunamadı.");

        if (res.Status == ReservationStatus.Cancelled)
            throw new ConflictException("Bu rezervasyon zaten iptal edilmiş.");
        if (res.Status == ReservationStatus.Completed)
            throw new ConflictException("Tamamlanmış bir rezervasyon iptal edilemez.");

        if (!adminOverride && !res.IsFreeCancellable)
            throw new ConflictException("Ücretsiz iptal süresi (alıştan 24 saat önce) geçti.");

        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE reservations SET status = 'cancelled', cancelled_at = datetime('now') WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", res.Id);
        cmd.ExecuteNonQuery();
    }

    public CompletionReceipt CompleteReservation(string code, int lateDays = 0)
    {
        if (lateDays < 0 || lateDays > 60)
            throw new ValidationException("Geç teslim günü 0 ile 60 arasında olmalıdır.");

        var res = GetAllReservations().FirstOrDefault(r => string.Equals(r.Code, code.Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new NotFoundException("Rezervasyon bulunamadı.");

        if (res.Status == ReservationStatus.Cancelled)
            throw new ConflictException("İptal edilmiş rezervasyon tamamlanamaz.");
        if (res.Status == ReservationStatus.Completed)
            throw new ConflictException("Bu rezervasyon zaten tamamlanmış.");

        int latePenalty = (int)Math.Round(lateDays * res.DailyRate * 1.5m, MidpointRounding.AwayFromZero);
        int finalTotal = res.Total + latePenalty;
        int netAmount = (int)Math.Round(finalTotal / 1.20m, MidpointRounding.AwayFromZero);
        int vatAmount = finalTotal - netAmount;

        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE reservations SET status = 'completed', total = $tot, payment_status = 'paid' WHERE id = $id;";
        cmd.Parameters.AddWithValue("$tot", finalTotal);
        cmd.Parameters.AddWithValue("$id", res.Id);
        cmd.ExecuteNonQuery();

        return new CompletionReceipt(
            Code: res.Code,
            Plate: res.Plate,
            CustomerName: res.CustomerName,
            BaseTotal: res.Total,
            LateDays: lateDays,
            LatePenalty: latePenalty,
            FinalTotal: finalTotal,
            NetAmount: netAmount,
            VatAmount: vatAmount);
    }

    public DashboardSummary GetDashboardSummary()
    {
        var vehicles = Vehicles.GetAll();
        var reservations = GetAllReservations();
        var categories = Categories.GetAll();
        var customers = Customers.GetAll();
        var messages = Messages.GetAll();

        int totalVeh = vehicles.Count;
        int maint = vehicles.Count(v => v.Status == VehicleStatus.Maintenance);
        int rented = vehicles.Count(v => v.IsRentedToday);
        int avail = Math.Max(0, totalVeh - maint - rented);

        var activeRes = reservations.Where(r => r.Status == ReservationStatus.Active).ToList();
        var earnedRes = reservations.Where(r => r.Status != ReservationStatus.Cancelled).ToList();
        var revByCat = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        foreach (var c in categories) revByCat[c.Name] = 0;
        foreach (var r in earnedRes)
        {
            revByCat[r.CategoryName] = revByCat.GetValueOrDefault(r.CategoryName) + r.Total;
        }

        var breakdown = categories.Select(c => new CategoryRevenueRow(
            CategoryName: c.Name,
            DailyPrice: c.DailyPrice,
            ActiveVehicles: c.ActiveFleetCount,
            ReservationCount: earnedRes.Count(r => r.CategoryName == c.Name),
            Revenue: revByCat.GetValueOrDefault(c.Name)
        )).ToList();

        return new DashboardSummary(
            TotalVehicles: totalVeh,
            AvailableToday: avail,
            RentedToday: rented,
            InMaintenance: maint,
            ActiveReservations: activeRes.Count,
            CancelledReservations: reservations.Count(r => r.Status == ReservationStatus.Cancelled),
            TotalCustomers: customers.Count,
            ActiveRevenue: earnedRes.Sum(r => r.Total),
            SupportMessages: messages.Count,
            RevenueByCategory: revByCat,
            CategoryBreakdown: breakdown
        );
    }

    public FleetSnapshot BuildFleetSnapshot()
    {
        var sum = GetDashboardSummary();
        var vehicles = Vehicles.GetAll();
        return new FleetSnapshot(
            TotalVehicles: sum.TotalVehicles,
            AvailableToday: sum.AvailableToday,
            RentedToday: sum.RentedToday,
            InMaintenance: sum.InMaintenance,
            ActiveReservations: sum.ActiveReservations,
            TotalCustomers: sum.TotalCustomers,
            TotalRevenue: sum.ActiveRevenue,
            Categories: Categories.GetAll(),
            Models: Models.GetAll(),
            Locations: Locations.GetAll(),
            MaintenanceVehicles: vehicles.Where(v => v.Status == VehicleStatus.Maintenance).ToList()
        );
    }

    private bool IsFirstReservationForPhone(string? rawPhone)
    {
        var np = Customer.NormalizePhone(rawPhone);
        if (np is null) return false;
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT EXISTS (
                SELECT 1 FROM reservations r
                JOIN customers c ON c.id = r.customer_id
                WHERE c.phone = $p AND r.status != 'cancelled'
            );
            """;
        cmd.Parameters.AddWithValue("$p", np);
        return Convert.ToInt32(cmd.ExecuteScalar()) == 0;
    }

    private static void ValidateDates(DateTime pickup, DateTime dropoff)
    {
        if (pickup.Date < DateTime.Today)
            throw new ValidationException("Alış tarihi geçmişte olamaz.");
        var days = (dropoff.Date - pickup.Date).Days;
        if (days < 1)
            throw new ValidationException("Teslim tarihi alış tarihinden sonra olmalıdır.");
        if (days > 60)
            throw new ValidationException("Bir rezervasyon en fazla 60 gün olabilir.");
    }

    private static string GenerateUniqueCode(SqliteConnection conn, SqliteTransaction tx)
    {
        Span<char> buf = stackalloc char[9];
        "VL-".AsSpan().CopyTo(buf);
        for (int attempt = 0; attempt < 25; attempt++)
        {
            for (int i = 0; i < 6; i++)
                buf[3 + i] = CodeChars[RandomNumberGenerator.GetInt32(CodeChars.Length)];
            var code = new string(buf);

            using var chk = conn.CreateCommand();
            chk.Transaction = tx;
            chk.CommandText = "SELECT 1 FROM reservations WHERE code = $c;";
            chk.Parameters.AddWithValue("$c", code);
            if (chk.ExecuteScalar() is null) return code;
        }
        throw new VelloraException("Benzersiz rezervasyon kodu üretilemedi.");
    }
}
