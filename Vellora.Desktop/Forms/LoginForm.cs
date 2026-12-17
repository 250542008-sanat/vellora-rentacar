using System.Drawing;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using DevExpress.Utils;
using DevExpress.XtraEditors;
using DevExpress.XtraEditors.Controls;
using Vellora.Desktop.Theme;

namespace Vellora.Desktop.Forms;

/// <summary>
/// DevExpress XtraForm tabanlı yönetici giriş ekranı (Açık/Koyu tema ve TR/EN/DE dil destekli).
/// </summary>
public sealed class LoginForm : XtraForm
{
    private readonly TextEdit _txtUser;
    private readonly TextEdit _txtPass;
    private readonly LabelControl _lblErr;
    private readonly LabelControl _lblSub;
    private readonly LabelControl _lblUserCaption;
    private readonly LabelControl _lblPassCaption;
    private readonly SimpleButton _btnLogin;
    private readonly SimpleButton _btnTheme;
    private readonly ComboBoxEdit _cmbLang;
    private bool _syncingLang;
    private bool _hasError;

    public string AuthenticatedUser { get; private set; } = string.Empty;

    public LoginForm()
    {
        Tag = "surface:bg";
        Size = new Size(445, 395);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        Appearance.BackColor = UiFactory.BgDark;
        Appearance.Options.UseBackColor = true;

        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(28, 14, 28, 22),
            ColumnCount = 1,
            RowCount = 7
        };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100f));

        // Üst tercih çubuğu: Dil seçici (TR / EN / DE) + Açık/Koyu mod butonu
        var topTools = new FlowLayoutPanel
        {
            Dock = DockStyle.Top,
            FlowDirection = FlowDirection.RightToLeft,
            WrapContents = false,
            Height = 36,
            Margin = new Padding(0, 0, 0, 6)
        };

        _cmbLang = new ComboBoxEdit { Width = 64, Height = 30 };
        _cmbLang.Properties.TextEditStyle = TextEditStyles.DisableTextEditor;
        _cmbLang.Properties.Items.AddRange(new[] { "TR", "EN", "DE" });
        _cmbLang.SelectedIndexChanged += (_, _) =>
        {
            if (_syncingLang) return;
            var code = _cmbLang.SelectedItem?.ToString();
            LocalizationManager.SetLanguage(LocalizationManager.FromCode(code));
        };

        _btnTheme = UiFactory.CreateButton(string.Empty, null, 112);
        _btnTheme.Height = 30;
        _btnTheme.Click += (_, _) => ThemeManager.Toggle();

        topTools.Controls.Add(_cmbLang);
        topTools.Controls.Add(_btnTheme);

        var lblBrand = new LabelControl
        {
            Text = "VELLORA RENT A CAR",
            AutoSizeMode = LabelAutoSizeMode.None,
            Dock = DockStyle.Top,
            Height = 32,
            Tag = "text:accent"
        };
        lblBrand.Appearance.ForeColor = UiFactory.AccentTeal;
        lblBrand.Appearance.Font = new Font("Segoe UI", 15f, FontStyle.Bold);
        lblBrand.Appearance.TextOptions.HAlignment = HorzAlignment.Center;
        lblBrand.Appearance.Options.UseForeColor = true;
        lblBrand.Appearance.Options.UseFont = true;
        lblBrand.Appearance.Options.UseTextOptions = true;

        _lblSub = new LabelControl
        {
            AutoSizeMode = LabelAutoSizeMode.None,
            Dock = DockStyle.Top,
            Height = 24,
            Tag = "text:muted"
        };
        _lblSub.Appearance.ForeColor = UiFactory.TextMuted;
        _lblSub.Appearance.TextOptions.HAlignment = HorzAlignment.Center;
        _lblSub.Appearance.Options.UseForeColor = true;
        _lblSub.Appearance.Options.UseTextOptions = true;

        _txtUser = new TextEdit { Dock = DockStyle.Top, Text = "admin" };
        _txtPass = new TextEdit { Dock = DockStyle.Top };
        _txtPass.Properties.UseSystemPasswordChar = true;

        _lblErr = new LabelControl
        {
            Text = string.Empty,
            AutoSizeMode = LabelAutoSizeMode.None,
            Dock = DockStyle.Top,
            Height = 24,
            Tag = "text:danger"
        };
        _lblErr.Appearance.ForeColor = UiFactory.DangerRed;
        _lblErr.Appearance.Options.UseForeColor = true;

        _btnLogin = UiFactory.CreateButton(string.Empty, UiFactory.AccentTeal, 370);
        _btnLogin.Dock = DockStyle.Top;
        _btnLogin.Click += OnLoginClick;

        AcceptButton = _btnLogin;

        var (userPanel, lblUser) = WrapField(_txtUser);
        var (passPanel, lblPass) = WrapField(_txtPass);
        _lblUserCaption = lblUser;
        _lblPassCaption = lblPass;

        layout.Controls.Add(topTools, 0, 0);
        layout.Controls.Add(lblBrand, 0, 1);
        layout.Controls.Add(_lblSub, 0, 2);
        layout.Controls.Add(userPanel, 0, 3);
        layout.Controls.Add(passPanel, 0, 4);
        layout.Controls.Add(_lblErr, 0, 5);
        layout.Controls.Add(_btnLogin, 0, 6);

        Controls.Add(layout);

        ThemeManager.ThemeChanged += OnThemeChanged;
        LocalizationManager.LanguageChanged += OnLanguageChanged;
        FormClosed += (_, _) =>
        {
            ThemeManager.ThemeChanged -= OnThemeChanged;
            LocalizationManager.LanguageChanged -= OnLanguageChanged;
        };

        ApplyLanguage();
        ApplyTheme();
    }

    private static (Panel Panel, LabelControl Caption) WrapField(Control editor)
    {
        var p = new Panel { Dock = DockStyle.Top, Height = 54, Padding = new Padding(0, 4, 0, 4) };
        var lbl = UiFactory.CreateFieldLabel(string.Empty);
        lbl.Dock = DockStyle.Top;
        editor.Dock = DockStyle.Bottom;
        p.Controls.Add(editor);
        p.Controls.Add(lbl);
        return (p, lbl);
    }

    private void OnThemeChanged(AppThemeMode _) => ApplyTheme();
    private void OnLanguageChanged(AppLanguage _) => ApplyLanguage();

    private void ApplyTheme()
    {
        _btnTheme.Text = ThemeManager.CurrentMode == AppThemeMode.Dark
            ? LocalizationManager.T("theme.to_light")
            : LocalizationManager.T("theme.to_dark");
        ThemeManager.ApplyToControlTree(this);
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

        Text = LocalizationManager.T("login.form_title");
        _lblSub.Text = LocalizationManager.T("login.subtitle");
        _lblUserCaption.Text = LocalizationManager.T("login.user_lbl");
        _txtUser.Properties.NullValuePrompt = LocalizationManager.T("login.user_hint");
        _lblPassCaption.Text = LocalizationManager.T("login.pass_lbl");
        _txtPass.Properties.NullValuePrompt = LocalizationManager.T("login.pass_hint");
        _btnLogin.Text = LocalizationManager.T("login.submit");
        _btnTheme.Text = ThemeManager.CurrentMode == AppThemeMode.Dark
            ? LocalizationManager.T("theme.to_light")
            : LocalizationManager.T("theme.to_dark");

        if (_hasError)
            _lblErr.Text = LocalizationManager.T("login.error");
    }

    private void OnLoginClick(object? sender, EventArgs e)
    {
        var (expectedUser, expectedPass) = LoadAdminCredentials();
        if (TimingSafeEquals(_txtUser.Text.Trim(), expectedUser) &&
            TimingSafeEquals(_txtPass.Text, expectedPass))
        {
            AuthenticatedUser = expectedUser;
            DialogResult = DialogResult.OK;
            Close();
            return;
        }

        _hasError = true;
        _lblErr.Text = LocalizationManager.T("login.error");
        _txtPass.SelectAll();
        _txtPass.Focus();
    }

    private static bool TimingSafeEquals(string a, string b)
    {
        var ha = SHA256.HashData(Encoding.UTF8.GetBytes(a));
        var hb = SHA256.HashData(Encoding.UTF8.GetBytes(b));
        return CryptographicOperations.FixedTimeEquals(ha, hb);
    }

    private static (string User, string Pass) LoadAdminCredentials()
    {
        var u = Environment.GetEnvironmentVariable("ADMIN_USER") ?? "admin";
        var p = Environment.GetEnvironmentVariable("ADMIN_PASS") ?? "vellora2025";

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (int i = 0; i < 6 && dir is not null; i++, dir = dir.Parent)
        {
            foreach (var f in new[] { Path.Combine(dir.FullName, ".env"), Path.Combine(dir.FullName, "rentacar-site", ".env") })
            {
                if (!File.Exists(f)) continue;
                foreach (var line in File.ReadAllLines(f))
                {
                    var m = Regex.Match(line, @"^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$");
                    if (!m.Success) continue;
                    var k = m.Groups[1].Value;
                    var v = m.Groups[2].Value.Trim('"', '\'');
                    if (k == "ADMIN_USER" && !string.IsNullOrEmpty(v)) u = v;
                    else if (k == "ADMIN_PASS" && !string.IsNullOrEmpty(v)) p = v;
                }
            }
        }
        return (u, p);
    }
}
