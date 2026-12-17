using System.Drawing;
using System.Windows.Forms;
using DevExpress.LookAndFeel;
using DevExpress.XtraEditors;

namespace Vellora.Desktop.Theme;

public enum AppThemeMode
{
    Dark,
    Light
}

public sealed record ThemePalette(
    Color Bg,
    Color Card,
    Color AccentTeal,
    Color AccentCyan,
    Color DangerRed,
    Color TextPrimary,
    Color TextMuted,
    Color ButtonAccentFg,
    Color PictureBg
);

/// <summary>
/// DevExpress tema (Office 2019 Black / Office 2019 Colorful) ve özel renk paletini yönetir.
/// </summary>
public static class ThemeManager
{
    public static readonly ThemePalette DarkPalette = new(
        Bg: Color.FromArgb(10, 11, 15),
        Card: Color.FromArgb(19, 21, 27),
        AccentTeal: Color.FromArgb(45, 212, 191),
        AccentCyan: Color.FromArgb(56, 189, 248),
        DangerRed: Color.FromArgb(255, 107, 107),
        TextPrimary: Color.FromArgb(245, 245, 247),
        TextMuted: Color.FromArgb(161, 161, 168),
        ButtonAccentFg: Color.FromArgb(8, 18, 16),
        PictureBg: Color.FromArgb(15, 17, 23));

    public static readonly ThemePalette LightPalette = new(
        Bg: Color.FromArgb(244, 246, 250),
        Card: Color.FromArgb(255, 255, 255),
        AccentTeal: Color.FromArgb(13, 148, 136),
        AccentCyan: Color.FromArgb(2, 132, 199),
        DangerRed: Color.FromArgb(220, 38, 38),
        TextPrimary: Color.FromArgb(24, 28, 36),
        TextMuted: Color.FromArgb(94, 104, 120),
        ButtonAccentFg: Color.FromArgb(255, 255, 255),
        PictureBg: Color.FromArgb(236, 240, 246));

    public static AppThemeMode CurrentMode { get; private set; } = AppThemeMode.Dark;
    public static ThemePalette Current => CurrentMode == AppThemeMode.Light ? LightPalette : DarkPalette;

    public static event Action<AppThemeMode>? ThemeChanged;

    public static void Apply(AppThemeMode mode, bool persist = true)
    {
        CurrentMode = mode;
        ApplyDevExpressSkin(mode);

        if (persist)
        {
            var prefs = AppPreferences.Load();
            prefs.Theme = mode == AppThemeMode.Light ? "light" : "dark";
            AppPreferences.Save(prefs);
        }

        ThemeChanged?.Invoke(mode);
    }

    public static void Toggle() =>
        Apply(CurrentMode == AppThemeMode.Dark ? AppThemeMode.Light : AppThemeMode.Dark);

    private static void ApplyDevExpressSkin(AppThemeMode mode)
    {
        var candidates = mode == AppThemeMode.Light
            ? new[] { "Office 2019 Colorful", "The Bezier", "Basic" }
            : new[] { "Office 2019 Black", "The Bezier", "Basic" };

        foreach (var skin in candidates)
        {
            try
            {
                UserLookAndFeel.Default.SetSkinStyle(skin);
                return;
            }
            catch
            {
                // Sonraki yedek DevExpress temasını dene
            }
        }
    }

    public static void ApplyToControlTree(Control root)
    {
        ApplyControlStyle(root);
        root.Invalidate(true);
        root.Update();
    }

    private static void ApplyControlStyle(Control ctrl)
    {
        var tag = ctrl.Tag as string;

        switch (tag)
        {
            case "surface:bg":
                if (ctrl is XtraForm xf)
                {
                    xf.Appearance.BackColor = Current.Bg;
                    xf.Appearance.Options.UseBackColor = true;
                }
                else if (ctrl is PanelControl pcBg)
                {
                    pcBg.Appearance.BackColor = Current.Bg;
                    pcBg.Appearance.Options.UseBackColor = true;
                }
                else
                {
                    ctrl.BackColor = Current.Bg;
                }
                break;

            case "surface:card":
                if (ctrl is PanelControl pcCard)
                {
                    pcCard.Appearance.BackColor = Current.Card;
                    pcCard.Appearance.Options.UseBackColor = true;
                }
                else
                {
                    ctrl.BackColor = Current.Card;
                }
                break;

            case "text:primary":
                if (ctrl is LabelControl lPrim)
                {
                    lPrim.Appearance.ForeColor = Current.TextPrimary;
                    lPrim.Appearance.Options.UseForeColor = true;
                }
                break;

            case "text:muted":
                if (ctrl is LabelControl lMut)
                {
                    lMut.Appearance.ForeColor = Current.TextMuted;
                    lMut.Appearance.Options.UseForeColor = true;
                }
                break;

            case "text:accent":
                if (ctrl is LabelControl lAcc)
                {
                    lAcc.Appearance.ForeColor = Current.AccentTeal;
                    lAcc.Appearance.Options.UseForeColor = true;
                }
                break;

            case "text:cyan":
                if (ctrl is LabelControl lCyn)
                {
                    lCyn.Appearance.ForeColor = Current.AccentCyan;
                    lCyn.Appearance.Options.UseForeColor = true;
                }
                break;

            case "text:danger":
                if (ctrl is LabelControl lDng)
                {
                    lDng.Appearance.ForeColor = Current.DangerRed;
                    lDng.Appearance.Options.UseForeColor = true;
                }
                break;

            case "btn:accent":
                if (ctrl is SimpleButton btnAcc)
                {
                    btnAcc.Appearance.BackColor = Current.AccentTeal;
                    btnAcc.Appearance.ForeColor = Current.ButtonAccentFg;
                    btnAcc.Appearance.Options.UseBackColor = true;
                    btnAcc.Appearance.Options.UseForeColor = true;
                }
                break;

            case "btn:danger":
                if (ctrl is SimpleButton btnDng)
                {
                    btnDng.Appearance.BackColor = Current.DangerRed;
                    btnDng.Appearance.ForeColor = Color.White;
                    btnDng.Appearance.Options.UseBackColor = true;
                    btnDng.Appearance.Options.UseForeColor = true;
                }
                break;

            case "pic:car":
                if (ctrl is PictureEdit pic)
                {
                    pic.Properties.Appearance.BackColor = Current.PictureBg;
                    pic.Properties.Appearance.Options.UseBackColor = true;
                    pic.Properties.Appearance.ForeColor = Current.TextMuted;
                    pic.Properties.Appearance.Options.UseForeColor = true;
                }
                break;

            default:
                if (ctrl is SplitContainer sc)
                {
                    sc.BackColor = Current.Bg;
                    sc.Panel1.BackColor = Color.Transparent;
                    sc.Panel2.BackColor = Color.Transparent;
                }
                else if (ctrl is TableLayoutPanel or FlowLayoutPanel or Panel)
                {
                    ctrl.BackColor = Color.Transparent;
                }
                break;
        }

        foreach (Control child in ctrl.Controls)
            ApplyControlStyle(child);
    }
}
