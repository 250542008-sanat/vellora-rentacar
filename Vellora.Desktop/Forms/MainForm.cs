using System.Drawing;
using System.IO;
using System.Windows.Forms;
using DevExpress.Utils;
using DevExpress.XtraEditors;
using DevExpress.XtraEditors.Controls;
using DevExpress.XtraGrid;
using DevExpress.XtraGrid.Columns;
using DevExpress.XtraGrid.Views.Grid;
using DevExpress.XtraTab;
using Vellora.Core.Abstractions;
using Vellora.Core.Data;
using Vellora.Core.Domain;
using Vellora.Core.Services;
using Vellora.Desktop.Theme;

namespace Vellora.Desktop.Forms;

/// <summary>
/// Vellora Rent A Car ana DevExpress masaüstü otomasyon formu:
/// 1) Gösterge Paneli, 2) Rezervasyon & Kiralama, 3) Filo & Araç CRUD,
/// 4) Sınıf & Model CRUD, 5) Müşteri CRUD, 6) Vella Yapay Zeka Danışmanı.
/// </summary>
public sealed class MainForm : XtraForm
{
    private readonly VelloraDatabase _db;
    private readonly RentalService _service;
    private readonly IAiAssistantService _ai;

    // Bölücüler (ekran açıldıktan sonra tam genişlik oranıyla ayarlanır)
    private SplitContainer _splitDash = null!;
    private SplitContainer _splitRes = null!;
    private SplitContainer _splitVeh = null!;
    private SplitContainer _splitCatMain = null!;
    private SplitContainer _splitMod = null!;
    private SplitContainer _splitCust = null!;
    private SplitContainer _splitAi = null!;

    // Dashboard KPI etiketleri ve tabloları
    private LabelControl _kpiTotal = null!;
    private LabelControl _kpiAvail = null!;
    private LabelControl _kpiRented = null!;
    private LabelControl _kpiMaint = null!;
    private LabelControl _kpiActiveRes = null!;
    private LabelControl _kpiRevenue = null!;
    private GridControl _gridCatSummary = null!;
    private GridView _viewCatSummary = null!;
    private GridControl _gridRecentRes = null!;
    private GridView _viewRecentRes = null!;

    // Rezervasyon sekmesi kontrolleri
    private TextEdit _resName = null!;
    private TextEdit _resPhone = null!;
    private TextEdit _resEmail = null!;
    private LookUpEdit _resLocation = null!;
    private LookUpEdit _resCategory = null!;
    private LookUpEdit _resModel = null!;
    private DateEdit _resPickup = null!;
    private DateEdit _resDropoff = null!;
    private CheckEdit _chkDriver = null!;
    private CheckEdit _chkSeat = null!;
    private CheckEdit _chkFull = null!;
    private CheckEdit _chkDelivery = null!;
    private TextEdit _resAddress = null!;
    private LabelControl _lblAvailInfo = null!;
    private LabelControl _lblQuoteInfo = null!;
    private GridControl _gridReservations = null!;
    private GridView _viewReservations = null!;

    // Araç CRUD sekmesi kontrolleri
    private int? _selectedVehicleId;
    private LookUpEdit _vehModel = null!;
    private LookUpEdit _vehLocation = null!;
    private TextEdit _vehPlate = null!;
    private SpinEdit _vehYear = null!;
    private ComboBoxEdit _vehStatus = null!;
    private GridControl _gridVehicles = null!;
    private GridView _viewVehicles = null!;

    // Sınıf & Model sekmesi kontrolleri
    private GridControl _gridCategories = null!;
    private GridView _viewCategories = null!;
    private SpinEdit _catDailyPrice = null!;
    private int? _selectedModelId;
    private LookUpEdit _modCategory = null!;
    private TextEdit _modName = null!;
    private TextEdit _modColor = null!;
    private TextEdit _modImage = null!;
    private GridControl _gridModels = null!;
    private GridView _viewModels = null!;

    // Müşteri CRUD sekmesi kontrolleri
    private int? _selectedCustomerId;
    private TextEdit _custName = null!;
    private TextEdit _custPhone = null!;
    private TextEdit _custEmail = null!;
    private GridControl _gridCustomers = null!;
    private GridView _viewCustomers = null!;

    // Vella AI ve Canlı Web Mesajları sekmesi kontrolleri
    private MemoEdit _aiHistory = null!;
    private TextEdit _aiPrompt = null!;
    private SimpleButton _btnAskAi = null!;
    private GridControl _gridMessages = null!;
    private GridView _viewMessages = null!;
    private MemoEdit _msgDetailBox = null!;
    private System.Windows.Forms.Timer _liveSyncTimer = null!;
    private string _lastSyncSignature = string.Empty;

    public MainForm(VelloraDatabase db, RentalService service, IAiAssistantService ai, string adminUser)
    {
        _db = db;
        _service = service;
        _ai = ai;

        Text = $"Vellora Rent A Car · Otomasyon Sistemi ({adminUser})";
        Size = new Size(1380, 840);
        MinimumSize = new Size(1120, 700);
        StartPosition = FormStartPosition.CenterScreen;
        Appearance.BackColor = UiFactory.BgDark;
        Appearance.Options.UseBackColor = true;

        var header = BuildHeaderBar(adminUser);
        var tabs = new XtraTabControl { Dock = DockStyle.Fill };

        tabs.TabPages.Add(BuildDashboardTab());
        tabs.TabPages.Add(BuildReservationsTab());
        tabs.TabPages.Add(BuildVehiclesTab());
        tabs.TabPages.Add(BuildCatalogTab());
        tabs.TabPages.Add(BuildCustomersTab());
        tabs.TabPages.Add(BuildAiAssistantTab());

        // Sekme değiştiğinde o sekmedeki SplitContainer genişliğini koru
        tabs.SelectedPageChanged += (_, _) => ApplySplitterWidths();

        Controls.Add(tabs);
        Controls.Add(header);

        _liveSyncTimer = new System.Windows.Forms.Timer { Interval = 2500 };
        _liveSyncTimer.Tick += (_, _) => PollWebDatabaseChanges();

        Load += (_, _) => { RefreshAllData(); _liveSyncTimer.Start(); };
        FormClosed += (_, _) => _liveSyncTimer.Stop();
        Shown += (_, _) => ApplySplitterWidths();
    }

    private void ApplySplitterWidths()
    {
        SafeSplit(_splitDash, 500);
        SafeSplit(_splitRes, 395);
        SafeSplit(_splitVeh, 365);
        SafeSplit(_splitCatMain, 260);
        SafeSplit(_splitMod, 355);
        SafeSplit(_splitCust, 355);
        SafeSplit(_splitAi, 540);
    }

