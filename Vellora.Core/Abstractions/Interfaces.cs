using Vellora.Core.Domain;
using Vellora.Core.Pricing;

namespace Vellora.Core.Abstractions;

/// <summary>
/// Generic Repository arayüzü (Interface + Generic Yapı).
/// </summary>
public interface IRepository<T> where T : BaseEntity
{
    IReadOnlyList<T> GetAll();
    T? GetById(int id);
    int Add(T entity);
    void Update(T entity);
    void Delete(int id);
}

/// <summary>
/// Çok biçimli (Polymorphic) fiyat ve indirim stratejisi arayüzü (Strategy Pattern).
/// </summary>
public interface IPricingRule
{
    string RuleName { get; }
    void Apply(PricingContext context);
}

/// <summary>
/// Yapay zeka danışman servisi arayüzü (Bulut Gemini API veya Yerel Yedek Asistan).
/// </summary>
public interface IAiAssistantService
{
    string ProviderName { get; }
    bool IsCloudConnected { get; }
    Task<string> AskAsync(string prompt, FleetSnapshot snapshot, CancellationToken cancellationToken = default);
}

public sealed record FleetSnapshot(
    int TotalVehicles,
    int AvailableToday,
    int RentedToday,
    int InMaintenance,
    int ActiveReservations,
    int TotalCustomers,
    int TotalRevenue,
    IReadOnlyList<Category> Categories,
    IReadOnlyList<CarModel> Models,
    IReadOnlyList<Location> Locations,
    IReadOnlyList<Vehicle> MaintenanceVehicles
);
