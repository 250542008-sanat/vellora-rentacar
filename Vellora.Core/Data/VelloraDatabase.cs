using Microsoft.Data.Sqlite;

namespace Vellora.Core.Data;

/// <summary>
/// SQLite veritabanı bağlantı yöneticisi ve şema/tohum (seed) başlatıcısı.
/// Web platformu (rentacar-site/data/vellora.db) mevcutsa aynı dosyayı paylaşır;
/// bağımsız çalıştırıldığında kendi data/vellora.db dosyasını otomatik oluşturur.
/// </summary>
public sealed class VelloraDatabase
{
    public string DatabasePath { get; }
    public string ConnectionString { get; }

    public VelloraDatabase(string? explicitDbPath = null)
    {
        DatabasePath = ResolveDatabasePath(explicitDbPath);
        var dir = Path.GetDirectoryName(DatabasePath);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

        ConnectionString = new SqliteConnectionStringBuilder
        {
            DataSource = DatabasePath,
            ForeignKeys = true
        }.ToString();

        EnsureSchemaAndSeed();
    }

    public SqliteConnection OpenConnection()
    {
        var conn = new SqliteConnection(ConnectionString);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;";
        cmd.ExecuteNonQuery();
        return conn;
    }

    private static string ResolveDatabasePath(string? explicitPath)
    {
        if (!string.IsNullOrWhiteSpace(explicitPath)) return Path.GetFullPath(explicitPath);

        var envPath = Environment.GetEnvironmentVariable("VELLORA_DB");
        if (!string.IsNullOrWhiteSpace(envPath)) return Path.GetFullPath(envPath);

        // Çalışma dizininden yukarı doğru rentacar-site klasörünü ara (Web + Masaüstü ortak DB)
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (int i = 0; i < 6 && dir is not null; i++, dir = dir.Parent)
        {
            var webDir = Path.Combine(dir.FullName, "rentacar-site");
            if (Directory.Exists(webDir))
            {
                return Path.Combine(webDir, "data", "vellora.db");
            }
        }

        return Path.Combine(AppContext.BaseDirectory, "data", "vellora.db");
    }

    private void EnsureSchemaAndSeed()
    {
        using var conn = OpenConnection();
        using (var schemaCmd = conn.CreateCommand())
        {
            schemaCmd.CommandText = """
                CREATE TABLE IF NOT EXISTS locations (
                  id    INTEGER PRIMARY KEY,
                  name  TEXT NOT NULL UNIQUE,
                  city  TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS categories (
                  id           INTEGER PRIMARY KEY,
                  slug         TEXT NOT NULL UNIQUE,
                  name         TEXT NOT NULL UNIQUE,
                  daily_price  INTEGER NOT NULL CHECK (daily_price > 0),
                  seats        INTEGER NOT NULL,
                  bags         INTEGER NOT NULL,
                  transmission TEXT NOT NULL,
                  fuel         TEXT NOT NULL,
                  description  TEXT NOT NULL,
                  image        TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS models (
                  id           INTEGER PRIMARY KEY,
                  category_id  INTEGER NOT NULL REFERENCES categories(id),
                  name         TEXT NOT NULL UNIQUE,
                  color        TEXT NOT NULL,
                  image        TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS vehicles (
                  id           INTEGER PRIMARY KEY,
                  model_id     INTEGER NOT NULL REFERENCES models(id),
                  location_id  INTEGER NOT NULL REFERENCES locations(id),
                  plate        TEXT NOT NULL UNIQUE,
                  year         INTEGER NOT NULL,
                  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','maintenance','passive'))
                );

                CREATE TABLE IF NOT EXISTS customers (
                  id          INTEGER PRIMARY KEY,
                  full_name   TEXT NOT NULL,
                  phone       TEXT NOT NULL UNIQUE,
                  email       TEXT,
                  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
                );

                CREATE TABLE IF NOT EXISTS extras (
                  id     INTEGER PRIMARY KEY,
                  key    TEXT NOT NULL UNIQUE,
                  name   TEXT NOT NULL,
                  price  INTEGER NOT NULL,
                  per    TEXT NOT NULL CHECK (per IN ('day','once'))
                );

                CREATE TABLE IF NOT EXISTS reservations (
                  id               INTEGER PRIMARY KEY,
                  code             TEXT NOT NULL UNIQUE,
                  customer_id      INTEGER NOT NULL REFERENCES customers(id),
                  customer_name    TEXT,
                  vehicle_id       INTEGER NOT NULL REFERENCES vehicles(id),
                  pickup_date      TEXT NOT NULL,
                  dropoff_date     TEXT NOT NULL,
                  days             INTEGER NOT NULL,
                  daily_rate       INTEGER NOT NULL,
                  extras_total     INTEGER NOT NULL,
                  discount         INTEGER NOT NULL,
                  total            INTEGER NOT NULL,
                  delivery_address TEXT,
                  payment_method   TEXT NOT NULL DEFAULT 'online_card',
                  payment_status   TEXT NOT NULL DEFAULT 'paid',
                  card_last4       TEXT,
                  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','completed')),
                  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
                  cancelled_at     TEXT,
                  CHECK (dropoff_date > pickup_date)
                );

                CREATE TABLE IF NOT EXISTS reservation_extras (
                  reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
                  extra_id       INTEGER NOT NULL REFERENCES extras(id),
                  price          INTEGER NOT NULL,
                  PRIMARY KEY (reservation_id, extra_id)
                );

                CREATE TABLE IF NOT EXISTS messages (
                  id          INTEGER PRIMARY KEY,
                  name        TEXT NOT NULL,
                  phone       TEXT NOT NULL,
                  message     TEXT NOT NULL,
                  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
                );

                CREATE INDEX IF NOT EXISTS idx_res_vehicle ON reservations (vehicle_id, status, pickup_date, dropoff_date);
                CREATE INDEX IF NOT EXISTS idx_res_customer ON reservations (customer_id);
                CREATE INDEX IF NOT EXISTS idx_veh_model ON vehicles (model_id, location_id);
                """;
            schemaCmd.ExecuteNonQuery();
        }

        using var countCmd = conn.CreateCommand();
        countCmd.CommandText = "SELECT COUNT(*) FROM categories;";
        var existing = Convert.ToInt32(countCmd.ExecuteScalar());
        if (existing == 0)
        {
            SeedInitialData(conn);
        }

        EnsureReservationColumns(conn);
        EnsureElazigLocationsAndAccessories(conn);
    }