    private static void SafeSplit(SplitContainer? sc, int distance)
    {
        if (sc is null) return;
        int total = sc.Orientation == Orientation.Vertical ? sc.Width : sc.Height;
        if (total > distance + 150) sc.SplitterDistance = distance;
    }

    private static void ConfigureColumns(GridView view, params (string Field, string Caption, int Width)[] cols)
    {
        view.Columns.Clear();
        for (int i = 0; i < cols.Length; i++)
        {
            var c = new GridColumn
            {
                FieldName = cols[i].Field,
                Caption = cols[i].Caption,
                VisibleIndex = i,
                Visible = true,
                Width = cols[i].Width
            };
            view.Columns.Add(c);
        }
    }

    private PanelControl BuildHeaderBar(string adminUser)
    {
        var bar = new PanelControl
        {
            Dock = DockStyle.Top,
            Height = 58,
            BorderStyle = BorderStyles.NoBorder,
            Padding = new Padding(18, 10, 18, 10)
        };
        bar.Appearance.BackColor = UiFactory.CardDark;
        bar.Appearance.Options.UseBackColor = true;

        var lblTitle = new LabelControl
        {
            Text = "VELLORA RENT A CAR  ·  YOLUN TADINI ÇIKARIN",
            Dock = DockStyle.Left,
            AutoSizeMode = LabelAutoSizeMode.Horizontal
        };
        lblTitle.Appearance.ForeColor = UiFactory.AccentTeal;
        lblTitle.Appearance.Font = new Font("Segoe UI", 13f, FontStyle.Bold);
        lblTitle.Appearance.Options.UseForeColor = true;
        lblTitle.Appearance.Options.UseFont = true;

        var rightPanel = new FlowLayoutPanel
        {
            Dock = DockStyle.Right,
            FlowDirection = FlowDirection.RightToLeft,
            WrapContents = false,
            Width = 680
        };

        var btnRefresh = UiFactory.CreateButton("Tüm Verileri Yenile", UiFactory.AccentTeal, 165);
        btnRefresh.Click += (_, _) => RefreshAllData();

        var lblMeta = new LabelControl
        {
            Text = $"AI: {_ai.ProviderName}   |   Yönetici: {adminUser}   |   DB: {Path.GetFileName(_db.DatabasePath)}",
            Padding = new Padding(0, 10, 14, 0)
        };
        lblMeta.Appearance.ForeColor = UiFactory.TextMuted;
        lblMeta.Appearance.Options.UseForeColor = true;

        rightPanel.Controls.Add(btnRefresh);
        rightPanel.Controls.Add(lblMeta);

        bar.Controls.Add(rightPanel);
        bar.Controls.Add(lblTitle);
        return bar;
    }

