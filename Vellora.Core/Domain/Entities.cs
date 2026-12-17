using System.Text.RegularExpressions;

namespace Vellora.Core.Domain;

public sealed class Location : BaseEntity
{
    private string _name = string.Empty;
    private string _city = string.Empty;

    public string Name
    {
        get => _name;
        set => _name = (value ?? string.Empty).Trim();
    }

    public string City
    {
        get => _city;
        set => _city = (value ?? string.Empty).Trim();
    }

    public override void Validate()
    {
        if (Name.Length < 3) throw new ValidationException("Teslim noktası adı en az 3 karakter olmalıdır.");
        if (City.Length < 2) throw new ValidationException("Şehir adı girilmelidir.");
    }

    public override string DisplaySummary => $"{Name} ({City})";
    public override string ToString() => Name;
}

public sealed class Category : BaseEntity
{
    private int _dailyPrice;
    private int _seats = 5;
    private int _bags = 2;

    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    public int DailyPrice
    {
        get => _dailyPrice;
        set => _dailyPrice = value;
    }

    public int Seats
    {
        get => _seats;
        set => _seats = value;
    }

    public int Bags
    {
        get => _bags;
        set => _bags = value;
    }

    public string Transmission { get; set; } = "Otomatik";
    public string Fuel { get; set; } = "Benzin";
    public string Description { get; set; } = string.Empty;
    public string Image { get; set; } = "images/hero-sedan.png";
    public int ActiveFleetCount { get; set; }

    public override void Validate()
    {
        if (string.IsNullOrWhiteSpace(Name) || Name.Trim().Length < 2)
            throw new ValidationException("Araç sınıfı adı geçersiz.");
        if (DailyPrice < 100 || DailyPrice > 50_000)
            throw new ValidationException("Günlük fiyat 100 ₺ ile 50.000 ₺ arasında olmalıdır.");
        if (Seats < 2 || Seats > 16)
            throw new ValidationException("Koltuk sayısı 2 ile 16 arasında olmalıdır.");
    }

    public override string DisplaySummary => $"{Name} ({DailyPrice:N0} ₺/gün)";
    public override string ToString() => DisplaySummary;
}

public sealed class CarModel : BaseEntity
{
    private string _name = string.Empty;
    private string _color = string.Empty;

    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string CategorySlug { get; set; } = string.Empty;
    public int DailyPrice { get; set; }

    public string Name
    {
        get => _name;
        set => _name = Regex.Replace((value ?? string.Empty).Trim(), @"\s+", " ");
    }

    public string Color
    {
        get => _color;
        set => _color = (value ?? string.Empty).Trim();
    }

    public string Image { get; set; } = "images/hero-sedan.png";
    public int ActiveFleetCount { get; set; }

    public override void Validate()
    {
        if (CategoryId <= 0) throw new ValidationException("Araç sınıfı seçilmelidir.");
        if (Name.Length < 3 || Name.Length > 60)
            throw new ValidationException("Model adı 3–60 karakter arasında olmalıdır.");
        if (Color.Length < 2 || Color.Length > 30)
            throw new ValidationException("Renk bilgisi 2–30 karakter arasında olmalıdır.");
    }

    public override string DisplaySummary => $"{Name} ({Color})";
    public override string ToString() => DisplaySummary;
}

public sealed class Vehicle : BaseEntity
{
    private static readonly Regex PlateRegex = new(@"^[0-9]{2}\s[A-Z]{1,3}\s[0-9]{2,4}$", RegexOptions.Compiled);
    private string _plate = string.Empty;
    private int _year = DateTime.Now.Year;

    public int ModelId { get; set; }
    public string ModelName { get; set; } = string.Empty;
    public string Color { get; set; } = string.Empty;
    public string Image { get; set; } = "images/hero-sedan.png";
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public int DailyPrice { get; set; }
    public int LocationId { get; set; }
    public string LocationName { get; set; } = string.Empty;

    public string Plate
    {
        get => _plate;
        set => _plate = NormalizePlate(value);
    }

    public int Year
    {
        get => _year;
        set => _year = value;
    }

    public VehicleStatus Status { get; set; } = VehicleStatus.Active;
    public bool IsRentedToday { get; set; }

    public string StatusDisplay => Status == VehicleStatus.Maintenance
        ? "Bakımda"
        : (IsRentedToday ? "Bugün Kirada" : "Aktif / Müsait");

    public static string NormalizePlate(string? raw)
    {
        var cleaned = Regex.Replace((raw ?? string.Empty).Trim().ToUpperInvariant(), @"\s+", " ");
        var m = Regex.Match(cleaned.Replace(" ", ""), @"^([0-9]{2})([A-Z]{1,3})([0-9]{2,4})$");
        return m.Success ? $"{m.Groups[1].Value} {m.Groups[2].Value} {m.Groups[3].Value}" : cleaned;
    }

    public static bool IsValidTurkishPlate(string? plate)
    {
        if (string.IsNullOrWhiteSpace(plate)) return false;
        var m = Regex.Match(plate.Trim(), @"^([0-9]{2})\s([A-Z]{1,3})\s([0-9]{2,4})$");
        if (!m.Success) return false;
        int prov = int.Parse(m.Groups[1].Value);
        int serial = int.Parse(m.Groups[3].Value);
        return prov >= 1 && prov <= 81 && serial > 0;
    }

    public override void Validate()
    {
        if (ModelId <= 0) throw new ValidationException("Araç modeli seçilmelidir.");
        if (LocationId <= 0) throw new ValidationException("Teslim noktası seçilmelidir.");
        if (!PlateRegex.IsMatch(Plate) || !IsValidTurkishPlate(Plate))
            throw new ValidationException("Geçerli bir Türkiye plakası girin (örn. 23 VLR 101).");
        if (Year < 2018 || Year > 2027)
            throw new ValidationException("Model yılı 2018–2027 arasında olmalıdır.");
    }

