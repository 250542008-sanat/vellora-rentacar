using Microsoft.Data.Sqlite;
using Vellora.Core.Abstractions;
using Vellora.Core.Data;
using Vellora.Core.Domain;

namespace Vellora.Core.Repositories;

public sealed class LocationRepository : IRepository<Location>
{
    private readonly VelloraDatabase _db;
    public LocationRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<Location> GetAll()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, name, city FROM locations ORDER BY id;";
        using var r = cmd.ExecuteReader();
        var list = new List<Location>();
        while (r.Read())
            list.Add(new Location { Id = r.GetInt32(0), Name = r.GetString(1), City = r.GetString(2) });
        return list;
    }

    public Location? GetById(int id) => GetAll().FirstOrDefault(x => x.Id == id);

    public int Add(Location entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "INSERT INTO locations (name, city) VALUES ($n, $c); SELECT last_insert_rowid();";
        cmd.Parameters.AddWithValue("$n", entity.Name);
        cmd.Parameters.AddWithValue("$c", entity.City);
        try { return Convert.ToInt32(cmd.ExecuteScalar()); }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu teslim noktası zaten kayıtlı."); }
    }

    public void Update(Location entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE locations SET name = $n, city = $c WHERE id = $id;";
        cmd.Parameters.AddWithValue("$n", entity.Name);
        cmd.Parameters.AddWithValue("$c", entity.City);
        cmd.Parameters.AddWithValue("$id", entity.Id);
        if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Teslim noktası bulunamadı.");
    }

    public void Delete(int id)
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM locations WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Teslim noktası bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu şubeye kayıtlı araçlar bulunduğu için silinemez."); }
    }
}

