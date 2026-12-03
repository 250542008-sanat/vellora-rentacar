using Vellora.Core.Abstractions;
using Vellora.Core.Domain;

namespace Vellora.Core.Pricing;

public sealed class ExtraLineItem
{
    public string Key { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public int UnitPrice { get; set; }
    public ExtraChargeType ChargeType { get; init; }
    public int TotalPrice { get; set; }
    public bool IsFreePromo { get; set; }
}

public sealed class PricingContext
{
    public required Category Category { get; init; }
    public required DateTime PickupDate { get; init; }
    public required DateTime DropoffDate { get; init; }
    public int Days => (DropoffDate.Date - PickupDate.Date).Days;
    public bool IsFirstCustomerBooking { get; init; }
    public List<ExtraLineItem> ExtraLines { get; } = new();
    public List<string> AppliedNotes { get; } = new();
    public int DiscountAmount { get; set; }

    public int DailyExtrasUnitSum => ExtraLines.Where(x => x.ChargeType == ExtraChargeType.PerDay).Sum(x => x.UnitPrice);
    public int DailyExtrasTotal => ExtraLines.Where(x => x.ChargeType == ExtraChargeType.PerDay).Sum(x => x.TotalPrice);
    public int OnceExtrasTotal => ExtraLines.Where(x => x.ChargeType == ExtraChargeType.Once).Sum(x => x.TotalPrice);
    public int RentalBase => Days * Category.DailyPrice + DailyExtrasTotal;
    public int FinalTotal => Math.Max(0, RentalBase + OnceExtrasTotal - DiscountAmount);
}

public sealed record PriceQuote(
    int Days,
    int DailyRate,
    int DailyTotalWithExtras,
    int ExtrasTotal,
    int Discount,
    int Total,
    bool WeekendApplied,
    bool FirstDriverFreeApplied,
    IReadOnlyList<ExtraLineItem> Lines,
    IReadOnlyList<string> Notes
);

/// <summary>
/// Kural 1: Yeni müşterilerin ilk rezervasyonunda ek sürücü ücretsizdir.
/// </summary>
public sealed class FirstBookingFreeDriverRule : IPricingRule
{
    public string RuleName => "İlk Rezervasyon Ücretsiz Ek Sürücü";

    public void Apply(PricingContext context)
    {
        if (!context.IsFirstCustomerBooking) return;
        var driver = context.ExtraLines.FirstOrDefault(x => x.Key == "driver");
        if (driver is null) return;

        driver.UnitPrice = 0;
        driver.TotalPrice = 0;
        driver.IsFreePromo = true;
        context.AppliedNotes.Add("İlk rezervasyon avantajı: Ek sürücü ücretsiz uygulandı.");
    }
}

/// <summary>
/// Kural 2: Cumartesi veya Pazar başlayan kiralamalarda %15 indirim (web platformu ile birebir uyumlu).
/// </summary>
public sealed class WeekendDiscountRule : IPricingRule
{
    public const decimal Rate = 0.15m;
    public string RuleName => "Hafta Sonu %15 İndirim";

    public void Apply(PricingContext context)
    {
        var day = context.PickupDate.DayOfWeek;
        if (day is not (DayOfWeek.Saturday or DayOfWeek.Sunday)) return;

        var discount = (int)Math.Round(context.RentalBase * Rate, MidpointRounding.AwayFromZero);
        if (discount <= 0) return;

        context.DiscountAmount += discount;
        context.AppliedNotes.Add($"Hafta sonu alış indirimi (%15): -{discount:N0} ₺");
    }
}

/// <summary>
/// Kural 3: 7 gün ve üzeri uzun dönem kiralamalarda hafta sonu indirimi yoksa %10 sadakat indirimi.
/// </summary>
public sealed class LongTermDiscountRule : IPricingRule
{
    public const decimal Rate = 0.10m;
    public string RuleName => "Uzun Dönem (7+ Gün) %10 İndirim";

    public void Apply(PricingContext context)
    {
        if (context.Days < 7 || context.DiscountAmount > 0) return;

        var discount = (int)Math.Round(context.RentalBase * Rate, MidpointRounding.AwayFromZero);
        if (discount <= 0) return;

        context.DiscountAmount += discount;
        context.AppliedNotes.Add($"7+ gün uzun dönem indirimi (%10): -{discount:N0} ₺");
    }
}

/// <summary>
/// IPricingRule stratejilerini sırasıyla çalıştıran polimorfik fiyat hesaplama motoru.
/// </summary>
public sealed class PricingEngine
{
    private readonly IReadOnlyList<IPricingRule> _rules;

    public PricingEngine(IEnumerable<IPricingRule>? customRules = null)
    {
        _rules = (customRules ?? new IPricingRule[]
        {
            new FirstBookingFreeDriverRule(),
            new WeekendDiscountRule(),
            new LongTermDiscountRule()
        }).ToList();
    }

    public PriceQuote Calculate(
        Category category,
        DateTime pickup,
        DateTime dropoff,
        IEnumerable<ExtraService> selectedExtras,
        bool isFirstCustomerBooking)
    {
        if (category is null || category.DailyPrice <= 0)
            throw new ValidationException("Araç sınıfı günlük fiyatı pozitif olmalıdır.");

        var days = (dropoff.Date - pickup.Date).Days;
        if (days < 1) throw new ValidationException("Teslim tarihi alış tarihinden sonra olmalıdır.");
        if (days > 60) throw new ValidationException("En fazla 60 gün kiralama yapılabilir.");

        var ctx = new PricingContext
        {
            Category = category,
            PickupDate = pickup.Date,
            DropoffDate = dropoff.Date,
            IsFirstCustomerBooking = isFirstCustomerBooking
        };

        foreach (var ex in selectedExtras.DistinctBy(e => e.Key))
        {
            if (ex.Price < 0)
                throw new ValidationException("Ek hizmet ücreti negatif olamaz.");

            ctx.ExtraLines.Add(new ExtraLineItem
            {
                Key = ex.Key,
                Name = ex.Name,
                UnitPrice = ex.Price,
                ChargeType = ex.ChargeType,
                TotalPrice = ex.ChargeType == ExtraChargeType.PerDay ? ex.Price * days : ex.Price
            });
        }

        // Çok biçimlilik: her kural aynı arayüz üzerinden kendi iş mantığını uygular
        foreach (var rule in _rules)
        {
            rule.Apply(ctx);
        }

        var grossSubtotal = ctx.RentalBase + ctx.OnceExtrasTotal;
        if (ctx.DiscountAmount < 0)
            throw new ValidationException("İndirim tutarı negatif olamaz.");
        if (ctx.DiscountAmount > grossSubtotal)
            throw new ValidationException("İndirim tutarı toplam kiralama bedelini (%100'ü) aşamaz.");

        return new PriceQuote(
            Days: days,
            DailyRate: category.DailyPrice,
            DailyTotalWithExtras: category.DailyPrice + ctx.DailyExtrasUnitSum,
            ExtrasTotal: ctx.DailyExtrasTotal + ctx.OnceExtrasTotal,
            Discount: ctx.DiscountAmount,
            Total: ctx.FinalTotal,
            WeekendApplied: pickup.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday,
            FirstDriverFreeApplied: ctx.ExtraLines.Any(x => x.IsFreePromo),
            Lines: ctx.ExtraLines,
            Notes: ctx.AppliedNotes
        );
    }
}