    private static void EnsureReservationColumns(SqliteConnection conn)
    {
        var cols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using (var infoCmd = conn.CreateCommand())
        {
            infoCmd.CommandText = "PRAGMA table_info('reservations');";
            using var r = infoCmd.ExecuteReader();
            while (r.Read()) cols.Add(r.GetString(1));
        }

        void AddCol(string name, string ddl)
        {
            if (cols.Contains(name)) return;
            using var alter = conn.CreateCommand();
            alter.CommandText = $"ALTER TABLE reservations ADD COLUMN {ddl};";
            alter.ExecuteNonQuery();
        }

        AddCol("customer_name", "customer_name TEXT");
        AddCol("payment_method", "payment_method TEXT NOT NULL DEFAULT 'online_card'");
        AddCol("payment_status", "payment_status TEXT NOT NULL DEFAULT 'paid'");
        AddCol("card_last4", "card_last4 TEXT");

        using var backfill = conn.CreateCommand();
        backfill.CommandText = """
            UPDATE reservations
            SET customer_name = (SELECT full_name FROM customers WHERE customers.id = reservations.customer_id)
            WHERE customer_name IS NULL OR TRIM(customer_name) = '';
            """;
        backfill.ExecuteNonQuery();

        // Eski veritabanlarında status CHECK kısıtı yalnızca ('active','cancelled') içeriyorsa 'completed' desteği için şemayı güncelle
        using var schemaCheck = conn.CreateCommand();
        schemaCheck.CommandText = "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'reservations';";
        var tableSql = schemaCheck.ExecuteScalar() as string ?? string.Empty;
        if (!tableSql.Contains("'completed'", StringComparison.OrdinalIgnoreCase))
        {
            using (var fkOff = conn.CreateCommand())
            {
                fkOff.CommandText = "PRAGMA foreign_keys = OFF;";
                fkOff.ExecuteNonQuery();
            }

            try
            {
                using var tx = conn.BeginTransaction();
                using (var rebuild = conn.CreateCommand())
                {
                    rebuild.Transaction = tx;
                    rebuild.CommandText = """
                        CREATE TABLE reservations_new (
                          id               INTEGER PRIMARY KEY,
                          code             TEXT NOT NULL UNIQUE,
                          customer_id      INTEGER NOT NULL REFERENCES customers(id),
                          customer_name    TEXT,
                          vehicle_id       INTEGER NOT NULL REFERENCES vehicles(id),
                          pickup_date      TEXT NOT NULL,
                          dropoff_date     TEXT NOT NULL,
                          days             INTEGER NOT NULL,
                          daily_rate       INTEGER NOT NULL,
                          extras_total     INTEGER NOT NULL,
                          discount         INTEGER NOT NULL,
                          total            INTEGER NOT NULL,
                          delivery_address TEXT,
                          payment_method   TEXT NOT NULL DEFAULT 'online_card',
                          payment_status   TEXT NOT NULL DEFAULT 'paid',
                          card_last4       TEXT,
                          status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','completed')),
                          created_at       TEXT NOT NULL DEFAULT (datetime('now')),
                          cancelled_at     TEXT,
                          CHECK (dropoff_date > pickup_date)
                        );
                        INSERT INTO reservations_new (id, code, customer_id, customer_name, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, payment_method, payment_status, card_last4, status, created_at, cancelled_at)
                        SELECT id, code, customer_id, customer_name, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, payment_method, payment_status, card_last4, status, created_at, cancelled_at FROM reservations;
                        DROP TABLE reservations;
                        ALTER TABLE reservations_new RENAME TO reservations;
                        CREATE INDEX IF NOT EXISTS idx_res_vehicle ON reservations (vehicle_id, status, pickup_date, dropoff_date);
                        CREATE INDEX IF NOT EXISTS idx_res_customer ON reservations (customer_id);
                        """;
                    rebuild.ExecuteNonQuery();
                }
                tx.Commit();
            }
            finally
            {
                using var fkOn = conn.CreateCommand();
                fkOn.CommandText = "PRAGMA foreign_keys = ON;";
                fkOn.ExecuteNonQuery();
            }
        }
    }

