using System.Drawing;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using DevExpress.Utils;
using DevExpress.XtraEditors;
using Vellora.Desktop.Theme;

namespace Vellora.Desktop.Forms;

/// <summary>
/// DevExpress XtraForm tabanlı yönetici giriş ekranı.
/// </summary>
public sealed class LoginForm : XtraForm
{
    private readonly TextEdit _txtUser;
    private readonly TextEdit _txtPass;
    private readonly LabelControl _lblErr;

    public string AuthenticatedUser { get; private set; } = string.Empty;

    public LoginForm()
    {
        Text = "Vellora Rent A Car · Yönetici Girişi";
        Size = new Size(430, 355);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        Appearance.BackColor = UiFactory.BgDark;
        Appearance.Options.UseBackColor = true;

        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(28, 22, 28, 22),
            ColumnCount = 1,
            RowCount = 7
        };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100f));

        var lblBrand = new LabelControl
        {
            Text = "VELLORA RENT A CAR",
            AutoSizeMode = LabelAutoSizeMode.None,
            Dock = DockStyle.Top,
            Height = 32
        };
        lblBrand.Appearance.ForeColor = UiFactory.AccentTeal;
        lblBrand.Appearance.Font = new Font("Segoe UI", 15f, FontStyle.Bold);
        lblBrand.Appearance.TextOptions.HAlignment = HorzAlignment.Center;
        lblBrand.Appearance.Options.UseForeColor = true;
        lblBrand.Appearance.Options.UseFont = true;
        lblBrand.Appearance.Options.UseTextOptions = true;

        var lblSub = new LabelControl
        {
            Text = "Yolun tadını çıkarın · Masaüstü Yönetim Otomasyonu",
            AutoSizeMode = LabelAutoSizeMode.None,
            Dock = DockStyle.Top,
            Height = 24
        };
        lblSub.Appearance.ForeColor = UiFactory.TextMuted;
        lblSub.Appearance.TextOptions.HAlignment = HorzAlignment.Center;
        lblSub.Appearance.Options.UseForeColor = true;
        lblSub.Appearance.Options.UseTextOptions = true;

        _txtUser = new TextEdit { Dock = DockStyle.Top, Text = "admin" };
        _txtUser.Properties.NullValuePrompt = "Kullanıcı adı";

        _txtPass = new TextEdit { Dock = DockStyle.Top };
        _txtPass.Properties.UseSystemPasswordChar = true;
        _txtPass.Properties.NullValuePrompt = "Şifre (varsayılan: vellora2025)";

        _lblErr = new LabelControl
        {
            Text = string.Empty,
            AutoSizeMode = LabelAutoSizeMode.None,
            Dock = DockStyle.Top,
            Height = 24
        };
        _lblErr.Appearance.ForeColor = UiFactory.DangerRed;
        _lblErr.Appearance.Options.UseForeColor = true;

        var btnLogin = UiFactory.CreateButton("Yönetim Paneline Giriş Yap", UiFactory.AccentTeal, 360);
        btnLogin.Dock = DockStyle.Top;
        btnLogin.Click += OnLoginClick;

        AcceptButton = btnLogin;

        var userPanel = WrapField("Kullanıcı Adı", _txtUser);
        var passPanel = WrapField("Şifre", _txtPass);

        layout.Controls.Add(lblBrand, 0, 0);
        layout.Controls.Add(lblSub, 0, 1);
        layout.Controls.Add(userPanel, 0, 2);
        layout.Controls.Add(passPanel, 0, 3);
        layout.Controls.Add(_lblErr, 0, 4);
        layout.Controls.Add(btnLogin, 0, 5);

        Controls.Add(layout);
    }

    private static Panel WrapField(string caption, Control editor)
    {
        var p = new Panel { Dock = DockStyle.Top, Height = 54, Padding = new Padding(0, 4, 0, 4) };
        var lbl = UiFactory.CreateFieldLabel(caption);
        lbl.Dock = DockStyle.Top;
        editor.Dock = DockStyle.Bottom;
        p.Controls.Add(editor);
        p.Controls.Add(lbl);
        return p;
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

        _lblErr.Text = "Kullanıcı adı veya şifre hatalı.";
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
