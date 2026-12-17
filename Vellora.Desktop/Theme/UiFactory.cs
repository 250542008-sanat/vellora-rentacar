using System.Drawing;
using System.Windows.Forms;
using DevExpress.Utils;
using DevExpress.XtraEditors;
using DevExpress.XtraEditors.Controls;
using DevExpress.XtraGrid;
using DevExpress.XtraGrid.Views.Grid;

namespace Vellora.Desktop.Theme;

/// <summary>
/// Vellora dinamik tema paleti ve standart DevExpress bileşen üretici yardımcı sınıfı.
/// </summary>
public static class UiFactory
{
    public static Color BgDark => ThemeManager.Current.Bg;
    public static Color CardDark => ThemeManager.Current.Card;
    public static Color AccentTeal => ThemeManager.Current.AccentTeal;
    public static Color AccentCyan => ThemeManager.Current.AccentCyan;
    public static Color DangerRed => ThemeManager.Current.DangerRed;
    public static Color TextPrimary => ThemeManager.Current.TextPrimary;
    public static Color TextMuted => ThemeManager.Current.TextMuted;

    public static (GridControl Grid, GridView View) CreateGrid(bool showFindPanel = true)
    {
        var grid = new GridControl { Dock = DockStyle.Fill };
        var view = new GridView(grid);
        grid.MainView = view;
        grid.ViewCollection.Add(view);

        view.OptionsBehavior.Editable = false;
        view.OptionsBehavior.ReadOnly = true;
        view.OptionsView.ShowGroupPanel = false;
        view.OptionsView.EnableAppearanceEvenRow = true;
        view.OptionsView.ColumnAutoWidth = true;
        view.OptionsSelection.EnableAppearanceFocusedCell = false;
        view.OptionsFind.AlwaysVisible = showFindPanel;
        view.OptionsFind.FindNullPrompt = LocalizationManager.T("grid.search_prompt");
        return (grid, view);
    }

    public static SimpleButton CreateButton(string text, Color? accentColor = null, int width = 150)
    {
        var btn = new SimpleButton
        {
            Text = text,
            Width = width,
            Height = 36,
            Cursor = Cursors.Hand
        };
        btn.Appearance.Font = new Font("Segoe UI Semibold", 9.5f);
        if (accentColor.HasValue)
        {
            bool isDanger = accentColor.Value.R > 200 && accentColor.Value.G < 150;
            btn.Tag = isDanger ? "btn:danger" : "btn:accent";
            btn.Appearance.BackColor = accentColor.Value;
            btn.Appearance.ForeColor = isDanger ? Color.White : ThemeManager.Current.ButtonAccentFg;
            btn.Appearance.Options.UseBackColor = true;
            btn.Appearance.Options.UseForeColor = true;
        }
        return btn;
    }

    public static LabelControl CreateFieldLabel(string text)
    {
        var lbl = new LabelControl { Text = text, Tag = "text:muted" };
        lbl.Appearance.ForeColor = TextMuted;
        lbl.Appearance.Font = new Font("Segoe UI", 9f);
        lbl.Appearance.Options.UseForeColor = true;
        lbl.Appearance.Options.UseFont = true;
        return lbl;
    }

    public static PictureEdit CreateVehiclePictureBox(int width, int height)
    {
        var pic = new PictureEdit
        {
            Width = width,
            Height = height,
            BorderStyle = BorderStyles.Simple,
            Tag = "pic:car"
        };
        pic.Properties.SizeMode = PictureSizeMode.Zoom;
        pic.Properties.ReadOnly = true;
        pic.Properties.ShowMenu = false;
        pic.Properties.AllowFocused = false;
        pic.Properties.NullText = LocalizationManager.T("veh.photo_empty");
        pic.Properties.Appearance.BackColor = ThemeManager.Current.PictureBg;
        pic.Properties.Appearance.ForeColor = TextMuted;
        pic.Properties.Appearance.Options.UseBackColor = true;
        pic.Properties.Appearance.Options.UseForeColor = true;
        return pic;
    }

    public static (PanelControl Card, LabelControl TitleLabel, LabelControl ValueLabel) CreateKpiCard(string title, string initialValue)
    {
        var card = new PanelControl
        {
            BorderStyle = BorderStyles.Simple,
            Padding = new Padding(14, 10, 14, 10),
            Height = 86,
            Dock = DockStyle.Fill,
            Margin = new Padding(6),
            Tag = "surface:card"
        };
        card.Appearance.BackColor = CardDark;
        card.Appearance.Options.UseBackColor = true;

        var lblTitle = new LabelControl
        {
            Text = title,
            Dock = DockStyle.Top,
            AutoSizeMode = LabelAutoSizeMode.None,
            Height = 22,
            Tag = "text:muted"
        };
        lblTitle.Appearance.ForeColor = TextMuted;
        lblTitle.Appearance.Font = new Font("Segoe UI", 9f);
        lblTitle.Appearance.Options.UseForeColor = true;
        lblTitle.Appearance.Options.UseFont = true;

        var lblVal = new LabelControl
        {
            Text = initialValue,
            Dock = DockStyle.Fill,
            AutoSizeMode = LabelAutoSizeMode.None,
            Tag = "text:accent"
        };
        lblVal.Appearance.ForeColor = AccentTeal;
        lblVal.Appearance.Font = new Font("Segoe UI", 18f, FontStyle.Bold);
        lblVal.Appearance.TextOptions.VAlignment = VertAlignment.Center;
        lblVal.Appearance.Options.UseForeColor = true;
        lblVal.Appearance.Options.UseFont = true;
        lblVal.Appearance.Options.UseTextOptions = true;

        card.Controls.Add(lblVal);
        card.Controls.Add(lblTitle);
        return (card, lblTitle, lblVal);
    }

    public static void ExportGridToExcel(GridControl grid, string defaultFileName)
    {
        using var sfd = new SaveFileDialog
        {
            Filter = LocalizationManager.T("export.filter"),
            FileName = defaultFileName
        };
        if (sfd.ShowDialog() != DialogResult.OK) return;

        if (sfd.FileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            grid.ExportToPdf(sfd.FileName);
        else
            grid.ExportToXlsx(sfd.FileName);

        XtraMessageBox.Show(
            string.Format(LocalizationManager.T("export.done"), sfd.FileName),
            LocalizationManager.T("export.title"),
            MessageBoxButtons.OK,
            MessageBoxIcon.Information);
    }
}
