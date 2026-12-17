namespace Vellora.Core.Domain;

/// <summary>
/// Tüm varlık sınıflarının türediği soyut temel sınıf (Abstract Class + Kalıtım + Çok Biçimlilik).
/// </summary>
public abstract class BaseEntity
{
    public int Id { get; set; }

    /// <summary>
    /// Her alt sınıf kendi iş kurallarını doğrular (Polimorfik doğrulama).
    /// </summary>
    public abstract void Validate();

    public virtual string DisplaySummary => $"{GetType().Name} #{Id}";
}

public enum VehicleStatus
{
    Active,
    Maintenance
}

public enum ReservationStatus
{
    Active,
    Cancelled,
    Completed
}

public enum ExtraChargeType
{
    PerDay,
    Once
}