    private static void EnsureElazigLocationsAndAccessories(SqliteConnection conn)
    {
        var extraItems = new (string Key, string Name, int Price, string Per)[]
        {
            ("bike", "Arka bagaj bisiklet taşıyıcı", 180, "day"),
            ("roofbox", "Tavan port bagaj (420 Lt)", 220, "day"),
            ("ski", "Kayak taşıyıcı & kar zinciri", 190, "day"),
            ("wifi", "Araç içi 5G Wi-Fi & şarj kiti", 95, "day"),
            ("pet", "Evcil hayvan koltuk koruma kiti", 110, "once"),
            ("cooler", "12V araç içi mini soğutucu dolap", 85, "day"),
            ("hgs", "Hızlı geçiş HGS & otoyol paketi", 140, "once")
        };

        var elazigLocations = new (string Name, string City)[]
        {
            ("Elazığ Havalimanı", "Elazığ"),
            ("Elazığ Terminal", "Elazığ"),
            ("Elazığ Fırat Üniversitesi", "Elazığ")
        };

        using var tx = conn.BeginTransaction();
        foreach (var ex in extraItems)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "INSERT OR IGNORE INTO extras (key, name, price, per) VALUES ($k, $n, $p, $pe);";
            cmd.Parameters.AddWithValue("$k", ex.Key);
            cmd.Parameters.AddWithValue("$n", ex.Name);
            cmd.Parameters.AddWithValue("$p", ex.Price);
            cmd.Parameters.AddWithValue("$pe", ex.Per);
            cmd.ExecuteNonQuery();
        }