    /* ==================== 1. GÖSTERGE PANELİ ==================== */
    private XtraTabPage BuildDashboardTab()
    {
        var page = new XtraTabPage { Text = "Gösterge Paneli" };
        var root = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(12),
            ColumnCount = 1,
            RowCount = 2
        };
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 106f));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));

        var kpiGrid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 6, RowCount = 1 };
        for (int i = 0; i < 6; i++) kpiGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 16.66f));

        (var c1, _kpiTotal) = UiFactory.CreateKpiCard("Toplam Filo", "0");
        (var c2, _kpiAvail) = UiFactory.CreateKpiCard("Bugün Müsait", "0");
        (var c3, _kpiRented) = UiFactory.CreateKpiCard("Bugün Kirada", "0");
        (var c4, _kpiMaint) = UiFactory.CreateKpiCard("Bakımda", "0");
        (var c5, _kpiActiveRes) = UiFactory.CreateKpiCard("Aktif Rezervasyon", "0");
        (var c6, _kpiRevenue) = UiFactory.CreateKpiCard("Aktif Ciro", "0 ₺");

        kpiGrid.Controls.Add(c1, 0, 0);
        kpiGrid.Controls.Add(c2, 1, 0);
        kpiGrid.Controls.Add(c3, 2, 0);
        kpiGrid.Controls.Add(c4, 3, 0);
        kpiGrid.Controls.Add(c5, 4, 0);
        kpiGrid.Controls.Add(c6, 5, 0);

        _splitDash = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Vertical, FixedPanel = FixedPanel.Panel1 };
        var grpCat = new GroupControl { Text = "Araç Sınıfı Bazlı Filo ve Ciro Özeti", Dock = DockStyle.Fill };
        (_gridCatSummary, _viewCatSummary) = UiFactory.CreateGrid(showFindPanel: false);
        ConfigureColumns(_viewCatSummary,
            ("CategoryName", "Araç Sınıfı", 150),
            ("DailyPrice", "Günlük (₺)", 95),
            ("ActiveVehicles", "Aktif Araç", 85),
            ("ReservationCount", "Rez. Adet", 85),
            ("Revenue", "Ciro (₺)", 105));
        grpCat.Controls.Add(_gridCatSummary);

        var grpRec = new GroupControl { Text = "Son Rezervasyon Hareketleri", Dock = DockStyle.Fill };
        (_gridRecentRes, _viewRecentRes) = UiFactory.CreateGrid(showFindPanel: false);
        ConfigureColumns(_viewRecentRes,
            ("Code", "Kod", 95),
            ("StatusDisplay", "Durum", 85),
            ("CustomerName", "Müşteri", 130),
            ("Plate", "Plaka", 95),
            ("ModelName", "Model", 145),
            ("PickupDate", "Alış", 90),
            ("Days", "Gün", 55),
            ("Total", "Toplam (₺)", 95));
        grpRec.Controls.Add(_gridRecentRes);

        _splitDash.Panel1.Controls.Add(grpCat);
        _splitDash.Panel2.Controls.Add(grpRec);

        root.Controls.Add(kpiGrid, 0, 0);
        root.Controls.Add(_splitDash, 0, 1);
        page.Controls.Add(root);
        return page;
    }

    /* ==================== 2. REZERVASYON & KİRALAMA ==================== */
    private XtraTabPage BuildReservationsTab()
    {
        var page = new XtraTabPage { Text = "Rezervasyon && Kiralama" };
        _splitRes = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpForm = new GroupControl { Text = "Yeni Kiralama / Rezervasyon Oluştur", Dock = DockStyle.Fill };
        var formStack = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.TopDown,
            WrapContents = false,
            AutoScroll = true,
            Padding = new Padding(10)
        };

        _resName = new TextEdit { Width = 345 };
        _resPhone = new TextEdit { Width = 345 };
        _resPhone.Properties.NullValuePrompt = "05xx xxx xx xx";
        _resEmail = new TextEdit { Width = 345 };

        _resLocation = new LookUpEdit { Width = 345 };
        _resLocation.Properties.DisplayMember = "Name";
        _resLocation.Properties.ValueMember = "Id";
        _resLocation.Properties.NullText = "Teslim şubesi seçin";

        _resCategory = new LookUpEdit { Width = 345 };
        _resCategory.Properties.DisplayMember = "DisplaySummary";
        _resCategory.Properties.ValueMember = "Id";
        _resCategory.Properties.NullText = "Araç sınıfı seçin";

        _resModel = new LookUpEdit { Width = 345 };
        _resModel.Properties.DisplayMember = "DisplaySummary";
        _resModel.Properties.ValueMember = "Id";
        _resModel.Properties.NullText = "Fark etmez (sınıftan herhangi bir model)";

        _resPickup = new DateEdit { Width = 345, DateTime = DateTime.Today.AddDays(1) };
        _resDropoff = new DateEdit { Width = 345, DateTime = DateTime.Today.AddDays(4) };

        _chkDriver = new CheckEdit { Text = "Ek Sürücü (+120 ₺/gün · ilk kiralamada ücretsiz)", Width = 345 };
        _chkSeat = new CheckEdit { Text = "Bebek Koltuğu (+80 ₺/gün)", Width = 345 };
        _chkFull = new CheckEdit { Text = "Tam Kasko (+250 ₺/gün)", Width = 345 };
        _chkDelivery = new CheckEdit { Text = "Adrese Teslimat (+300 ₺ tek sefer)", Width = 345 };
        _resAddress = new TextEdit { Width = 345, Enabled = false };
        _resAddress.Properties.NullValuePrompt = "Açık teslimat adresi";

        _lblAvailInfo = new LabelControl { Text = "Şube, sınıf ve tarih seçerek müsaitliği görüntüleyin.", AutoSizeMode = LabelAutoSizeMode.Vertical, Width = 345 };
        _lblAvailInfo.Appearance.ForeColor = UiFactory.AccentCyan;
        _lblAvailInfo.Appearance.Options.UseForeColor = true;

        _lblQuoteInfo = new LabelControl { Text = "Toplam Tutar: –", AutoSizeMode = LabelAutoSizeMode.Vertical, Width = 345 };
        _lblQuoteInfo.Appearance.ForeColor = UiFactory.AccentTeal;
        _lblQuoteInfo.Appearance.Font = new Font("Segoe UI", 10.5f, FontStyle.Bold);
        _lblQuoteInfo.Appearance.Options.UseForeColor = true;
        _lblQuoteInfo.Appearance.Options.UseFont = true;

        var btnCreateRes = UiFactory.CreateButton("Rezervasyonu Onayla ve Kaydet", UiFactory.AccentTeal, 345);
        btnCreateRes.Click += OnCreateReservationClick;

        _resCategory.EditValueChanged += (_, _) => { BindReservationModelFilter(); UpdateLiveQuoteAndAvailability(); };
        _resLocation.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resModel.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resPickup.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resDropoff.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resPhone.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkDriver.CheckedChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkSeat.CheckedChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkFull.CheckedChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkDelivery.CheckedChanged += (_, _) => { _resAddress.Enabled = _chkDelivery.Checked; UpdateLiveQuoteAndAvailability(); };

        AddField(formStack, "Müşteri Ad Soyad", _resName);
        AddField(formStack, "Cep Telefonu", _resPhone);
        AddField(formStack, "E-posta (isteğe bağlı)", _resEmail);
        AddField(formStack, "Teslim Şubesi", _resLocation);
        AddField(formStack, "Alış Tarihi (saat 10:00)", _resPickup);
        AddField(formStack, "Teslim Tarihi", _resDropoff);
        AddField(formStack, "Araç Sınıfı", _resCategory);
        AddField(formStack, "Tercih Edilen Model (isteğe bağlı)", _resModel);
        formStack.Controls.Add(_chkDriver);
        formStack.Controls.Add(_chkSeat);
        formStack.Controls.Add(_chkFull);
        formStack.Controls.Add(_chkDelivery);
        AddField(formStack, "Teslimat Adresi", _resAddress);
        formStack.Controls.Add(_lblAvailInfo);
        formStack.Controls.Add(_lblQuoteInfo);
        formStack.Controls.Add(btnCreateRes);
        grpForm.Controls.Add(formStack);

        var grpList = new GroupControl { Text = "Kayıtlı Rezervasyonlar (Web + Masaüstü Ortak)", Dock = DockStyle.Fill };
        (_gridReservations, _viewReservations) = UiFactory.CreateGrid();
        ConfigureColumns(_viewReservations,
            ("Code", "Kod", 95),
            ("StatusDisplay", "Durum", 85),
            ("CustomerName", "Müşteri", 130),
            ("CustomerPhone", "Telefon", 105),
            ("Plate", "Plaka", 95),
            ("ModelName", "Model", 145),
            ("LocationName", "Teslim Şubesi", 135),
            ("PickupDate", "Alış", 90),
            ("DropoffDate", "İade", 90),
            ("Days", "Gün", 55),
            ("Total", "Toplam (₺)", 95));

        var actionBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, AutoSize = true, Padding = new Padding(6) };

        var btnCancelRes = UiFactory.CreateButton("Seçili Rezervasyonu İptal Et", UiFactory.DangerRed, 205);
        btnCancelRes.Click += OnCancelReservationClick;

        var btnContract = UiFactory.CreateButton("Sözleşme Özeti Göster", UiFactory.AccentTeal, 180);
        btnContract.Click += OnShowContractSummaryClick;

        var btnPrint = UiFactory.CreateButton("Baskı Önizleme", null, 145);
        btnPrint.Click += (_, _) => _gridReservations.ShowRibbonPrintPreview();

        var btnExport = UiFactory.CreateButton("Excel / PDF Aktar", null, 155);
        btnExport.Click += (_, _) => UiFactory.ExportGridToExcel(_gridReservations, "Vellora_Rezervasyonlar.xlsx");

        actionBar.Controls.AddRange(new Control[] { btnCancelRes, btnContract, btnPrint, btnExport });
        grpList.Controls.Add(_gridReservations);
        grpList.Controls.Add(actionBar);

        _splitRes.Panel1.Controls.Add(grpForm);
        _splitRes.Panel2.Controls.Add(grpList);
        page.Controls.Add(_splitRes);
        return page;
    }

    /* ==================== 3. FİLO & ARAÇ YÖNETİMİ (TAM CRUD) ==================== */
    private XtraTabPage BuildVehiclesTab()
    {
        var page = new XtraTabPage { Text = "Filo && Araçlar (CRUD)" };
        _splitVeh = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpEdit = new GroupControl { Text = "Araç Ekle / Güncelle / Sil", Dock = DockStyle.Fill };
        var stack = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, Padding = new Padding(10) };

        _vehModel = new LookUpEdit { Width = 320 };
        _vehModel.Properties.DisplayMember = "DisplaySummary";
        _vehModel.Properties.ValueMember = "Id";

        _vehLocation = new LookUpEdit { Width = 320 };
        _vehLocation.Properties.DisplayMember = "Name";
        _vehLocation.Properties.ValueMember = "Id";

        _vehPlate = new TextEdit { Width = 320 };
        _vehPlate.Properties.NullValuePrompt = "23 VLR 250";
        _vehYear = new SpinEdit { Width = 320, Value = 2025 };
        _vehYear.Properties.MinValue = 2018;
        _vehYear.Properties.MaxValue = 2027;
        _vehYear.Properties.IsFloatValue = false;

        _vehStatus = new ComboBoxEdit { Width = 320 };
        _vehStatus.Properties.TextEditStyle = TextEditStyles.DisableTextEditor;
        _vehStatus.Properties.Items.AddRange(new[] { "Aktif", "Bakımda" });
        _vehStatus.SelectedIndex = 0;

        var btnAdd = UiFactory.CreateButton("Yeni Araç Ekle", UiFactory.AccentTeal, 320);
        btnAdd.Click += OnVehicleAddClick;

        var btnUpdate = UiFactory.CreateButton("Seçili Aracı Güncelle", null, 320);
        btnUpdate.Click += OnVehicleUpdateClick;

        var btnDelete = UiFactory.CreateButton("Seçili Aracı Sil", UiFactory.DangerRed, 320);
        btnDelete.Click += OnVehicleDeleteClick;

        var btnClear = UiFactory.CreateButton("Formu Temizle", null, 320);
        btnClear.Click += (_, _) => ClearVehicleForm();

        AddField(stack, "Araç Modeli", _vehModel);
        AddField(stack, "Bulunduğu Şube", _vehLocation);
        AddField(stack, "Plaka (23 VLR ...)", _vehPlate);
        AddField(stack, "Model Yılı", _vehYear);
        AddField(stack, "Durum", _vehStatus);
        stack.Controls.AddRange(new Control[] { btnAdd, btnUpdate, btnDelete, btnClear });
        grpEdit.Controls.Add(stack);

        var grpGrid = new GroupControl { Text = "Filo Araç Listesi (Satıra tıklayarak düzenleyebilirsiniz)", Dock = DockStyle.Fill };
        (_gridVehicles, _viewVehicles) = UiFactory.CreateGrid();
        ConfigureColumns(_viewVehicles,
            ("Plate", "Plaka", 105),
            ("CategoryName", "Araç Sınıfı", 135),
            ("ModelName", "Model", 170),
            ("Color", "Renk", 95),
            ("Year", "Yıl", 65),
            ("LocationName", "Bulunduğu Şube", 155),
            ("DailyPrice", "Günlük (₺)", 95),
            ("StatusDisplay", "Durum", 115));

        _viewVehicles.FocusedRowChanged += (_, _) =>
        {
            if (_viewVehicles.GetFocusedRow() is Vehicle v)
            {
                _selectedVehicleId = v.Id;
                _vehModel.EditValue = v.ModelId;
                _vehLocation.EditValue = v.LocationId;
                _vehPlate.Text = v.Plate;
                _vehYear.Value = v.Year;
                _vehStatus.SelectedIndex = v.Status == VehicleStatus.Maintenance ? 1 : 0;
            }
        };

        var vBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, AutoSize = true, Padding = new Padding(6) };
        var btnExportVeh = UiFactory.CreateButton("Filo Listesini Excel / PDF Aktar", null, 240);
        btnExportVeh.Click += (_, _) => UiFactory.ExportGridToExcel(_gridVehicles, "Vellora_Filo.xlsx");
        vBar.Controls.Add(btnExportVeh);

        grpGrid.Controls.Add(_gridVehicles);
        grpGrid.Controls.Add(vBar);

        _splitVeh.Panel1.Controls.Add(grpEdit);
        _splitVeh.Panel2.Controls.Add(grpGrid);
        page.Controls.Add(_splitVeh);
        return page;
    }

    /* ==================== 4. SINIFLAR & MODELLER ==================== */
    private XtraTabPage BuildCatalogTab()
    {
        var page = new XtraTabPage { Text = "Sınıflar && Modeller" };
        _splitCatMain = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Horizontal, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpCat = new GroupControl { Text = "Araç Sınıfları ve Günlük Fiyat Yönetimi", Dock = DockStyle.Fill };
        (_gridCategories, _viewCategories) = UiFactory.CreateGrid(showFindPanel: false);
        ConfigureColumns(_viewCategories,
            ("Name", "Sınıf Adı", 160),
            ("DailyPrice", "Günlük Fiyat (₺)", 110),
            ("Seats", "Koltuk", 70),
            ("Bags", "Bavul", 70),
            ("Transmission", "Vites", 95),
            ("Fuel", "Yakıt", 95),
            ("ActiveFleetCount", "Aktif Filo", 90),
            ("Description", "Açıklama", 320));

        var catBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, AutoSize = true, Padding = new Padding(6) };
        _catDailyPrice = new SpinEdit { Width = 140, Value = 1000 };
        _catDailyPrice.Properties.MinValue = 100;
        _catDailyPrice.Properties.MaxValue = 50000;
        _catDailyPrice.Properties.Increment = 50;
        _catDailyPrice.Properties.IsFloatValue = false;

        _viewCategories.FocusedRowChanged += (_, _) =>
        {
            if (_viewCategories.GetFocusedRow() is Category c) _catDailyPrice.Value = c.DailyPrice;
        };

        var btnSavePrice = UiFactory.CreateButton("Seçili Sınıf Fiyatını Güncelle", UiFactory.AccentTeal, 230);
        btnSavePrice.Click += OnUpdateCategoryPriceClick;
        catBar.Controls.Add(UiFactory.CreateFieldLabel("Yeni Günlük Fiyat (₺):"));
        catBar.Controls.Add(_catDailyPrice);
        catBar.Controls.Add(btnSavePrice);
        grpCat.Controls.Add(_gridCategories);
        grpCat.Controls.Add(catBar);

        var grpMod = new GroupControl { Text = "Araç Modelleri (CRUD)", Dock = DockStyle.Fill };
        _splitMod = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1 };
        var modStack = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, Padding = new Padding(8) };

        _modCategory = new LookUpEdit { Width = 315 };
        _modCategory.Properties.DisplayMember = "Name";
        _modCategory.Properties.ValueMember = "Id";
        _modName = new TextEdit { Width = 315 };
        _modColor = new TextEdit { Width = 315 };
        _modImage = new TextEdit { Width = 315, Text = "images/hero-sedan.png" };

        var btnModAdd = UiFactory.CreateButton("Yeni Model Ekle", UiFactory.AccentTeal, 315);
        btnModAdd.Click += OnModelAddClick;
        var btnModUpd = UiFactory.CreateButton("Seçili Modeli Güncelle", null, 315);
        btnModUpd.Click += OnModelUpdateClick;
        var btnModDel = UiFactory.CreateButton("Seçili Modeli Sil", UiFactory.DangerRed, 315);
        btnModDel.Click += OnModelDeleteClick;

        AddField(modStack, "Araç Sınıfı", _modCategory);
        AddField(modStack, "Model Adı", _modName);
        AddField(modStack, "Renk", _modColor);
        AddField(modStack, "Görsel Yolu", _modImage);
        modStack.Controls.AddRange(new Control[] { btnModAdd, btnModUpd, btnModDel });

        (_gridModels, _viewModels) = UiFactory.CreateGrid();
        ConfigureColumns(_viewModels,
            ("CategoryName", "Araç Sınıfı", 145),
            ("Name", "Model Adı", 190),
            ("Color", "Renk", 110),
            ("DailyPrice", "Günlük (₺)", 100),
            ("ActiveFleetCount", "Aktif Araç", 90),
            ("Image", "Görsel Yolu", 210));

        _viewModels.FocusedRowChanged += (_, _) =>
        {
            if (_viewModels.GetFocusedRow() is CarModel m)
            {
                _selectedModelId = m.Id;
                _modCategory.EditValue = m.CategoryId;
                _modName.Text = m.Name;
                _modColor.Text = m.Color;
                _modImage.Text = m.Image;
            }
        };

        _splitMod.Panel1.Controls.Add(modStack);
        _splitMod.Panel2.Controls.Add(_gridModels);
        grpMod.Controls.Add(_splitMod);

        _splitCatMain.Panel1.Controls.Add(grpCat);
        _splitCatMain.Panel2.Controls.Add(grpMod);
        page.Controls.Add(_splitCatMain);
        return page;
    }

    /* ==================== 5. MÜŞTERİ YÖNETİMİ (TAM CRUD) ==================== */
    private XtraTabPage BuildCustomersTab()
    {
        var page = new XtraTabPage { Text = "Müşteriler (CRUD)" };
        _splitCust = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpForm = new GroupControl { Text = "Müşteri Kartı (Ekle / Güncelle / Sil)", Dock = DockStyle.Fill };
        var stack = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, Padding = new Padding(10) };

        _custName = new TextEdit { Width = 315 };
        _custPhone = new TextEdit { Width = 315 };
        _custEmail = new TextEdit { Width = 315 };

        var btnAdd = UiFactory.CreateButton("Yeni Müşteri Ekle", UiFactory.AccentTeal, 315);
        btnAdd.Click += OnCustomerAddClick;
        var btnUpd = UiFactory.CreateButton("Seçili Müşteriyi Güncelle", null, 315);
        btnUpd.Click += OnCustomerUpdateClick;
        var btnDel = UiFactory.CreateButton("Seçili Müşteriyi Sil", UiFactory.DangerRed, 315);
        btnDel.Click += OnCustomerDeleteClick;

        AddField(stack, "Ad Soyad", _custName);
        AddField(stack, "Cep Telefonu", _custPhone);
        AddField(stack, "E-posta", _custEmail);
        stack.Controls.AddRange(new Control[] { btnAdd, btnUpd, btnDel });
        grpForm.Controls.Add(stack);

        var grpList = new GroupControl { Text = "Kayıtlı Müşteriler ve Harcama Özeti", Dock = DockStyle.Fill };
        (_gridCustomers, _viewCustomers) = UiFactory.CreateGrid();
        ConfigureColumns(_viewCustomers,
            ("FullName", "Ad Soyad", 180),
            ("Phone", "Cep Telefonu", 130),
            ("Email", "E-posta", 180),
            ("TotalBookings", "Toplam Rez.", 95),
            ("ActiveBookings", "Aktif Rez.", 95),
            ("TotalSpent", "Aktif Harcama (₺)", 125),
            ("CreatedAt", "Kayıt Tarihi", 145));

        _viewCustomers.FocusedRowChanged += (_, _) =>
        {
            if (_viewCustomers.GetFocusedRow() is Customer c)
            {
                _selectedCustomerId = c.Id;
                _custName.Text = c.FullName;
                _custPhone.Text = c.Phone;
                _custEmail.Text = c.Email ?? string.Empty;
            }
        };
        grpList.Controls.Add(_gridCustomers);

        _splitCust.Panel1.Controls.Add(grpForm);
        _splitCust.Panel2.Controls.Add(grpList);
        page.Controls.Add(_splitCust);
        return page;
    }

    /* ==================== 6. VELLA YAPAY ZEKA DANIŞMANI & CANLI WEB SOHBETLERİ ==================== */
    private XtraTabPage BuildAiAssistantTab()
    {
        var page = new XtraTabPage { Text = "Vella AI && Web Mesajları" };
        _splitAi = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        // Sol Panel: Yönetici Vella Yapay Zeka Danışmanı
        var grpAdminAi = new GroupControl { Text = "Yönetici Vella Yapay Zeka Danışmanı", Dock = DockStyle.Fill };
        var leftRoot = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(8), ColumnCount = 1, RowCount = 3 };
        leftRoot.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        leftRoot.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));
        leftRoot.RowStyles.Add(new RowStyle(SizeType.Absolute, 48f));

        var chips = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, WrapContents = true };
        foreach (var q in new[]
        {
            "Canlı filo ve ciro analizi yap",
            "Bakımdaki araçlar hangileri?",
            "6 kişiyiz, bütçe 1700 TL araç öner",
            "Aktif kampanya ve indirimler neler?"
        })
        {
            var chip = UiFactory.CreateButton(q, null, 235);
            var captured = q;
            chip.Click += async (_, _) => await AskAiAsync(captured);
            chips.Controls.Add(chip);
        }

        _aiHistory = new MemoEdit { Dock = DockStyle.Fill };
        _aiHistory.Properties.ReadOnly = true;
        _aiHistory.Properties.Appearance.Font = new Font("Segoe UI", 10f);
        _aiHistory.Text = $"[Vella · {_ai.ProviderName}]\r\nMerhaba! Vellora filosunun canlı veritabanı verilerine bağlıyım. Filo doluluğu, bakımdaki araçlar, ciro analizi veya müşteri senaryolarına göre araç önerisi sorabilirsiniz.\r\n";

        var inputRow = new Panel { Dock = DockStyle.Fill, Padding = new Padding(0, 6, 0, 0) };
        _aiPrompt = new TextEdit { Dock = DockStyle.Fill };
        _aiPrompt.Properties.NullValuePrompt = "Yönetici olarak Vella'ya soru sorun...";
        _aiPrompt.KeyDown += async (_, e) =>
        {
            if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; await AskAiAsync(_aiPrompt.Text); }
        };

        _btnAskAi = UiFactory.CreateButton("Vella'ya Sor", UiFactory.AccentTeal, 145);
        _btnAskAi.Dock = DockStyle.Right;
        _btnAskAi.Click += async (_, _) => await AskAiAsync(_aiPrompt.Text);

        inputRow.Controls.Add(_aiPrompt);
        inputRow.Controls.Add(_btnAskAi);

        leftRoot.Controls.Add(chips, 0, 0);
        leftRoot.Controls.Add(_aiHistory, 0, 1);
        leftRoot.Controls.Add(inputRow, 0, 2);
        grpAdminAi.Controls.Add(leftRoot);

        // Sağ Panel: Web Sitesinden Gelen Canlı Vella Sohbetleri & Müşteri Destek Mesajları
        var grpWebFeed = new GroupControl { Text = "Web Vitrini Canlı Vella Soruları && Müşteri Destek Mesajları (Otomatik Senkronize)", Dock = DockStyle.Fill };
        var rightRoot = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(8), ColumnCount = 1, RowCount = 3 };
        rightRoot.RowStyles.Add(new RowStyle(SizeType.Percent, 68f));
        rightRoot.RowStyles.Add(new RowStyle(SizeType.Percent, 32f));
        rightRoot.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        (_gridMessages, _viewMessages) = UiFactory.CreateGrid();
        ConfigureColumns(_viewMessages,
            ("SenderName", "Kaynak / Gönderen", 165),
            ("Phone", "Kanal / Telefon", 115),
            ("MessageText", "Müşteri Sorusu & Vella Yanıtı / Mesaj", 360),
            ("CreatedAt", "Tarih / Saat", 135));

        _msgDetailBox = new MemoEdit { Dock = DockStyle.Fill };
        _msgDetailBox.Properties.ReadOnly = true;
        _msgDetailBox.Properties.Appearance.Font = new Font("Segoe UI", 10f);
        _msgDetailBox.Properties.NullValuePrompt = "Detayını okumak için yukarıdaki tablodan bir Vella sohbeti veya destek mesajı seçin...";

        _viewMessages.FocusedRowChanged += (_, _) =>
        {
            if (_viewMessages.GetFocusedRow() is SupportMessage sm)
            {
                _msgDetailBox.Text = $"[{sm.CreatedAt}]  {sm.SenderName} ({sm.Phone})\r\n────────────────────────────────────────\r\n{sm.MessageText.Replace("  |  ", "\r\n\r\n")}";
            }
        };

        var msgBtns = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, WrapContents = true, Padding = new Padding(0, 6, 0, 0) };
        var btnSyncNow = UiFactory.CreateButton("Şimdi Yenile", UiFactory.AccentTeal, 145);
        btnSyncNow.Click += (_, _) => RefreshMessagesAndStatsOnly();
        var btnDelMsg = UiFactory.CreateButton("Seçili Kaydı Sil", UiFactory.DangerRed, 155);
        btnDelMsg.Click += OnDeleteMessageClick;
        msgBtns.Controls.AddRange(new Control[] { btnSyncNow, btnDelMsg });

        rightRoot.Controls.Add(_gridMessages, 0, 0);
        rightRoot.Controls.Add(_msgDetailBox, 0, 1);
        rightRoot.Controls.Add(msgBtns, 0, 2);
        grpWebFeed.Controls.Add(rightRoot);

        _splitAi.Panel1.Controls.Add(grpAdminAi);
        _splitAi.Panel2.Controls.Add(grpWebFeed);
        page.Controls.Add(_splitAi);
        return page;
    }

    /* ==================== VERİ YÜKLEME VE İŞLEYİCİLER ==================== */
    private static void AddField(FlowLayoutPanel parent, string label, Control editor)
    {
        parent.Controls.Add(UiFactory.CreateFieldLabel(label));
        parent.Controls.Add(editor);
    }

    private void RefreshAllData()
    {
        ExecuteSafely(() =>
        {
            var summary = _service.GetDashboardSummary();
            _kpiTotal.Text = summary.TotalVehicles.ToString();
            _kpiAvail.Text = summary.AvailableToday.ToString();
            _kpiRented.Text = summary.RentedToday.ToString();
            _kpiMaint.Text = summary.InMaintenance.ToString();
            _kpiActiveRes.Text = summary.ActiveReservations.ToString();
            _kpiRevenue.Text = $"{summary.ActiveRevenue:N0} ₺";
            _gridCatSummary.DataSource = summary.CategoryBreakdown;

            var reservations = _service.GetAllReservations();
            _gridRecentRes.DataSource = reservations.Take(12).ToList();
            _gridReservations.DataSource = reservations;

            var locations = _service.Locations.GetAll();
            var categories = _service.Categories.GetAll();
            var models = _service.Models.GetAll();
            var vehicles = _service.Vehicles.GetAll();
            var customers = _service.Customers.GetAll();
            var messages = _service.Messages.GetAll();

            _resLocation.Properties.DataSource = locations;
            _vehLocation.Properties.DataSource = locations;
            _resCategory.Properties.DataSource = categories;
            _modCategory.Properties.DataSource = categories;
            _vehModel.Properties.DataSource = models;

            _gridVehicles.DataSource = vehicles;
            _gridCategories.DataSource = categories;
            _gridModels.DataSource = models;
            _gridCustomers.DataSource = customers;
            _gridMessages.DataSource = messages;
            if (messages.Count > 0 && string.IsNullOrEmpty(_msgDetailBox.Text))
            {
                var sm = messages[0];
                _msgDetailBox.Text = $"[{sm.CreatedAt}]  {sm.SenderName} ({sm.Phone})\r\n────────────────────────────────────────\r\n{sm.MessageText.Replace("  |  ", "\r\n\r\n")}";
            }

            _lastSyncSignature = $"{summary.SupportMessages}:{ (messages.Count > 0 ? messages[0].Id : 0) }:{summary.ActiveReservations}:{summary.CancelledReservations}";

            BindReservationModelFilter();
            UpdateLiveQuoteAndAvailability();
        });
    }

    private void PollWebDatabaseChanges()
    {
        try
        {
            var summary = _service.GetDashboardSummary();
            var messages = _service.Messages.GetAll();
            var sig = $"{summary.SupportMessages}:{ (messages.Count > 0 ? messages[0].Id : 0) }:{summary.ActiveReservations}:{summary.CancelledReservations}";
            if (sig == _lastSyncSignature) return;
            _lastSyncSignature = sig;
            RefreshMessagesAndStatsOnly();
        }
        catch
        {
            // Arka plan yoklamasında geçici kilit olursa sessizce bir sonraki turu bekle
        }
    }

    private void RefreshMessagesAndStatsOnly()
    {
        ExecuteSafely(() =>
        {
            var summary = _service.GetDashboardSummary();
            _kpiTotal.Text = summary.TotalVehicles.ToString();
            _kpiAvail.Text = summary.AvailableToday.ToString();
            _kpiRented.Text = summary.RentedToday.ToString();
            _kpiMaint.Text = summary.InMaintenance.ToString();
            _kpiActiveRes.Text = summary.ActiveReservations.ToString();
            _kpiRevenue.Text = $"{summary.ActiveRevenue:N0} ₺";
            _gridCatSummary.DataSource = summary.CategoryBreakdown;

            var reservations = _service.GetAllReservations();
            _gridRecentRes.DataSource = reservations.Take(12).ToList();
            _gridReservations.DataSource = reservations;
            _gridCustomers.DataSource = _service.Customers.GetAll();

            var messages = _service.Messages.GetAll();
            _gridMessages.DataSource = messages;
            if (messages.Count > 0)
            {
                var sm = messages[0];
                _msgDetailBox.Text = $"[{sm.CreatedAt}]  {sm.SenderName} ({sm.Phone})\r\n────────────────────────────────────────\r\n{sm.MessageText.Replace("  |  ", "\r\n\r\n")}";
            }
            _lastSyncSignature = $"{summary.SupportMessages}:{ (messages.Count > 0 ? messages[0].Id : 0) }:{summary.ActiveReservations}:{summary.CancelledReservations}";
        });
    }

    private void OnDeleteMessageClick(object? sender, EventArgs e)
    {
        if (_viewMessages.GetFocusedRow() is not SupportMessage sm) return;
        ExecuteSafely(() =>
        {
            _service.Messages.Delete(sm.Id);
            _msgDetailBox.Text = string.Empty;
            RefreshMessagesAndStatsOnly();
        });
    }

    private void BindReservationModelFilter()
    {
        if (_resCategory.EditValue is int catId && catId > 0)
        {
            _resModel.Properties.DataSource = _service.Models.GetAll().Where(m => m.CategoryId == catId).ToList();
        }
        else
        {
            _resModel.Properties.DataSource = null;
        }
        _resModel.EditValue = null;
    }

    private List<string> SelectedExtraKeys()
    {
        var keys = new List<string>();
        if (_chkDriver.Checked) keys.Add("driver");
        if (_chkSeat.Checked) keys.Add("seat");
        if (_chkFull.Checked) keys.Add("full");
        if (_chkDelivery.Checked) keys.Add("delivery");
        return keys;
    }

    private void UpdateLiveQuoteAndAvailability()
    {
        if (_resCategory.EditValue is not int catId || catId <= 0)
        {
            _lblQuoteInfo.Text = "Toplam Tutar: –";
            return;
        }

        try
        {
            int? modelId = _resModel.EditValue is int mid && mid > 0 ? mid : null;
            if (_resLocation.EditValue is int locId && locId > 0)
            {
                var avail = _service.GetAvailableVehicles(locId, catId, modelId, _resPickup.DateTime, _resDropoff.DateTime);
                _lblAvailInfo.Text = avail.Count > 0
                    ? $"Seçilen tarihlerde bu şubede {avail.Count} uygun araç müsait (Örn: {avail[0].Plate})."
                    : "Uyarı: Seçilen tarihlerde bu şubede müsait araç kalmadı!";
            }

            var q = _service.CalculateQuote(catId, _resPickup.DateTime, _resDropoff.DateTime, SelectedExtraKeys(), _resPhone.Text);
            var notes = q.Notes.Count > 0 ? "\n" + string.Join(" | ", q.Notes) : string.Empty;
            _lblQuoteInfo.Text = $"{q.Days} Gün · Günlük: {q.DailyTotalWithExtras:N0} ₺ · Toplam: {q.Total:N0} ₺{notes}";
        }
        catch (Exception ex)
        {
            _lblQuoteInfo.Text = ex.Message;
        }
    }

    private void OnCreateReservationClick(object? sender, EventArgs e)
    {
        ExecuteSafely(() =>
        {
            if (_resLocation.EditValue is not int locId) throw new ValidationException("Teslim şubesi seçin.");
            if (_resCategory.EditValue is not int catId) throw new ValidationException("Araç sınıfı seçin.");
            int? modId = _resModel.EditValue is int m && m > 0 ? m : null;

            var created = _service.CreateReservation(new ReservationRequest
            {
                CustomerFullName = _resName.Text,
                CustomerPhone = _resPhone.Text,
                CustomerEmail = _resEmail.Text,
                LocationId = locId,
                CategoryId = catId,
                ModelId = modId,
                PickupDate = _resPickup.DateTime,
                DropoffDate = _resDropoff.DateTime,
                ExtraKeys = SelectedExtraKeys(),
                DeliveryAddress = _resAddress.Text
            });

            RefreshAllData();
            XtraMessageBox.Show(
                $"Rezervasyon başarıyla oluşturuldu!\n\nKod: {created.Code}\nAraç: {created.Plate} · {created.ModelName}\nToplam: {created.Total:N0} ₺",
                "Rezervasyon Onaylandı",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
        });
    }

    private void OnCancelReservationClick(object? sender, EventArgs e)
    {
        if (_viewReservations.GetFocusedRow() is not Reservation res) return;
        if (XtraMessageBox.Show($"{res.Code} kodlu ({res.CustomerName}) rezervasyonu iptal etmek istiyor musunuz?",
                "İptal Onayı", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes)
            return;

        ExecuteSafely(() =>
        {
            _service.CancelReservation(res.Code, adminOverride: true);
            RefreshAllData();
        });
    }

    private void OnShowContractSummaryClick(object? sender, EventArgs e)
    {
        if (_viewReservations.GetFocusedRow() is not Reservation r) return;
        var contract = $"""
            ═══════════════════════════════════════════════
                  VELLORA RENT A CAR · KİRALAMA SÖZLEŞMESİ
            ═══════════════════════════════════════════════
            Rezervasyon Kodu : {r.Code} ({r.StatusDisplay})
            Müşteri          : {r.CustomerName} · {r.CustomerPhone}
            Araç & Plaka     : {r.Plate} · {r.CategoryName} · {r.ModelName} ({r.Color})
            Teslim Şubesi    : {r.LocationName}
            Alış – İade      : {r.PickupDate:dd.MM.yyyy} 10:00  →  {r.DropoffDate:dd.MM.yyyy} ({r.Days} gün)
            Ek Hizmetler     : {(string.IsNullOrEmpty(r.ExtrasSummary) ? "Yok" : r.ExtrasSummary)}
            İndirim Tutarı   : -{r.Discount:N0} ₺
            GENEL TOPLAM     : {r.Total:N0} ₺
            ═══════════════════════════════════════════════
            """;
        XtraMessageBox.Show(contract, $"Sözleşme · {r.Code}", MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private void OnVehicleAddClick(object? sender, EventArgs e)
    {
        ExecuteSafely(() =>
        {
            var v = new Vehicle
            {
                ModelId = _vehModel.EditValue is int m ? m : 0,
                LocationId = _vehLocation.EditValue is int l ? l : 0,
                Plate = _vehPlate.Text,
                Year = (int)_vehYear.Value,
                Status = _vehStatus.SelectedIndex == 1 ? VehicleStatus.Maintenance : VehicleStatus.Active
            };
            _service.Vehicles.Add(v);
            ClearVehicleForm();
            RefreshAllData();
        });
    }

    private void OnVehicleUpdateClick(object? sender, EventArgs e)
    {
        if (_selectedVehicleId is null) return;
        ExecuteSafely(() =>
        {
            var v = new Vehicle
            {
                Id = _selectedVehicleId.Value,
                ModelId = _vehModel.EditValue is int m ? m : 0,
                LocationId = _vehLocation.EditValue is int l ? l : 0,
                Plate = _vehPlate.Text,
                Year = (int)_vehYear.Value,
                Status = _vehStatus.SelectedIndex == 1 ? VehicleStatus.Maintenance : VehicleStatus.Active
            };
            _service.Vehicles.Update(v);
            RefreshAllData();
        });
    }

    private void OnVehicleDeleteClick(object? sender, EventArgs e)
    {
        if (_selectedVehicleId is null) return;
        if (XtraMessageBox.Show("Seçili aracı filodan kalıcı olarak silmek istiyor musunuz?",
                "Silme Onayı", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes)
            return;

        ExecuteSafely(() =>
        {
            _service.Vehicles.Delete(_selectedVehicleId.Value);
            ClearVehicleForm();
            RefreshAllData();
        });
    }

    private void ClearVehicleForm()
    {
        _selectedVehicleId = null;
        _vehPlate.Text = string.Empty;
        _vehYear.Value = 2025;
        _vehStatus.SelectedIndex = 0;
    }

    private void OnUpdateCategoryPriceClick(object? sender, EventArgs e)
    {
        if (_viewCategories.GetFocusedRow() is not Category cat) return;
        ExecuteSafely(() =>
        {
            cat.DailyPrice = (int)_catDailyPrice.Value;
            _service.Categories.Update(cat);
            RefreshAllData();
        });
    }

    private void OnModelAddClick(object? sender, EventArgs e)
    {
        ExecuteSafely(() =>
        {
            _service.Models.Add(new CarModel
            {
                CategoryId = _modCategory.EditValue is int c ? c : 0,
                Name = _modName.Text,
                Color = _modColor.Text,
                Image = _modImage.Text
            });
            RefreshAllData();
        });
    }

    private void OnModelUpdateClick(object? sender, EventArgs e)
    {
        if (_selectedModelId is null) return;
        ExecuteSafely(() =>
        {
            _service.Models.Update(new CarModel
            {
                Id = _selectedModelId.Value,
                CategoryId = _modCategory.EditValue is int c ? c : 0,
                Name = _modName.Text,
                Color = _modColor.Text,
                Image = _modImage.Text
            });
            RefreshAllData();
        });
    }

    private void OnModelDeleteClick(object? sender, EventArgs e)
    {
        if (_selectedModelId is null) return;
        ExecuteSafely(() =>
        {
            _service.Models.Delete(_selectedModelId.Value);
            _selectedModelId = null;
            RefreshAllData();
        });
    }

    private void OnCustomerAddClick(object? sender, EventArgs e)
    {
        ExecuteSafely(() =>
        {
            _service.Customers.Add(new Customer
            {
                FullName = _custName.Text,
                Phone = _custPhone.Text,
                Email = _custEmail.Text
            });
            RefreshAllData();
        });
    }

    private void OnCustomerUpdateClick(object? sender, EventArgs e)
    {
        if (_selectedCustomerId is null) return;
        ExecuteSafely(() =>
        {
            _service.Customers.Update(new Customer
            {
                Id = _selectedCustomerId.Value,
                FullName = _custName.Text,
                Phone = _custPhone.Text,
                Email = _custEmail.Text
            });
            RefreshAllData();
        });
    }

    private void OnCustomerDeleteClick(object? sender, EventArgs e)
    {
        if (_selectedCustomerId is null) return;
        ExecuteSafely(() =>
        {
            _service.Customers.Delete(_selectedCustomerId.Value);
            _selectedCustomerId = null;
            RefreshAllData();
        });
    }

    private async Task AskAiAsync(string prompt)
    {
        var q = (prompt ?? string.Empty).Trim();
        if (q.Length == 0) return;

        _btnAskAi.Enabled = false;
        _aiPrompt.Text = string.Empty;
        _aiHistory.Text += $"\r\n[Siz]: {q}\r\n";

        try
        {
            var snap = _service.BuildFleetSnapshot();
            var reply = await _ai.AskAsync(q, snap);
            _aiHistory.Text += $"[Vella]: {reply}\r\n";
        }
        catch (Exception ex)
        {
            _aiHistory.Text += $"[Hata]: {ex.Message}\r\n";
        }
        finally
        {
            _btnAskAi.Enabled = true;
            _aiHistory.SelectionStart = _aiHistory.Text.Length;
            _aiHistory.ScrollToCaret();
        }
    }

    private static void ExecuteSafely(Action action)
    {
        try
        {
            action();
        }
        catch (VelloraException vex)
        {
            XtraMessageBox.Show(vex.Message, "Doğrulama / İş Kuralı Uyarısı", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        catch (Exception ex)
        {
            XtraMessageBox.Show($"İşlem sırasında beklenmeyen bir hata oluştu:\n{ex.Message}", "Sistem Hatası", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