public sealed class CategoryRepository : IRepository<Category>
{
    private readonly VelloraDatabase _db;
    public CategoryRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<Category> GetAll()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT c.id, c.slug, c.name, c.daily_price, c.seats, c.bags, c.transmission, c.fuel, c.description, c.image,
                   (SELECT COUNT(*) FROM vehicles v JOIN models m ON m.id = v.model_id
                    WHERE m.category_id = c.id AND v.status = 'active') AS fleet
            FROM categories c
            ORDER BY c.daily_price;
            """;
        using var r = cmd.ExecuteReader();
        var list = new List<Category>();
        while (r.Read())
        {
            list.Add(new Category
            {
                Id = r.GetInt32(0),
                Slug = r.GetString(1),
                Name = r.GetString(2),
                DailyPrice = r.GetInt32(3),
                Seats = r.GetInt32(4),
                Bags = r.GetInt32(5),
                Transmission = r.GetString(6),
                Fuel = r.GetString(7),
                Description = r.GetString(8),
                Image = r.GetString(9),
                ActiveFleetCount = r.GetInt32(10)
            });
        }
        return list;
    }

    public Category? GetById(int id) => GetAll().FirstOrDefault(x => x.Id == id);

    public int Add(Category entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO categories (slug, name, daily_price, seats, bags, transmission, fuel, description, image)
            VALUES ($s, $n, $p, $se, $b, $t, $f, $d, $i);
            SELECT last_insert_rowid();
            """;
        cmd.Parameters.AddWithValue("$s", entity.Slug);
        cmd.Parameters.AddWithValue("$n", entity.Name);
        cmd.Parameters.AddWithValue("$p", entity.DailyPrice);
        cmd.Parameters.AddWithValue("$se", entity.Seats);
        cmd.Parameters.AddWithValue("$b", entity.Bags);
        cmd.Parameters.AddWithValue("$t", entity.Transmission);
        cmd.Parameters.AddWithValue("$f", entity.Fuel);
        cmd.Parameters.AddWithValue("$d", entity.Description);
        cmd.Parameters.AddWithValue("$i", entity.Image);
        try { return Convert.ToInt32(cmd.ExecuteScalar()); }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu araç sınıfı zaten mevcut."); }
    }

    public void Update(Category entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            UPDATE categories
            SET name = $n, daily_price = $p, seats = $se, bags = $b, transmission = $t, fuel = $f, description = $d
            WHERE id = $id;
            """;
        cmd.Parameters.AddWithValue("$n", entity.Name);
        cmd.Parameters.AddWithValue("$p", entity.DailyPrice);
        cmd.Parameters.AddWithValue("$se", entity.Seats);
        cmd.Parameters.AddWithValue("$b", entity.Bags);
        cmd.Parameters.AddWithValue("$t", entity.Transmission);
        cmd.Parameters.AddWithValue("$f", entity.Fuel);
        cmd.Parameters.AddWithValue("$d", entity.Description);
        cmd.Parameters.AddWithValue("$id", entity.Id);
        if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Araç sınıfı bulunamadı.");
    }

    public void Delete(int id)
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM categories WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Araç sınıfı bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu sınıfa bağlı modeller bulunduğu için silinemez."); }
    }
}

public sealed class CarModelRepository : IRepository<CarModel>
{
    private readonly VelloraDatabase _db;
    public CarModelRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<CarModel> GetAll()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT m.id, m.category_id, c.name, c.slug, c.daily_price, m.name, m.color, m.image,
                   (SELECT COUNT(*) FROM vehicles v WHERE v.model_id = m.id AND v.status = 'active') AS fleet
            FROM models m
            JOIN categories c ON c.id = m.category_id
            ORDER BY c.daily_price, m.id;
            """;
        using var r = cmd.ExecuteReader();
        var list = new List<CarModel>();
        while (r.Read())
        {
            list.Add(new CarModel
            {
                Id = r.GetInt32(0),
                CategoryId = r.GetInt32(1),
                CategoryName = r.GetString(2),
                CategorySlug = r.GetString(3),
                DailyPrice = r.GetInt32(4),
                Name = r.GetString(5),
                Color = r.GetString(6),
                Image = r.GetString(7),
                ActiveFleetCount = r.GetInt32(8)
            });
        }
        return list;
    }

    public CarModel? GetById(int id) => GetAll().FirstOrDefault(x => x.Id == id);

    public int Add(CarModel entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO models (category_id, name, color, image)
            VALUES ($cid, $n, $co, $i);
            SELECT last_insert_rowid();
            """;
        cmd.Parameters.AddWithValue("$cid", entity.CategoryId);
        cmd.Parameters.AddWithValue("$n", entity.Name);
        cmd.Parameters.AddWithValue("$co", entity.Color);
        cmd.Parameters.AddWithValue("$i", string.IsNullOrWhiteSpace(entity.Image) ? "images/hero-sedan.png" : entity.Image);
        try { return Convert.ToInt32(cmd.ExecuteScalar()); }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu model adı zaten kayıtlı."); }
    }

    public void Update(CarModel entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE models SET category_id = $cid, name = $n, color = $co, image = $i WHERE id = $id;";
        cmd.Parameters.AddWithValue("$cid", entity.CategoryId);
        cmd.Parameters.AddWithValue("$n", entity.Name);
        cmd.Parameters.AddWithValue("$co", entity.Color);
        cmd.Parameters.AddWithValue("$i", entity.Image);
        cmd.Parameters.AddWithValue("$id", entity.Id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Model bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Aynı isimde başka bir model mevcut."); }
    }

    public void Delete(int id)
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM models WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Model bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu modele ait araçlar filoda kayıtlı olduğu için model silinemez."); }
    }
}

public sealed class VehicleRepository : IRepository<Vehicle>
{
    private readonly VelloraDatabase _db;
    public VehicleRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<Vehicle> GetAll()
    {
        var today = DateTime.Today.ToString("yyyy-MM-dd");
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT v.id, v.model_id, m.name, m.color, c.id, c.name, c.daily_price,
                   v.location_id, l.name, v.plate, v.year, v.status,
                   EXISTS (SELECT 1 FROM reservations r
                           WHERE r.vehicle_id = v.id AND r.status = 'active'
                             AND r.pickup_date <= $today AND r.dropoff_date > $today) AS rented_today,
                   m.image
            FROM vehicles v
            JOIN models m ON m.id = v.model_id
            JOIN categories c ON c.id = m.category_id
            JOIN locations l ON l.id = v.location_id
            ORDER BY l.id, c.daily_price, v.id;
            """;
        cmd.Parameters.AddWithValue("$today", today);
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
                Status = r.GetString(11) == "maintenance" ? VehicleStatus.Maintenance : VehicleStatus.Active,
                IsRentedToday = r.GetInt32(12) == 1,
                Image = r.IsDBNull(13) ? "images/hero-sedan.png" : r.GetString(13)
            });
        }
        return list;
    }

    public Vehicle? GetById(int id) => GetAll().FirstOrDefault(x => x.Id == id);

    public int Add(Vehicle entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO vehicles (model_id, location_id, plate, year, status)
            VALUES ($m, $l, $p, $y, $s);
            SELECT last_insert_rowid();
            """;
        cmd.Parameters.AddWithValue("$m", entity.ModelId);
        cmd.Parameters.AddWithValue("$l", entity.LocationId);
        cmd.Parameters.AddWithValue("$p", entity.Plate);
        cmd.Parameters.AddWithValue("$y", entity.Year);
        cmd.Parameters.AddWithValue("$s", entity.Status == VehicleStatus.Maintenance ? "maintenance" : "active");
        try { return Convert.ToInt32(cmd.ExecuteScalar()); }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException($"{entity.Plate} plakası filoda zaten kayıtlı."); }
    }

    public void Update(Vehicle entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();

        if (entity.Status == VehicleStatus.Maintenance)
        {
            using var chk = conn.CreateCommand();
            chk.CommandText = """
                SELECT EXISTS (
                    SELECT 1 FROM reservations
                    WHERE vehicle_id = $id AND status = 'active'
                      AND pickup_date <= $today AND dropoff_date > $today
                );
                """;
            chk.Parameters.AddWithValue("$id", entity.Id);
            chk.Parameters.AddWithValue("$today", DateTime.Today.ToString("yyyy-MM-dd"));
            if (Convert.ToInt32(chk.ExecuteScalar()) == 1)
                throw new ConflictException("Bugün müşteride kirada olan araç bakıma alınamaz.");
        }

        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            UPDATE vehicles
            SET model_id = $m, location_id = $l, plate = $p, year = $y, status = $s
            WHERE id = $id;
            """;
        cmd.Parameters.AddWithValue("$m", entity.ModelId);
        cmd.Parameters.AddWithValue("$l", entity.LocationId);
        cmd.Parameters.AddWithValue("$p", entity.Plate);
        cmd.Parameters.AddWithValue("$y", entity.Year);
        cmd.Parameters.AddWithValue("$s", entity.Status == VehicleStatus.Maintenance ? "maintenance" : "active");
        cmd.Parameters.AddWithValue("$id", entity.Id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Araç bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException($"{entity.Plate} plakası başka bir araçta kayıtlı."); }
    }

    public void Delete(int id)
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM vehicles WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Araç bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu araca ait geçmiş/aktif rezervasyon bulunduğu için silinemez; bunun yerine 'Bakımda' durumuna alabilirsiniz."); }
    }
}