    public override string DisplaySummary => $"{Plate} · {ModelName} ({Color}, {Year})";
}

public sealed class Customer : BaseEntity
{
    private string _fullName = string.Empty;
    private string _phone = string.Empty;
    private string? _email;

    public string FullName
    {
        get => _fullName;
        set => _fullName = Regex.Replace((value ?? string.Empty).Trim(), @"\s+", " ");
    }

    public string Phone
    {
        get => _phone;
        set => _phone = NormalizePhone(value) ?? (value ?? string.Empty).Trim();
    }

    public string? Email
    {
        get => _email;
        set => _email = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    public string CreatedAt { get; set; } = string.Empty;
    public int TotalBookings { get; set; }
    public int ActiveBookings { get; set; }
    public int TotalSpent { get; set; }

    public static string? NormalizePhone(string? raw)
    {
        var digits = Regex.Replace(raw ?? string.Empty, @"\D", "");
        if (digits.StartsWith("90") && digits.Length == 12) digits = digits[2..];
        if (digits.Length == 10) digits = "0" + digits;
        return Regex.IsMatch(digits, @"^05\d{9}$") ? digits : null;
    }

    private static readonly Regex NameWordRegex = new(@"^[\p{L}]+(?:[-'\.][\p{L}]+)*$", RegexOptions.Compiled);
    private static readonly Regex StrictEmailRegex = new(@"^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$", RegexOptions.Compiled);

    public override void Validate()
    {
        var words = FullName.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length < 2 || FullName.Length < 5 || FullName.Length > 80 || !words.All(w => NameWordRegex.IsMatch(w)))
            throw new ValidationException("Lütfen müşterinin ad ve soyadını eksiksiz girin.");
        if (NormalizePhone(Phone) is null)
            throw new ValidationException("Geçerli bir cep telefonu girin (05xx xxx xx xx).");
        if (Email is not null && (Email.Length > 254 || !StrictEmailRegex.IsMatch(Email)))
            throw new ValidationException("E-posta adresi formatı geçersiz.");
    }

    public override string DisplaySummary => $"{FullName} ({Phone})";
}

public sealed class ExtraService : BaseEntity
{
    public string Key { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Price { get; set; }
    public ExtraChargeType ChargeType { get; set; }

    public override void Validate()
    {
        if (string.IsNullOrWhiteSpace(Key) || string.IsNullOrWhiteSpace(Name))
            throw new ValidationException("Ek hizmet anahtarı ve adı zorunludur.");
        if (Price < 0) throw new ValidationException("Ek hizmet ücreti negatif olamaz.");
    }

    public override string DisplaySummary =>
        $"{Name} (+{Price:N0} ₺{(ChargeType == ExtraChargeType.PerDay ? "/gün" : " tek sefer")})";
}

public sealed class Reservation : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public int CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerPhone { get; set; } = string.Empty;
    public int VehicleId { get; set; }
    public string Plate { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public string Color { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public string LocationName { get; set; } = string.Empty;
    public DateTime PickupDate { get; set; }
    public DateTime DropoffDate { get; set; }
    public int Days { get; set; }
    public int DailyRate { get; set; }
    public int ExtrasTotal { get; set; }
    public int Discount { get; set; }
    public int Total { get; set; }
    public string? DeliveryAddress { get; set; }
    public string PaymentMethod { get; set; } = "online_card";
    public string PaymentStatus { get; set; } = "paid";
    public string? CardLast4 { get; set; }
    public ReservationStatus Status { get; set; } = ReservationStatus.Active;
    public string CreatedAt { get; set; } = string.Empty;
    public string? CancelledAt { get; set; }
    public string ExtrasSummary { get; set; } = string.Empty;

    public string PaymentSummary => PaymentMethod == "pay_at_pickup"
        ? "Teslimatta POS"
        : (!string.IsNullOrWhiteSpace(CardLast4) ? $"Online Kart (•••• {CardLast4})" : "Online Ödendi");

    public string StatusDisplay => Status switch
    {
        ReservationStatus.Active => "Aktif",
        ReservationStatus.Completed => "Tamamlandı",
        _ => "İptal Edildi"
    };

    public DateTime FreeCancelDeadline => PickupDate.Date.AddHours(10).AddHours(-24);
    public bool IsFreeCancellable => Status == ReservationStatus.Active && DateTime.Now <= FreeCancelDeadline;

    public override void Validate()
    {
        if (CustomerId <= 0) throw new ValidationException("Müşteri seçilmelidir.");
        if (VehicleId <= 0) throw new ValidationException("Araç seçilmelidir.");
        var days = (DropoffDate.Date - PickupDate.Date).Days;
        if (days < 1) throw new ValidationException("Teslim tarihi alış tarihinden sonra olmalıdır.");
        if (days > 60) throw new ValidationException("Bir rezervasyon en fazla 60 gün sürebilir.");
    }

    public override string DisplaySummary => $"{Code} · {CustomerName} · {Plate} ({Total:N0} ₺)";
}

public sealed class SupportMessage : BaseEntity
{
    public string SenderName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string MessageText { get; set; } = string.Empty;
    public string CreatedAt { get; set; } = string.Empty;

    public override void Validate()
    {
        if (SenderName.Trim().Length < 2) throw new ValidationException("Gönderen adı en az 2 karakter olmalıdır.");
        if (Customer.NormalizePhone(Phone) is null) throw new ValidationException("Geçerli bir telefon girin.");
        if (MessageText.Trim().Length < 5) throw new ValidationException("Mesaj en az 5 karakter olmalıdır.");
    }
}