        foreach (var loc in elazigLocations)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "INSERT OR IGNORE INTO locations (name, city) VALUES ($n, $c);";
            cmd.Parameters.AddWithValue("$n", loc.Name);
            cmd.Parameters.AddWithValue("$c", loc.City);
            cmd.ExecuteNonQuery();
        }

        var modelIds = new List<int>();
        using (var mCmd = conn.CreateCommand())
        {
            mCmd.Transaction = tx;
            mCmd.CommandText = "SELECT id FROM models ORDER BY id;";
            using var r = mCmd.ExecuteReader();
            while (r.Read()) modelIds.Add(r.GetInt32(0));
        }

        int maxPlateNum = 300;
        using (var pCmd = conn.CreateCommand())
        {
            pCmd.Transaction = tx;
            pCmd.CommandText = "SELECT plate FROM vehicles;";
            using var r = pCmd.ExecuteReader();
            while (r.Read())
            {
                var s = r.GetString(0);
                var parts = s.Split(' ');
                if (parts.Length > 0 && int.TryParse(parts[^1], out var num) && num > maxPlateNum)
                    maxPlateNum = num;
            }
        }

        foreach (var loc in elazigLocations)
        {
            int locId;
            using (var lCmd = conn.CreateCommand())
            {
                lCmd.Transaction = tx;
                lCmd.CommandText = "SELECT id FROM locations WHERE name = $n;";
                lCmd.Parameters.AddWithValue("$n", loc.Name);
                locId = Convert.ToInt32(lCmd.ExecuteScalar());
            }

            int vCount;
            using (var cCmd = conn.CreateCommand())
            {
                cCmd.Transaction = tx;
                cCmd.CommandText = "SELECT COUNT(*) FROM vehicles WHERE location_id = $lid;";
                cCmd.Parameters.AddWithValue("$lid", locId);
                vCount = Convert.ToInt32(cCmd.ExecuteScalar());
            }

            if (vCount == 0)
            {
                foreach (var mid in modelIds)
                {
                    maxPlateNum++;
                    using var vCmd = conn.CreateCommand();
                    vCmd.Transaction = tx;
                    vCmd.CommandText = "INSERT OR IGNORE INTO vehicles (model_id, location_id, plate, year, status) VALUES ($m, $l, $p, $y, 'active');";
                    vCmd.Parameters.AddWithValue("$m", mid);
                    vCmd.Parameters.AddWithValue("$l", locId);
                    vCmd.Parameters.AddWithValue("$p", $"23 VLR {maxPlateNum}");
                    vCmd.Parameters.AddWithValue("$y", 2024 + (maxPlateNum % 2));
                    vCmd.ExecuteNonQuery();
                }
            }
        }

        tx.Commit();
    }

    private static void SeedInitialData(SqliteConnection conn)
    {
        var locations = new (string Name, string City)[]
        {
            ("İstanbul Havalimanı", "İstanbul"),
            ("Sabiha Gökçen Havalimanı", "İstanbul"),
            ("Ankara Esenboğa", "Ankara"),
            ("İzmir Adnan Menderes", "İzmir"),
            ("Antalya Havalimanı", "Antalya"),
            ("Bodrum Milas", "Muğla")
        };

        var categories = new (string Slug, string Name, int Price, int Seats, int Bags, string Trans, string Fuel, string Desc, (string Model, string Color, string Img)[] Models)[]
        {
            ("ekonomik", "Ekonomik Hatchback", 650, 5, 2, "Manuel", "Benzin",
                "Şehir içi için akıllı seçim. Düşük yakıt tüketimi, kolay park ve uygun fiyat.",
                new[] { ("Honda Civic 1.5 Hatchback", "Beyaz", "images/economy.png"), ("Renault Clio 1.0 TCe", "Mavi", "images/models/hatch-blue.png") }),
            ("hibrit", "Hibrit Konfor", 900, 5, 3, "Otomatik", "Hibrit",
                "Benzinli motor ve elektrik desteğiyle düşük tüketim, sessiz şehir sürüşü.",
                new[] { ("Toyota Corolla Hybrid", "Gümüş", "images/models/hybrid-sedan.png"), ("Toyota C-HR Hybrid", "Turuncu", "images/models/hybrid-crossover.png") }),
            ("sedan", "Prestige Sedan", 1100, 5, 3, "Otomatik", "Dizel",
                "İş seyahatleri ve uzun yollar için konforlu, sessiz ve geniş iç hacimli sedan.",
                new[] { ("Mercedes-Benz S 400d", "Zümrüt Siyah", "images/hero-sedan.png"), ("Volkswagen Passat 1.6 TDI", "Beyaz", "images/models/sedan-silver.png"), ("Škoda Superb 2.0 TDI", "Kahve", "images/models/sedan-green.png") }),
            ("suv", "Premium SUV", 1450, 5, 4, "Otomatik", "Dizel",
                "Aile ve tatil için geniş bagaj, yüksek sürüş konumu ve her yola uygun yapı.",
                new[] { ("Range Rover Velar D200", "Antrasit Gri", "images/suv.png"), ("Volvo XC60 D4", "Bronz", "images/models/suv-white.png") }),
            ("minivan", "Aile & Minivan", 1600, 8, 5, "Otomatik", "Dizel",
                "8 kişiye kadar yolcu ve geniş bagaj. Kalabalık aileler ve grup transferleri için ideal.",
                new[] { ("Mercedes-Benz V-Serisi 250d", "Siyah", "images/models/minivan-grey.png"), ("Volkswagen Multivan 2.0 TDI", "Beyaz", "images/models/minivan-white.png") }),
            ("elektrikli", "Elektrikli GT", 1750, 5, 3, "Otomatik", "Elektrik",
                "Sıfır emisyon, sessiz sürüş ve hızlı şarj desteği ile geleceğin yolculuğu.",
                new[] { ("Audi e-tron GT", "Gümüş", "images/electric.png"), ("Togg T10X V2", "Oltu Siyahı", "images/models/electric-suv.png") }),
            ("luks", "Lüks Cabrio", 3200, 2, 1, "Otomatik", "Benzin",
                "Özel günler ve unutulmaz yolculuklar için üstü açılabilir lüks coupe.",
                new[] { ("Aston Martin DBS Volante", "Kırmızı", "images/luxury.png"), ("BMW Z4 sDrive30i", "Gri", "images/models/convertible-silver.png") })
        };

        var extras = new (string Key, string Name, int Price, string Per)[]
        {
            ("driver", "Ek sürücü", 120, "day"),
            ("seat", "Bebek koltuğu", 80, "day"),
            ("full", "Tam kasko", 250, "day"),
            ("delivery", "Adrese teslimat", 300, "once")
        };

        using var tx = conn.BeginTransaction();
        foreach (var loc in locations)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "INSERT INTO locations (name, city) VALUES ($n, $c);";
            cmd.Parameters.AddWithValue("$n", loc.Name);
            cmd.Parameters.AddWithValue("$c", loc.City);
            cmd.ExecuteNonQuery();
        }

        var modelRows = new List<(int ModelId, string Slug)>();
        foreach (var c in categories)
        {
            int catId;
            using (var cmd = conn.CreateCommand())
            {
                cmd.Transaction = tx;
                cmd.CommandText = """
                    INSERT INTO categories (slug, name, daily_price, seats, bags, transmission, fuel, description, image)
                    VALUES ($s, $n, $p, $se, $b, $t, $f, $d, $i);
                    SELECT last_insert_rowid();
                    """;
                cmd.Parameters.AddWithValue("$s", c.Slug);
                cmd.Parameters.AddWithValue("$n", c.Name);
                cmd.Parameters.AddWithValue("$p", c.Price);
                cmd.Parameters.AddWithValue("$se", c.Seats);
                cmd.Parameters.AddWithValue("$b", c.Bags);
                cmd.Parameters.AddWithValue("$t", c.Trans);
                cmd.Parameters.AddWithValue("$f", c.Fuel);
                cmd.Parameters.AddWithValue("$d", c.Desc);
                cmd.Parameters.AddWithValue("$i", c.Models[0].Img);
                catId = Convert.ToInt32(cmd.ExecuteScalar());
            }

            foreach (var m in c.Models)
            {
                using var mCmd = conn.CreateCommand();
                mCmd.Transaction = tx;
                mCmd.CommandText = """
                    INSERT INTO models (category_id, name, color, image)
                    VALUES ($cid, $n, $co, $i);
                    SELECT last_insert_rowid();
                    """;
                mCmd.Parameters.AddWithValue("$cid", catId);
                mCmd.Parameters.AddWithValue("$n", m.Model);
                mCmd.Parameters.AddWithValue("$co", m.Color);
                mCmd.Parameters.AddWithValue("$i", m.Img);
                modelRows.Add((Convert.ToInt32(mCmd.ExecuteScalar()), c.Slug));
            }
        }

        foreach (var ex in extras)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "INSERT INTO extras (key, name, price, per) VALUES ($k, $n, $p, $pe);";
            cmd.Parameters.AddWithValue("$k", ex.Key);
            cmd.Parameters.AddWithValue("$n", ex.Name);
            cmd.Parameters.AddWithValue("$p", ex.Price);
            cmd.Parameters.AddWithValue("$pe", ex.Per);
            cmd.ExecuteNonQuery();
        }

        int seq = 0;
        void AddVeh(int modelId, int locIdx, string status)
        {
            seq++;
            using var vCmd = conn.CreateCommand();
            vCmd.Transaction = tx;
            vCmd.CommandText = "INSERT INTO vehicles (model_id, location_id, plate, year, status) VALUES ($m, $l, $p, $y, $s);";
            vCmd.Parameters.AddWithValue("$m", modelId);
            vCmd.Parameters.AddWithValue("$l", locIdx + 1);
            vCmd.Parameters.AddWithValue("$p", $"23 VLR {100 + seq}");
            vCmd.Parameters.AddWithValue("$y", 2023 + (seq % 3));
            vCmd.Parameters.AddWithValue("$s", status);
            vCmd.ExecuteNonQuery();
        }

        for (int li = 0; li < locations.Length; li++)
        {
            foreach (var m in modelRows)
            {
                AddVeh(m.ModelId, li, li == 4 && m.Slug == "elektrikli" ? "maintenance" : "active");
            }
        }

        foreach (var li in new[] { 0, 1 })
        {
            foreach (var m in modelRows.Where(x => x.Slug is "ekonomik" or "hibrit" or "sedan"))
            {
                AddVeh(m.ModelId, li, "active");
            }
        }

        tx.Commit();
    }
}