public sealed class CustomerRepository : IRepository<Customer>
{
    private readonly VelloraDatabase _db;
    public CustomerRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<Customer> GetAll()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT c.id, c.full_name, c.phone, c.email, c.created_at,
                   COUNT(r.id) AS total_bookings,
                   SUM(CASE WHEN r.status = 'active' THEN 1 ELSE 0 END) AS active_bookings,
                   COALESCE(SUM(CASE WHEN r.status = 'active' THEN r.total ELSE 0 END), 0) AS total_spent
            FROM customers c
            LEFT JOIN reservations r ON r.customer_id = c.id
            GROUP BY c.id
            ORDER BY c.id DESC;
            """;
        using var r = cmd.ExecuteReader();
        var list = new List<Customer>();
        while (r.Read())
        {
            list.Add(new Customer
            {
                Id = r.GetInt32(0),
                FullName = r.GetString(1),
                Phone = r.GetString(2),
                Email = r.IsDBNull(3) ? null : r.GetString(3),
                CreatedAt = r.GetString(4),
                TotalBookings = r.GetInt32(5),
                ActiveBookings = r.IsDBNull(6) ? 0 : r.GetInt32(6),
                TotalSpent = r.GetInt32(7)
            });
        }
        return list;
    }

    public Customer? GetById(int id) => GetAll().FirstOrDefault(x => x.Id == id);

    public Customer? GetByPhone(string phone)
    {
        var np = Customer.NormalizePhone(phone);
        if (np is null) return null;
        return GetAll().FirstOrDefault(x => x.Phone == np);
    }

    public int Add(Customer entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "INSERT INTO customers (full_name, phone, email) VALUES ($n, $p, $e); SELECT last_insert_rowid();";
        cmd.Parameters.AddWithValue("$n", entity.FullName);
        cmd.Parameters.AddWithValue("$p", entity.Phone);
        cmd.Parameters.AddWithValue("$e", (object?)entity.Email ?? DBNull.Value);
        try { return Convert.ToInt32(cmd.ExecuteScalar()); }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu telefon numarasıyla kayıtlı müşteri zaten mevcut."); }
    }

    public void Update(Customer entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE customers SET full_name = $n, phone = $p, email = $e WHERE id = $id;";
        cmd.Parameters.AddWithValue("$n", entity.FullName);
        cmd.Parameters.AddWithValue("$p", entity.Phone);
        cmd.Parameters.AddWithValue("$e", (object?)entity.Email ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$id", entity.Id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Müşteri bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu telefon numarası başka bir müşteriye ait."); }
    }

    public void Delete(int id)
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM customers WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", id);
        try
        {
            if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Müşteri bulunamadı.");
        }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 19)
        { throw new ConflictException("Bu müşteriye ait rezervasyon kayıtları bulunduğu için silinemez."); }
    }
}

public sealed class ExtraServiceRepository
{
    private readonly VelloraDatabase _db;
    public ExtraServiceRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<ExtraService> GetAll()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, key, name, price, per FROM extras ORDER BY id;";
        using var r = cmd.ExecuteReader();
        var list = new List<ExtraService>();
        while (r.Read())
        {
            list.Add(new ExtraService
            {
                Id = r.GetInt32(0),
                Key = r.GetString(1),
                Name = r.GetString(2),
                Price = r.GetInt32(3),
                ChargeType = r.GetString(4) == "day" ? ExtraChargeType.PerDay : ExtraChargeType.Once
            });
        }
        return list;
    }
}

public sealed class SupportMessageRepository : IRepository<SupportMessage>
{
    private readonly VelloraDatabase _db;
    public SupportMessageRepository(VelloraDatabase db) => _db = db;

    public IReadOnlyList<SupportMessage> GetAll()
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, name, phone, message, created_at FROM messages ORDER BY id DESC;";
        using var r = cmd.ExecuteReader();
        var list = new List<SupportMessage>();
        while (r.Read())
        {
            list.Add(new SupportMessage
            {
                Id = r.GetInt32(0),
                SenderName = r.GetString(1),
                Phone = r.GetString(2),
                MessageText = r.GetString(3),
                CreatedAt = r.GetString(4)
            });
        }
        return list;
    }

    public SupportMessage? GetById(int id) => GetAll().FirstOrDefault(x => x.Id == id);

    public int Add(SupportMessage entity)
    {
        entity.Validate();
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "INSERT INTO messages (name, phone, message) VALUES ($n, $p, $m); SELECT last_insert_rowid();";
        cmd.Parameters.AddWithValue("$n", entity.SenderName.Trim());
        cmd.Parameters.AddWithValue("$p", Customer.NormalizePhone(entity.Phone)!);
        cmd.Parameters.AddWithValue("$m", entity.MessageText.Trim());
        return Convert.ToInt32(cmd.ExecuteScalar());
    }

    public void Update(SupportMessage entity) => throw new NotSupportedException("Destek mesajları düzenlenemez.");

    public void Delete(int id)
    {
        using var conn = _db.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM messages WHERE id = $id;";
        cmd.Parameters.AddWithValue("$id", id);
        if (cmd.ExecuteNonQuery() == 0) throw new NotFoundException("Mesaj bulunamadı.");
    }
}
