using System.Drawing;
using System.IO;
using System.Windows.Forms;
using DevExpress.Utils;
using DevExpress.XtraCharts;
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
    private readonly string _adminUser;

    // Çoklu dil ve tema kayıt listeleri
    private readonly List<(Control Ctrl, string Key)> _localizedTexts = new();
    private readonly List<GridView> _localizedViews = new();
    private IReadOnlyList<Category> _cachedCategories = Array.Empty<Category>();
    private IReadOnlyList<CarModel> _cachedModels = Array.Empty<CarModel>();
    private bool _aiHasUserMessages;

    // Üst başlık kontrolleri
    private LabelControl _lblHeaderMeta = null!;
    private SimpleButton _btnThemeToggle = null!;
    private ComboBoxEdit _cmbLang = null!;
    private bool _syncingLang;

    // Bölücüler (ekran açıldıktan sonra tam genişlik oranıyla ayarlanır)
    private SplitContainer _splitDash = null!;
    private SplitContainer _splitDashLeft = null!;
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
    private ChartControl _chartFleet = null!;
    private SimpleButton _btnChartMode = null!;
    private bool _chartShowRevenue;
    private IReadOnlyList<CategoryRevenueRow> _lastBreakdown = Array.Empty<CategoryRevenueRow>();

    // Rezervasyon sekmesi kontrolleri
    private TextEdit _resName = null!;
    private TextEdit _resPhone = null!;
    private TextEdit _resEmail = null!;
    private LookUpEdit _resLocation = null!;
    private LookUpEdit _resCategory = null!;
    private LookUpEdit _resModel = null!;
    private PictureEdit _picResPreview = null!;
    private LabelControl _lblResPhotoCaption = null!;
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
    private bool _syncingVehicleSelection;
    private PictureEdit _picVehicle = null!;
    private LabelControl _lblVehPhotoCaption = null!;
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
    private PictureEdit _picModel = null!;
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
        _adminUser = adminUser;

        Tag = "surface:bg";
        Size = new Size(1380, 840);
        MinimumSize = new Size(1120, 700);
        StartPosition = FormStartPosition.CenterScreen;
        Appearance.BackColor = UiFactory.BgDark;
        Appearance.Options.UseBackColor = true;

        var header = BuildHeaderBar();
        var tabs = new XtraTabControl { Dock = DockStyle.Fill };

        tabs.TabPages.Add(BuildDashboardTab());
        tabs.TabPages.Add(BuildReservationsTab());
        tabs.TabPages.Add(BuildVehiclesTab());
        tabs.TabPages.Add(BuildCatalogTab());
        tabs.TabPages.Add(BuildCustomersTab());
        tabs.TabPages.Add(BuildAiAssistantTab());

        tabs.SelectedPageChanged += (_, _) => ApplySplitterWidths();

        Controls.Add(tabs);
        Controls.Add(header);

        ThemeManager.ThemeChanged += OnThemeChanged;
        LocalizationManager.LanguageChanged += OnLanguageChanged;

        _liveSyncTimer = new System.Windows.Forms.Timer { Interval = 2500 };
        _liveSyncTimer.Tick += (_, _) => PollWebDatabaseChanges();

        Load += (_, _) =>
        {
            ApplyLanguage();
            ApplyTheme();
            RefreshAllData();
            _liveSyncTimer.Start();
        };
        FormClosed += (_, _) =>
        {
            _liveSyncTimer.Stop();
            ThemeManager.ThemeChanged -= OnThemeChanged;
            LocalizationManager.LanguageChanged -= OnLanguageChanged;
        };
        Shown += (_, _) => ApplySplitterWidths();
    }

    private T Reg<T>(T control, string key) where T : Control
    {
        control.Text = LocalizationManager.T(key);
        _localizedTexts.Add((control, key));
        return control;
    }

    private void OnThemeChanged(AppThemeMode _) => ApplyTheme();
    private void OnLanguageChanged(AppLanguage _) => ApplyLanguage();

    private void ApplyTheme()
    {
        _btnThemeToggle.Text = ThemeManager.CurrentMode == AppThemeMode.Dark
            ? LocalizationManager.T("theme.to_light")
            : LocalizationManager.T("theme.to_dark");
        ThemeManager.ApplyToControlTree(this);
        RefreshDashboardChart();
    }

    private void ApplyLanguage()
    {
        _syncingLang = true;
        _cmbLang.SelectedIndex = LocalizationManager.Current switch
        {
            AppLanguage.En => 1,
            AppLanguage.De => 2,
            _ => 0
        };
        _syncingLang = false;

        Text = $"{LocalizationManager.T("app.title")} ({_adminUser})";

        foreach (var (ctrl, key) in _localizedTexts)
            ctrl.Text = LocalizationManager.T(key);

        foreach (var view in _localizedViews)
        {
            view.OptionsFind.FindNullPrompt = LocalizationManager.T("grid.search_prompt");
            foreach (GridColumn col in view.Columns)
            {
                if (col.Tag is string colKey)
                    col.Caption = LocalizationManager.T(colKey);
            }
        }

        _btnThemeToggle.Text = ThemeManager.CurrentMode == AppThemeMode.Dark
            ? LocalizationManager.T("theme.to_light")
            : LocalizationManager.T("theme.to_dark");

        UpdateHeaderMeta();

        _resLocation.Properties.NullText = LocalizationManager.T("res.location_null");
        _resCategory.Properties.NullText = LocalizationManager.T("res.category_null");
        _resModel.Properties.NullText = LocalizationManager.T("res.model_null");
        _resAddress.Properties.NullValuePrompt = LocalizationManager.T("res.address_null");
        _picResPreview.Properties.NullText = LocalizationManager.T("veh.photo_empty");
        _picVehicle.Properties.NullText = LocalizationManager.T("veh.photo_empty");
        _picModel.Properties.NullText = LocalizationManager.T("veh.photo_empty");
        _aiPrompt.Properties.NullValuePrompt = LocalizationManager.T("ai.prompt_null");
        _msgDetailBox.Properties.NullValuePrompt = LocalizationManager.T("ai.msg_null");

        if (!_aiHasUserMessages)
            _aiHistory.Text = $"[Vella · {_ai.ProviderName}]\r\n{LocalizationManager.T("ai.welcome")}\r\n";

        int statusIdx = _vehStatus.SelectedIndex;
        _vehStatus.Properties.Items.Clear();
        _vehStatus.Properties.Items.AddRange(new[]
        {
            LocalizationManager.T("veh.status_active"),
            LocalizationManager.T("veh.status_maint")
        });
        _vehStatus.SelectedIndex = statusIdx >= 0 && statusIdx < 2 ? statusIdx : 0;

        UpdateLiveQuoteAndAvailability();
        UpdateReservationPhotoPreview();
        if (_selectedVehicleId is null && _vehModel.EditValue is null)
            _lblVehPhotoCaption.Text = LocalizationManager.T("veh.photo_empty");
        RefreshDashboardChart();
    }

    private void UpdateHeaderMeta()
    {
        _lblHeaderMeta.Text = $"AI: {_ai.ProviderName}   |   {LocalizationManager.T("header.admin")}: {_adminUser}   |   DB: {Path.GetFileName(_db.DatabasePath)}";
    }

    private void ApplySplitterWidths()
    {
        SafeSplit(_splitDash, 500);
        SafeSplit(_splitDashLeft, 245);
        SafeSplit(_splitRes, 395);
        SafeSplit(_splitVeh, 365);
        SafeSplit(_splitCatMain, 215);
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

    private void ConfigureColumns(GridView view, params (string Field, string CaptionKey, int Width)[] cols)
    {
        if (!_localizedViews.Contains(view))
            _localizedViews.Add(view);

        view.Columns.Clear();
        for (int i = 0; i < cols.Length; i++)
        {
            var c = new GridColumn
            {
                FieldName = cols[i].Field,
                Caption = LocalizationManager.T(cols[i].CaptionKey),
                Tag = cols[i].CaptionKey,
                VisibleIndex = i,
                Visible = true,
                Width = cols[i].Width
            };
            view.Columns.Add(c);
        }
    }

    private static void ConfigureLookUp(LookUpEdit edit, string displayMember, string valueMember)
    {
        edit.Properties.DisplayMember = displayMember;
        edit.Properties.ValueMember = valueMember;
        edit.Properties.ShowHeader = false;
        edit.Properties.ShowFooter = false;
        edit.Properties.Columns.Clear();
        edit.Properties.Columns.Add(new LookUpColumnInfo(displayMember));
    }

    private PanelControl BuildHeaderBar()
    {
        var bar = new PanelControl
        {
            Dock = DockStyle.Top,
            Height = 58,
            BorderStyle = BorderStyles.NoBorder,
            Padding = new Padding(18, 10, 18, 10),
            Tag = "surface:card"
        };
        bar.Appearance.BackColor = UiFactory.CardDark;
        bar.Appearance.Options.UseBackColor = true;

        var lblTitle = Reg(new LabelControl
        {
            Dock = DockStyle.Left,
            AutoSizeMode = LabelAutoSizeMode.Horizontal,
            Tag = "text:accent"
        }, "header.brand");
        lblTitle.Appearance.ForeColor = UiFactory.AccentTeal;
        lblTitle.Appearance.Font = new Font("Segoe UI", 12f, FontStyle.Bold);
        lblTitle.Appearance.Options.UseForeColor = true;
        lblTitle.Appearance.Options.UseFont = true;

        var rightPanel = new FlowLayoutPanel
        {
            Dock = DockStyle.Right,
            FlowDirection = FlowDirection.RightToLeft,
            WrapContents = false,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink
        };

        var btnRefresh = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 165), "header.refresh");
        btnRefresh.Click += (_, _) => RefreshAllData();

        _btnThemeToggle = UiFactory.CreateButton(string.Empty, null, 112);
        _btnThemeToggle.Margin = new Padding(8, 0, 8, 0);
        _btnThemeToggle.Click += (_, _) => ThemeManager.Toggle();

        _cmbLang = new ComboBoxEdit
        {
            Width = 62,
            Height = 30,
            Margin = new Padding(0, 4, 8, 0)
        };
        _cmbLang.Properties.TextEditStyle = TextEditStyles.DisableTextEditor;
        _cmbLang.Properties.Items.AddRange(new[] { "TR", "EN", "DE" });
        _cmbLang.SelectedIndexChanged += (_, _) =>
        {
            if (_syncingLang) return;
            var code = _cmbLang.SelectedItem?.ToString();
            LocalizationManager.SetLanguage(LocalizationManager.FromCode(code));
        };

        _lblHeaderMeta = new LabelControl
        {
            Padding = new Padding(0, 10, 12, 0),
            Tag = "text:muted"
        };
        _lblHeaderMeta.Appearance.ForeColor = UiFactory.TextMuted;
        _lblHeaderMeta.Appearance.Options.UseForeColor = true;

        rightPanel.Controls.Add(btnRefresh);
        rightPanel.Controls.Add(_btnThemeToggle);
        rightPanel.Controls.Add(_cmbLang);
        rightPanel.Controls.Add(_lblHeaderMeta);

        bar.Controls.Add(rightPanel);
        bar.Controls.Add(lblTitle);
        return bar;
    }

    /* ==================== 1. GÖSTERGE PANELİ ==================== */
    private XtraTabPage BuildDashboardTab()
    {
        var page = Reg(new XtraTabPage(), "tab.dashboard");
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

        (var c1, var t1, _kpiTotal) = UiFactory.CreateKpiCard(string.Empty, "0");
        (var c2, var t2, _kpiAvail) = UiFactory.CreateKpiCard(string.Empty, "0");
        (var c3, var t3, _kpiRented) = UiFactory.CreateKpiCard(string.Empty, "0");
        (var c4, var t4, _kpiMaint) = UiFactory.CreateKpiCard(string.Empty, "0");
        (var c5, var t5, _kpiActiveRes) = UiFactory.CreateKpiCard(string.Empty, "0");
        (var c6, var t6, _kpiRevenue) = UiFactory.CreateKpiCard(string.Empty, "0 ₺");

        Reg(t1, "kpi.total");
        Reg(t2, "kpi.avail");
        Reg(t3, "kpi.rented");
        Reg(t4, "kpi.maint");
        Reg(t5, "kpi.active_res");
        Reg(t6, "kpi.revenue");

        kpiGrid.Controls.Add(c1, 0, 0);
        kpiGrid.Controls.Add(c2, 1, 0);
        kpiGrid.Controls.Add(c3, 2, 0);
        kpiGrid.Controls.Add(c4, 3, 0);
        kpiGrid.Controls.Add(c5, 4, 0);
        kpiGrid.Controls.Add(c6, 5, 0);

        _splitDash = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Vertical, FixedPanel = FixedPanel.Panel1 };
        _splitDashLeft = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Horizontal, FixedPanel = FixedPanel.Panel1 };

        var grpCat = Reg(new GroupControl { Dock = DockStyle.Fill }, "dash.grp_cat");
        (_gridCatSummary, _viewCatSummary) = UiFactory.CreateGrid(showFindPanel: false);
        ConfigureColumns(_viewCatSummary,
            ("CategoryName", "col.cat_name", 150),
            ("DailyPrice", "col.daily", 95),
            ("ActiveVehicles", "col.active_veh", 85),
            ("ReservationCount", "col.res_count", 85),
            ("Revenue", "col.revenue", 105));
        grpCat.Controls.Add(_gridCatSummary);

        var grpChart = Reg(new GroupControl { Dock = DockStyle.Fill }, "dash.grp_chart");
        var chartBar = new FlowLayoutPanel { Dock = DockStyle.Top, AutoSize = true, FlowDirection = FlowDirection.RightToLeft, Padding = new Padding(6, 4, 6, 2) };
        _btnChartMode = UiFactory.CreateButton(string.Empty, null, 175);
        _btnChartMode.Height = 28;
        _btnChartMode.Click += (_, _) =>
        {
            _chartShowRevenue = !_chartShowRevenue;
            RefreshDashboardChart();
        };
        chartBar.Controls.Add(_btnChartMode);

        _chartFleet = new ChartControl { Dock = DockStyle.Fill };
        _chartFleet.BorderOptions.Visibility = DefaultBoolean.False;
        _chartFleet.Legend.Visibility = DefaultBoolean.False;
        grpChart.Controls.Add(_chartFleet);
        grpChart.Controls.Add(chartBar);

        _splitDashLeft.Panel1.Controls.Add(grpCat);
        _splitDashLeft.Panel2.Controls.Add(grpChart);

        var grpRec = Reg(new GroupControl { Dock = DockStyle.Fill }, "dash.grp_recent");
        (_gridRecentRes, _viewRecentRes) = UiFactory.CreateGrid(showFindPanel: false);
        ConfigureColumns(_viewRecentRes,
            ("Code", "col.code", 95),
            ("StatusDisplay", "col.status", 85),
            ("CustomerName", "col.customer", 130),
            ("Plate", "col.plate", 95),
            ("ModelName", "col.model", 145),
            ("PickupDate", "col.pickup", 90),
            ("Days", "col.days", 55),
            ("Total", "col.total", 95));
        _viewRecentRes.RowStyle += OnReservationRowStyle;
        grpRec.Controls.Add(_gridRecentRes);

        _splitDash.Panel1.Controls.Add(_splitDashLeft);
        _splitDash.Panel2.Controls.Add(grpRec);

        root.Controls.Add(kpiGrid, 0, 0);
        root.Controls.Add(_splitDash, 0, 1);
        page.Controls.Add(root);
        return page;
    }

    /* ==================== 2. REZERVASYON & KİRALAMA ==================== */
    private XtraTabPage BuildReservationsTab()
    {
        var page = Reg(new XtraTabPage(), "tab.reservations");
        _splitRes = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpForm = Reg(new GroupControl { Dock = DockStyle.Fill }, "res.grp_form");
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
        ConfigureLookUp(_resLocation, "Name", "Id");

        _resCategory = new LookUpEdit { Width = 345 };
        ConfigureLookUp(_resCategory, "DisplaySummary", "Id");

        _resModel = new LookUpEdit { Width = 345 };
        ConfigureLookUp(_resModel, "DisplaySummary", "Id");

        _picResPreview = UiFactory.CreateVehiclePictureBox(345, 130);
        _lblResPhotoCaption = UiFactory.CreateFieldLabel(string.Empty);
        _lblResPhotoCaption.AutoSizeMode = LabelAutoSizeMode.Vertical;
        _lblResPhotoCaption.Width = 345;

        _resPickup = new DateEdit { Width = 345, DateTime = DateTime.Today.AddDays(1) };
        _resDropoff = new DateEdit { Width = 345, DateTime = DateTime.Today.AddDays(4) };

        _chkDriver = Reg(new CheckEdit { Width = 345 }, "res.chk_driver");
        _chkSeat = Reg(new CheckEdit { Width = 345 }, "res.chk_seat");
        _chkFull = Reg(new CheckEdit { Width = 345 }, "res.chk_full");
        _chkDelivery = Reg(new CheckEdit { Width = 345 }, "res.chk_delivery");
        _resAddress = new TextEdit { Width = 345, Enabled = false };

        _lblAvailInfo = new LabelControl { AutoSizeMode = LabelAutoSizeMode.Vertical, Width = 345, Tag = "text:cyan" };
        _lblAvailInfo.Appearance.ForeColor = UiFactory.AccentCyan;
        _lblAvailInfo.Appearance.Options.UseForeColor = true;

        _lblQuoteInfo = new LabelControl { AutoSizeMode = LabelAutoSizeMode.Vertical, Width = 345, Tag = "text:accent" };
        _lblQuoteInfo.Appearance.ForeColor = UiFactory.AccentTeal;
        _lblQuoteInfo.Appearance.Font = new Font("Segoe UI", 10.5f, FontStyle.Bold);
        _lblQuoteInfo.Appearance.Options.UseForeColor = true;
        _lblQuoteInfo.Appearance.Options.UseFont = true;

        var btnCreateRes = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 345), "res.btn_create");
        btnCreateRes.Click += OnCreateReservationClick;

        _resCategory.EditValueChanged += (_, _) => { BindReservationModelFilter(); UpdateLiveQuoteAndAvailability(); UpdateReservationPhotoPreview(); };
        _resLocation.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resModel.EditValueChanged += (_, _) => { UpdateLiveQuoteAndAvailability(); UpdateReservationPhotoPreview(); };
        _resPickup.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resDropoff.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _resPhone.EditValueChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkDriver.CheckedChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkSeat.CheckedChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkFull.CheckedChanged += (_, _) => UpdateLiveQuoteAndAvailability();
        _chkDelivery.CheckedChanged += (_, _) => { _resAddress.Enabled = _chkDelivery.Checked; UpdateLiveQuoteAndAvailability(); };

        AddField(formStack, "res.name", _resName);
        AddField(formStack, "res.phone", _resPhone);
        AddField(formStack, "res.email", _resEmail);
        AddField(formStack, "res.location", _resLocation);
        AddField(formStack, "res.pickup", _resPickup);
        AddField(formStack, "res.dropoff", _resDropoff);
        AddField(formStack, "res.category", _resCategory);
        AddField(formStack, "res.model", _resModel);
        formStack.Controls.Add(_picResPreview);
        formStack.Controls.Add(_lblResPhotoCaption);
        formStack.Controls.Add(_chkDriver);
        formStack.Controls.Add(_chkSeat);
        formStack.Controls.Add(_chkFull);
        formStack.Controls.Add(_chkDelivery);
        AddField(formStack, "res.address", _resAddress);
        formStack.Controls.Add(_lblAvailInfo);
        formStack.Controls.Add(_lblQuoteInfo);
        formStack.Controls.Add(btnCreateRes);
        grpForm.Controls.Add(formStack);

        var grpList = Reg(new GroupControl { Dock = DockStyle.Fill }, "res.grp_list");
        (_gridReservations, _viewReservations) = UiFactory.CreateGrid();
        _viewReservations.RowStyle += OnReservationRowStyle;
        ConfigureColumns(_viewReservations,
            ("Code", "col.code", 95),
            ("StatusDisplay", "col.status", 85),
            ("CustomerName", "col.customer", 130),
            ("CustomerPhone", "col.phone", 105),
            ("Plate", "col.plate", 95),
            ("ModelName", "col.model", 145),
            ("LocationName", "col.location", 135),
            ("PickupDate", "col.pickup", 90),
            ("DropoffDate", "col.dropoff", 90),
            ("Days", "col.days", 55),
            ("Total", "col.total", 95));

        var actionBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, AutoSize = true, WrapContents = true, Padding = new Padding(6) };

        var btnCompleteRes = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 185), "res.btn_complete");
        btnCompleteRes.Click += OnCompleteReservationClick;

        var btnCancelRes = Reg(UiFactory.CreateButton(string.Empty, UiFactory.DangerRed, 215), "res.btn_cancel");
        btnCancelRes.Click += OnCancelReservationClick;

        var btnContract = Reg(UiFactory.CreateButton(string.Empty, null, 180), "res.btn_contract");
        btnContract.Click += OnShowContractSummaryClick;

        var btnPrint = Reg(UiFactory.CreateButton(string.Empty, null, 145), "res.btn_print");
        btnPrint.Click += (_, _) => _gridReservations.ShowRibbonPrintPreview();

        var btnExport = Reg(UiFactory.CreateButton(string.Empty, null, 155), "res.btn_export");
        btnExport.Click += (_, _) => UiFactory.ExportGridToExcel(_gridReservations, "Vellora_Rezervasyonlar.xlsx");

        actionBar.Controls.AddRange(new Control[] { btnCompleteRes, btnCancelRes, btnContract, btnPrint, btnExport });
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
        var page = Reg(new XtraTabPage(), "tab.vehicles");
        _splitVeh = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpEdit = Reg(new GroupControl { Dock = DockStyle.Fill }, "veh.grp_edit");
        var stack = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.TopDown,
            WrapContents = false,
            AutoScroll = true,
            Padding = new Padding(10)
        };

        _picVehicle = UiFactory.CreateVehiclePictureBox(320, 150);
        _lblVehPhotoCaption = UiFactory.CreateFieldLabel(string.Empty);
        _lblVehPhotoCaption.AutoSizeMode = LabelAutoSizeMode.Vertical;
        _lblVehPhotoCaption.Width = 320;

        _vehModel = new LookUpEdit { Width = 320 };
        ConfigureLookUp(_vehModel, "DisplaySummary", "Id");
        _vehModel.EditValueChanged += (_, _) =>
        {
            if (_syncingVehicleSelection) return;
            if (_vehModel.EditValue is int mid)
            {
                var model = _cachedModels.FirstOrDefault(m => m.Id == mid);
                if (model is not null) UpdateVehiclePhotoPreview(model.Image, model.DisplaySummary);
            }
        };

        _vehLocation = new LookUpEdit { Width = 320 };
        ConfigureLookUp(_vehLocation, "Name", "Id");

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

        var btnAdd = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 320), "veh.btn_add");
        btnAdd.Click += OnVehicleAddClick;

        var btnUpdate = Reg(UiFactory.CreateButton(string.Empty, null, 320), "veh.btn_upd");
        btnUpdate.Click += OnVehicleUpdateClick;

        var btnDelete = Reg(UiFactory.CreateButton(string.Empty, UiFactory.DangerRed, 320), "veh.btn_del");
        btnDelete.Click += OnVehicleDeleteClick;

        var btnClear = Reg(UiFactory.CreateButton(string.Empty, null, 320), "veh.btn_clr");
        btnClear.Click += (_, _) => ClearVehicleForm();

        stack.Controls.Add(_picVehicle);
        stack.Controls.Add(_lblVehPhotoCaption);
        AddField(stack, "veh.model", _vehModel);
        AddField(stack, "veh.location", _vehLocation);
        AddField(stack, "veh.plate", _vehPlate);
        AddField(stack, "veh.year", _vehYear);
        AddField(stack, "veh.status", _vehStatus);
        stack.Controls.AddRange(new Control[] { btnAdd, btnUpdate, btnDelete, btnClear });
        grpEdit.Controls.Add(stack);

        var grpGrid = Reg(new GroupControl { Dock = DockStyle.Fill }, "veh.grp_grid");
        (_gridVehicles, _viewVehicles) = UiFactory.CreateGrid();
        _viewVehicles.RowStyle += OnVehicleRowStyle;
        ConfigureColumns(_viewVehicles,
            ("Plate", "col.plate", 105),
            ("CategoryName", "col.cat_name", 135),
            ("ModelName", "col.model", 170),
            ("Color", "col.color", 95),
            ("Year", "col.year", 65),
            ("LocationName", "col.branch", 155),
            ("DailyPrice", "col.daily", 95),
            ("StatusDisplay", "col.status", 115));

        _viewVehicles.FocusedRowChanged += (_, _) =>
        {
            if (_viewVehicles.GetFocusedRow() is Vehicle v)
            {
                _selectedVehicleId = v.Id;
                _syncingVehicleSelection = true;
                _vehModel.EditValue = v.ModelId;
                _vehLocation.EditValue = v.LocationId;
                _vehPlate.Text = v.Plate;
                _vehYear.Value = v.Year;
                _vehStatus.SelectedIndex = v.Status == VehicleStatus.Maintenance ? 1 : 0;
                _syncingVehicleSelection = false;
                UpdateVehiclePhotoPreview(v.Image, v.DisplaySummary);
            }
        };

        var vBar = new FlowLayoutPanel { Dock = DockStyle.Bottom, AutoSize = true, Padding = new Padding(6) };
        var btnExportVeh = Reg(UiFactory.CreateButton(string.Empty, null, 250), "veh.btn_export");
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
        var page = Reg(new XtraTabPage(), "tab.catalog");
        _splitCatMain = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Horizontal, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpCat = Reg(new GroupControl { Dock = DockStyle.Fill }, "cat.grp_cat");
        (_gridCategories, _viewCategories) = UiFactory.CreateGrid(showFindPanel: false);
        ConfigureColumns(_viewCategories,
            ("Name", "col.class_title", 160),
            ("DailyPrice", "col.daily", 110),
            ("Seats", "col.seats", 70),
            ("Bags", "col.bags", 70),
            ("Transmission", "col.trans", 95),
            ("Fuel", "col.fuel", 95),
            ("ActiveFleetCount", "col.active_veh", 90),
            ("Description", "col.desc", 320));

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

        var btnSavePrice = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 230), "cat.btn_save_price");
        btnSavePrice.Click += OnUpdateCategoryPriceClick;
        var lblNewPrice = Reg(UiFactory.CreateFieldLabel(string.Empty), "cat.new_price");
        catBar.Controls.Add(lblNewPrice);
        catBar.Controls.Add(_catDailyPrice);
        catBar.Controls.Add(btnSavePrice);
        grpCat.Controls.Add(_gridCategories);
        grpCat.Controls.Add(catBar);

        var grpMod = Reg(new GroupControl { Dock = DockStyle.Fill }, "cat.grp_mod");
        _splitMod = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1 };
        var modStack = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.TopDown,
            WrapContents = false,
            AutoScroll = true,
            Padding = new Padding(8)
        };

        _picModel = UiFactory.CreateVehiclePictureBox(315, 128);

        _modCategory = new LookUpEdit { Width = 315 };
        ConfigureLookUp(_modCategory, "Name", "Id");
        _modName = new TextEdit { Width = 315 };
        _modColor = new TextEdit { Width = 315 };

        var imgRow = new Panel { Width = 315, Height = 30 };
        _modImage = new TextEdit { Width = 266, Text = "images/hero-sedan.png", Dock = DockStyle.Left };
        _modImage.EditValueChanged += (_, _) => _picModel.Image = VehicleImageCache.GetImage(_modImage.Text);
        var btnBrowseImg = UiFactory.CreateButton("...", null, 42);
        btnBrowseImg.Height = 28;
        btnBrowseImg.Dock = DockStyle.Right;
        btnBrowseImg.Click += OnBrowseModelImageClick;
        imgRow.Controls.Add(_modImage);
        imgRow.Controls.Add(btnBrowseImg);

        var btnModAdd = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 315), "cat.btn_add");
        btnModAdd.Click += OnModelAddClick;
        var btnModUpd = Reg(UiFactory.CreateButton(string.Empty, null, 315), "cat.btn_upd");
        btnModUpd.Click += OnModelUpdateClick;
        var btnModDel = Reg(UiFactory.CreateButton(string.Empty, UiFactory.DangerRed, 315), "cat.btn_del");
        btnModDel.Click += OnModelDeleteClick;

        modStack.Controls.Add(_picModel);
        AddField(modStack, "cat.mod_cat", _modCategory);
        AddField(modStack, "cat.mod_name", _modName);
        AddField(modStack, "cat.mod_color", _modColor);
        AddField(modStack, "cat.mod_img", imgRow);
        modStack.Controls.AddRange(new Control[] { btnModAdd, btnModUpd, btnModDel });

        (_gridModels, _viewModels) = UiFactory.CreateGrid();
        ConfigureColumns(_viewModels,
            ("CategoryName", "col.cat_name", 145),
            ("Name", "col.model_name", 190),
            ("Color", "col.color", 110),
            ("DailyPrice", "col.daily", 100),
            ("ActiveFleetCount", "col.active_veh", 90),
            ("Image", "col.img_path", 210));

        _viewModels.FocusedRowChanged += (_, _) =>
        {
            if (_viewModels.GetFocusedRow() is CarModel m)
            {
                _selectedModelId = m.Id;
                _modCategory.EditValue = m.CategoryId;
                _modName.Text = m.Name;
                _modColor.Text = m.Color;
                _modImage.Text = m.Image;
                _picModel.Image = VehicleImageCache.GetImage(m.Image);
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
        var page = Reg(new XtraTabPage(), "tab.customers");
        _splitCust = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        var grpForm = Reg(new GroupControl { Dock = DockStyle.Fill }, "cust.grp_form");
        var stack = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, Padding = new Padding(10) };

        _custName = new TextEdit { Width = 315 };
        _custPhone = new TextEdit { Width = 315 };
        _custEmail = new TextEdit { Width = 315 };

        var btnAdd = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 315), "cust.btn_add");
        btnAdd.Click += OnCustomerAddClick;
        var btnUpd = Reg(UiFactory.CreateButton(string.Empty, null, 315), "cust.btn_upd");
        btnUpd.Click += OnCustomerUpdateClick;
        var btnDel = Reg(UiFactory.CreateButton(string.Empty, UiFactory.DangerRed, 315), "cust.btn_del");
        btnDel.Click += OnCustomerDeleteClick;

        AddField(stack, "cust.name", _custName);
        AddField(stack, "cust.phone", _custPhone);
        AddField(stack, "cust.email", _custEmail);
        stack.Controls.AddRange(new Control[] { btnAdd, btnUpd, btnDel });
        grpForm.Controls.Add(stack);

        var grpList = Reg(new GroupControl { Dock = DockStyle.Fill }, "cust.grp_grid");
        (_gridCustomers, _viewCustomers) = UiFactory.CreateGrid();
        ConfigureColumns(_viewCustomers,
            ("FullName", "col.full_name", 180),
            ("Phone", "col.mobile", 130),
            ("Email", "col.email", 180),
            ("TotalBookings", "col.tot_res", 95),
            ("ActiveBookings", "col.act_res", 95),
            ("TotalSpent", "col.spent", 125),
            ("CreatedAt", "col.created", 145));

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
        var page = Reg(new XtraTabPage(), "tab.ai");
        _splitAi = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, Padding = new Padding(10) };

        // Sol Panel: Yönetici Vella Yapay Zeka Danışmanı
        var grpAdminAi = Reg(new GroupControl { Dock = DockStyle.Fill }, "ai.grp_admin");
        var leftRoot = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(8), ColumnCount = 1, RowCount = 3 };
        leftRoot.RowStyles.Add(new RowStyle(SizeType.Absolute, 152f));
        leftRoot.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));
        leftRoot.RowStyles.Add(new RowStyle(SizeType.Absolute, 48f));

        var chips = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            AutoScroll = true,
            WrapContents = true
        };
        foreach (var key in new[]
        {
            "ai.chip_1", "ai.chip_2", "ai.chip_3", "ai.chip_4", "ai.chip_5",
            "ai.chip_6", "ai.chip_7", "ai.chip_8", "ai.chip_9", "ai.chip_10"
        })
        {
            var chip = Reg(UiFactory.CreateButton(string.Empty, null, 235), key);
            chip.Height = 30;
            var capturedKey = key;
            chip.Click += async (_, _) => await AskAiAsync(LocalizationManager.T(capturedKey).Replace("&&", "&"));
            chips.Controls.Add(chip);
        }

        _aiHistory = new MemoEdit { Dock = DockStyle.Fill };
        _aiHistory.Properties.ReadOnly = true;
        _aiHistory.Properties.Appearance.Font = new Font("Segoe UI", 10f);
        _aiHistory.Text = $"[Vella · {_ai.ProviderName}]\r\n{LocalizationManager.T("ai.welcome")}\r\n";

        var inputRow = new Panel { Dock = DockStyle.Fill, Padding = new Padding(0, 6, 0, 0) };
        _aiPrompt = new TextEdit { Dock = DockStyle.Fill };
        _aiPrompt.KeyDown += async (_, e) =>
        {
            if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; await AskAiAsync(_aiPrompt.Text); }
        };

        _btnAskAi = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 145), "ai.btn_ask");
        _btnAskAi.Dock = DockStyle.Right;
        _btnAskAi.Click += async (_, _) => await AskAiAsync(_aiPrompt.Text);

        inputRow.Controls.Add(_aiPrompt);
        inputRow.Controls.Add(_btnAskAi);

        leftRoot.Controls.Add(chips, 0, 0);
        leftRoot.Controls.Add(_aiHistory, 0, 1);
        leftRoot.Controls.Add(inputRow, 0, 2);
        grpAdminAi.Controls.Add(leftRoot);

        // Sağ Panel: Web Sitesinden Gelen Canlı Vella Sohbetleri & Müşteri Destek Mesajları
        var grpWebFeed = Reg(new GroupControl { Dock = DockStyle.Fill }, "ai.grp_feed");
        var rightRoot = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(8), ColumnCount = 1, RowCount = 3 };
        rightRoot.RowStyles.Add(new RowStyle(SizeType.Percent, 68f));
        rightRoot.RowStyles.Add(new RowStyle(SizeType.Percent, 32f));
        rightRoot.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        (_gridMessages, _viewMessages) = UiFactory.CreateGrid();
        ConfigureColumns(_viewMessages,
            ("SenderName", "col.msg_sender", 165),
            ("Phone", "col.msg_channel", 115),
            ("MessageText", "col.msg_body", 360),
            ("CreatedAt", "col.msg_time", 135));

        _msgDetailBox = new MemoEdit { Dock = DockStyle.Fill };
        _msgDetailBox.Properties.ReadOnly = true;
        _msgDetailBox.Properties.Appearance.Font = new Font("Segoe UI", 10f);

        _viewMessages.FocusedRowChanged += (_, _) =>
        {
            if (_viewMessages.GetFocusedRow() is SupportMessage sm)
            {
                _msgDetailBox.Text = $"[{sm.CreatedAt}]  {sm.SenderName} ({sm.Phone})\r\n────────────────────────────────────────\r\n{sm.MessageText.Replace("  |  ", "\r\n\r\n")}";
            }
        };

        var msgBtns = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, WrapContents = true, Padding = new Padding(0, 6, 0, 0) };
        var btnSyncNow = Reg(UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 145), "ai.btn_sync");
        btnSyncNow.Click += (_, _) => RefreshMessagesAndStatsOnly();
        var btnDelMsg = Reg(UiFactory.CreateButton(string.Empty, UiFactory.DangerRed, 155), "ai.btn_del");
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
    private void AddField(FlowLayoutPanel parent, string labelKey, Control editor)
    {
        var lbl = Reg(UiFactory.CreateFieldLabel(string.Empty), labelKey);
        parent.Controls.Add(lbl);
        parent.Controls.Add(editor);
    }

    private void UpdateVehiclePhotoPreview(string? imagePath, string? caption)
    {
        _picVehicle.Image = VehicleImageCache.GetImage(imagePath);
        _lblVehPhotoCaption.Text = string.IsNullOrWhiteSpace(caption)
            ? LocalizationManager.T("veh.photo_empty")
            : caption;
    }

    private void UpdateReservationPhotoPreview()
    {
        if (_resModel.EditValue is int mid && mid > 0)
        {
            var model = _cachedModels.FirstOrDefault(m => m.Id == mid);
            if (model is not null)
            {
                _picResPreview.Image = VehicleImageCache.GetImage(model.Image);
                _lblResPhotoCaption.Text = model.DisplaySummary;
                return;
            }
        }

        if (_resCategory.EditValue is int cid && cid > 0)
        {
            var cat = _cachedCategories.FirstOrDefault(c => c.Id == cid);
            if (cat is not null)
            {
                _picResPreview.Image = VehicleImageCache.GetImage(cat.Image);
                _lblResPhotoCaption.Text = cat.DisplaySummary;
                return;
            }
        }

        _picResPreview.Image = null;
        _lblResPhotoCaption.Text = LocalizationManager.T("res.photo_preview");
    }

    private void OnBrowseModelImageClick(object? sender, EventArgs e)
    {
        using var ofd = new OpenFileDialog
        {
            Title = LocalizationManager.T("cat.mod_browse_title"),
            Filter = LocalizationManager.T("cat.mod_browse_filter")
        };
        if (ofd.ShowDialog() != DialogResult.OK) return;

        _modImage.Text = ofd.FileName;
        _picModel.Image = VehicleImageCache.GetImage(ofd.FileName);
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
            _lastBreakdown = summary.CategoryBreakdown;
            _gridCatSummary.DataSource = summary.CategoryBreakdown;
            RefreshDashboardChart();

            var reservations = _service.GetAllReservations();
            _gridRecentRes.DataSource = reservations.Take(12).ToList();
            _gridReservations.DataSource = reservations;

            var locations = _service.Locations.GetAll();
            _cachedCategories = _service.Categories.GetAll();
            _cachedModels = _service.Models.GetAll();
            var vehicles = _service.Vehicles.GetAll();
            var customers = _service.Customers.GetAll();
            var messages = _service.Messages.GetAll();

            _resLocation.Properties.DataSource = locations;
            _vehLocation.Properties.DataSource = locations;
            _resCategory.Properties.DataSource = _cachedCategories;
            _modCategory.Properties.DataSource = _cachedCategories;
            _vehModel.Properties.DataSource = _cachedModels;

            _gridVehicles.DataSource = vehicles;
            _gridCategories.DataSource = _cachedCategories;
            _gridModels.DataSource = _cachedModels;
            _gridCustomers.DataSource = customers;
            _gridMessages.DataSource = messages;
            if (messages.Count > 0 && string.IsNullOrEmpty(_msgDetailBox.Text))
            {
                var sm = messages[0];
                _msgDetailBox.Text = $"[{sm.CreatedAt}]  {sm.SenderName} ({sm.Phone})\r\n────────────────────────────────────────\r\n{sm.MessageText.Replace("  |  ", "\r\n\r\n")}";
            }

            _lastSyncSignature = $"{summary.SupportMessages}:{(messages.Count > 0 ? messages[0].Id : 0)}:{summary.ActiveReservations}:{summary.CancelledReservations}:{summary.ActiveRevenue}";

            BindReservationModelFilter();
            UpdateLiveQuoteAndAvailability();
            UpdateReservationPhotoPreview();

            if (_selectedVehicleId is null && vehicles.Count > 0 && _picVehicle.Image is null)
                UpdateVehiclePhotoPreview(vehicles[0].Image, vehicles[0].DisplaySummary);
            if (_selectedModelId is null && _cachedModels.Count > 0 && _picModel.Image is null)
                _picModel.Image = VehicleImageCache.GetImage(_cachedModels[0].Image);
        });
    }

    private void PollWebDatabaseChanges()
    {
        try
        {
            var summary = _service.GetDashboardSummary();
            var messages = _service.Messages.GetAll();
            var sig = $"{summary.SupportMessages}:{(messages.Count > 0 ? messages[0].Id : 0)}:{summary.ActiveReservations}:{summary.CancelledReservations}:{summary.ActiveRevenue}";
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
            _lastBreakdown = summary.CategoryBreakdown;
            _gridCatSummary.DataSource = summary.CategoryBreakdown;
            RefreshDashboardChart();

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
            _lastSyncSignature = $"{summary.SupportMessages}:{(messages.Count > 0 ? messages[0].Id : 0)}:{summary.ActiveReservations}:{summary.CancelledReservations}:{summary.ActiveRevenue}";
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
            _resModel.Properties.DataSource = _cachedModels.Where(m => m.CategoryId == catId).ToList();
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
            _lblAvailInfo.Text = LocalizationManager.T("res.avail_hint");
            _lblQuoteInfo.Text = LocalizationManager.T("res.quote_none");
            return;
        }

        try
        {
            int? modelId = _resModel.EditValue is int mid && mid > 0 ? mid : null;
            if (_resLocation.EditValue is int locId && locId > 0)
            {
                var avail = _service.GetAvailableVehicles(locId, catId, modelId, _resPickup.DateTime, _resDropoff.DateTime);
                _lblAvailInfo.Text = avail.Count > 0
                    ? string.Format(LocalizationManager.T("res.avail_ok"), avail.Count, avail[0].Plate)
                    : LocalizationManager.T("res.avail_none");
            }
            else
            {
                _lblAvailInfo.Text = LocalizationManager.T("res.avail_hint");
            }

            var q = _service.CalculateQuote(catId, _resPickup.DateTime, _resDropoff.DateTime, SelectedExtraKeys(), _resPhone.Text);
            var notes = q.Notes.Count > 0 ? "\n" + string.Join(" | ", q.Notes) : string.Empty;
            _lblQuoteInfo.Text = string.Format(LocalizationManager.T("res.quote_fmt"), q.Days, q.DailyTotalWithExtras, q.Total, notes);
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
            if (_resLocation.EditValue is not int locId) throw new ValidationException(LocalizationManager.T("res.err_loc"));
            if (_resCategory.EditValue is not int catId) throw new ValidationException(LocalizationManager.T("res.err_cat"));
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
                string.Format(LocalizationManager.T("res.created_msg"), created.Code, created.Plate, created.ModelName, created.Total),
                LocalizationManager.T("res.created_title"),
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
        });
    }

    private void RefreshDashboardChart()
    {
        if (_chartFleet is null || _btnChartMode is null) return;

        _btnChartMode.Text = _chartShowRevenue
            ? LocalizationManager.T("dash.chart_mode_rev")
            : LocalizationManager.T("dash.chart_mode_fleet");

        var pal = ThemeManager.Current;
        _chartFleet.BeginInit();
        try
        {
            _chartFleet.BackColor = pal.Card;
            _chartFleet.Series.Clear();

            var seriesName = _chartShowRevenue
                ? LocalizationManager.T("dash.chart_series_rev")
                : LocalizationManager.T("dash.chart_series_fleet");
            var series = new Series(seriesName, ViewType.Bar)
            {
                LabelsVisibility = DefaultBoolean.True
            };

            foreach (var row in _lastBreakdown)
            {
                double val = _chartShowRevenue ? row.Revenue : row.ActiveVehicles;
                series.Points.Add(new SeriesPoint(row.CategoryName, val));
            }

            if (series.View is SideBySideBarSeriesView barView)
            {
                barView.Color = _chartShowRevenue ? pal.AccentCyan : pal.AccentTeal;
                barView.FillStyle.FillMode = FillMode.Solid;
            }

            series.Label.TextColor = pal.TextPrimary;
            series.Label.BackColor = Color.Transparent;
            series.Label.Border.Visibility = DefaultBoolean.False;
            series.Label.TextPattern = _chartShowRevenue ? "{V:N0} ₺" : "{V:N0}";

            _chartFleet.Series.Add(series);

            if (_chartFleet.Diagram is XYDiagram diag)
            {
                diag.DefaultPane.BackColor = pal.Card;
                diag.DefaultPane.BorderVisible = false;
                diag.AxisX.Label.Angle = -18;
                diag.AxisX.Label.TextColor = pal.TextMuted;
                diag.AxisY.Label.TextColor = pal.TextMuted;
                diag.AxisY.Label.TextPattern = _chartShowRevenue ? "{V:N0} ₺" : "{V:N0}";
                diag.AxisY.GridLines.Color = Color.FromArgb(42, pal.TextMuted);
            }
        }
        finally
        {
            _chartFleet.EndInit();
        }
    }

    private void OnVehicleRowStyle(object sender, RowStyleEventArgs e)
    {
        if (e.RowHandle < 0 || sender is not GridView view) return;
        if (e.RowHandle == view.FocusedRowHandle) return;
        if (view.GetRow(e.RowHandle) is not Vehicle v) return;

        bool dark = ThemeManager.CurrentMode == AppThemeMode.Dark;
        if (v.Status == VehicleStatus.Maintenance)
        {
            e.Appearance.BackColor = dark ? Color.FromArgb(62, 42, 18) : Color.FromArgb(255, 243, 224);
            e.Appearance.ForeColor = dark ? Color.FromArgb(253, 186, 116) : Color.FromArgb(154, 52, 18);
            e.HighPriority = true;
        }
        else if (v.IsRentedToday)
        {
            e.Appearance.BackColor = dark ? Color.FromArgb(16, 48, 62) : Color.FromArgb(224, 242, 254);
            e.Appearance.ForeColor = dark ? Color.FromArgb(125, 211, 252) : Color.FromArgb(7, 89, 133);
            e.HighPriority = true;
        }
    }

    private void OnReservationRowStyle(object sender, RowStyleEventArgs e)
    {
        if (e.RowHandle < 0 || sender is not GridView view) return;
        if (e.RowHandle == view.FocusedRowHandle) return;
        if (view.GetRow(e.RowHandle) is not Reservation r) return;

        bool dark = ThemeManager.CurrentMode == AppThemeMode.Dark;
        if (r.Status == ReservationStatus.Cancelled)
        {
            e.Appearance.BackColor = dark ? Color.FromArgb(58, 24, 28) : Color.FromArgb(254, 226, 226);
            e.Appearance.ForeColor = dark ? Color.FromArgb(252, 165, 165) : Color.FromArgb(153, 27, 27);
            e.HighPriority = true;
        }
        else if (r.Status == ReservationStatus.Completed)
        {
            e.Appearance.BackColor = dark ? Color.FromArgb(20, 52, 42) : Color.FromArgb(220, 252, 231);
            e.Appearance.ForeColor = dark ? Color.FromArgb(110, 231, 183) : Color.FromArgb(22, 101, 52);
            e.HighPriority = true;
        }
    }

    private void OnCompleteReservationClick(object? sender, EventArgs e)
    {
        if (_viewReservations.GetFocusedRow() is not Reservation res) return;
        if (res.Status != ReservationStatus.Active)
        {
            ExecuteSafely(() => _service.CompleteReservation(res.Code, 0));
            return;
        }

        if (!ShowCompleteRentalDialog(res, out int lateDays)) return;

        ExecuteSafely(() =>
        {
            var receipt = _service.CompleteReservation(res.Code, lateDays);
            RefreshAllData();
            XtraMessageBox.Show(
                string.Format(
                    LocalizationManager.T("res.comp_done_msg"),
                    receipt.Code, receipt.Plate, receipt.CustomerName,
                    receipt.BaseTotal, receipt.LateDays, receipt.LatePenalty,
                    receipt.NetAmount, receipt.VatAmount, receipt.FinalTotal),
                LocalizationManager.T("res.comp_done_title"),
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
        });
    }

    private bool ShowCompleteRentalDialog(Reservation res, out int lateDays)
    {
        lateDays = 0;
        using var dlg = new XtraForm
        {
            Tag = "surface:bg",
            Text = LocalizationManager.T("res.comp_title"),
            Size = new Size(475, 305),
            StartPosition = FormStartPosition.CenterParent,
            FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false,
            MinimizeBox = false
        };

        var root = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(18),
            ColumnCount = 1,
            RowCount = 5
        };
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100f));
        for (int i = 0; i < 4; i++) root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));

        var lblInfo = new LabelControl
        {
            Text = string.Format(LocalizationManager.T("res.comp_info"), res.Code, res.CustomerName, res.Plate, res.Total, res.DailyRate),
            AutoSizeMode = LabelAutoSizeMode.Vertical,
            Width = 415,
            Tag = "text:primary",
            Margin = new Padding(0, 0, 0, 10)
        };
        lblInfo.Appearance.Font = new Font("Segoe UI", 9.5f);
        lblInfo.Appearance.Options.UseFont = true;

        var lblLate = UiFactory.CreateFieldLabel(LocalizationManager.T("res.comp_late_lbl"));

        var spinLate = new SpinEdit { Width = 150, Value = 0, Margin = new Padding(0, 4, 0, 10) };
        spinLate.Properties.MinValue = 0;
        spinLate.Properties.MaxValue = 60;
        spinLate.Properties.IsFloatValue = false;

        var lblPreview = new LabelControl
        {
            AutoSizeMode = LabelAutoSizeMode.Vertical,
            Width = 415,
            Tag = "text:accent",
            Margin = new Padding(0, 0, 0, 12)
        };
        lblPreview.Appearance.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
        lblPreview.Appearance.Options.UseFont = true;

        void UpdatePreview()
        {
            int ld = (int)spinLate.Value;
            int pen = (int)Math.Round(ld * res.DailyRate * 1.5m, MidpointRounding.AwayFromZero);
            lblPreview.Text = string.Format(LocalizationManager.T("res.comp_preview"), pen, res.Total + pen);
        }
        spinLate.EditValueChanged += (_, _) => UpdatePreview();
        UpdatePreview();

        var btnRow = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.RightToLeft,
            WrapContents = false
        };
        var btnOk = UiFactory.CreateButton(LocalizationManager.T("res.comp_ok"), UiFactory.AccentTeal, 185);
        btnOk.DialogResult = DialogResult.OK;
        var btnCancel = UiFactory.CreateButton(LocalizationManager.T("res.comp_cancel"), null, 110);
        btnCancel.Margin = new Padding(0, 0, 8, 0);
        btnCancel.DialogResult = DialogResult.Cancel;

        btnRow.Controls.Add(btnOk);
        btnRow.Controls.Add(btnCancel);

        dlg.AcceptButton = btnOk;
        dlg.CancelButton = btnCancel;

        root.Controls.Add(lblInfo, 0, 0);
        root.Controls.Add(lblLate, 0, 1);
        root.Controls.Add(spinLate, 0, 2);
        root.Controls.Add(lblPreview, 0, 3);
        root.Controls.Add(btnRow, 0, 4);
        dlg.Controls.Add(root);

        ThemeManager.ApplyToControlTree(dlg);

        if (dlg.ShowDialog(this) != DialogResult.OK) return false;
        lateDays = (int)spinLate.Value;
        return true;
    }

    private void OnCancelReservationClick(object? sender, EventArgs e)
    {
        if (_viewReservations.GetFocusedRow() is not Reservation res) return;
        if (XtraMessageBox.Show(
                string.Format(LocalizationManager.T("res.cancel_confirm"), res.Code, res.CustomerName),
                LocalizationManager.T("res.cancel_title"),
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question) != DialogResult.Yes)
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
                  {LocalizationManager.T("contract.header")}
            ═══════════════════════════════════════════════
            {LocalizationManager.T("contract.code"),-17} : {r.Code} ({r.StatusDisplay})
            {LocalizationManager.T("contract.customer"),-17} : {r.CustomerName} · {r.CustomerPhone}
            {LocalizationManager.T("contract.vehicle"),-17} : {r.Plate} · {r.CategoryName} · {r.ModelName} ({r.Color})
            {LocalizationManager.T("contract.location"),-17} : {r.LocationName}
            {LocalizationManager.T("contract.dates"),-17} : {r.PickupDate:dd.MM.yyyy} 10:00  →  {r.DropoffDate:dd.MM.yyyy} ({r.Days} {LocalizationManager.T("contract.days_unit")})
            {LocalizationManager.T("contract.extras"),-17} : {(string.IsNullOrEmpty(r.ExtrasSummary) ? LocalizationManager.T("contract.none") : r.ExtrasSummary)}
            {LocalizationManager.T("contract.discount"),-17} : -{r.Discount:N0} ₺
            {LocalizationManager.T("contract.total"),-17} : {r.Total:N0} ₺
            ═══════════════════════════════════════════════
            """;
        XtraMessageBox.Show(contract, r.Code, MessageBoxButtons.OK, MessageBoxIcon.Information);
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
        if (XtraMessageBox.Show(
                LocalizationManager.T("veh.del_confirm"),
                LocalizationManager.T("veh.del_title"),
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Warning) != DialogResult.Yes)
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
        _syncingVehicleSelection = true;
        _vehModel.EditValue = null;
        _vehPlate.Text = string.Empty;
        _vehYear.Value = 2025;
        _vehStatus.SelectedIndex = 0;
        _syncingVehicleSelection = false;
        _picVehicle.Image = null;
        _lblVehPhotoCaption.Text = LocalizationManager.T("veh.photo_empty");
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

        _aiHasUserMessages = true;
        _btnAskAi.Enabled = false;
        _aiPrompt.Text = string.Empty;
        _aiHistory.Text += $"\r\n[{LocalizationManager.T("ai.you")}]: {q}\r\n";

        try
        {
            var snap = _service.BuildFleetSnapshot();
            var reply = await _ai.AskAsync(q, snap);
            _aiHistory.Text += $"[Vella]: {reply}\r\n";
        }
        catch (Exception ex)
        {
            _aiHistory.Text += $"[{LocalizationManager.T("ai.err_prefix")}]: {ex.Message}\r\n";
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
            XtraMessageBox.Show(vex.Message, LocalizationManager.T("err.validation_title"), MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        catch (Exception ex)
        {
            XtraMessageBox.Show(
                string.Format(LocalizationManager.T("err.system_msg"), ex.Message),
                LocalizationManager.T("err.system_title"),
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }
}
