using System.Drawing;
using System.Windows.Forms;
using DevExpress.Utils;
using DevExpress.XtraEditors;
using DevExpress.XtraEditors.Controls;
using DevExpress.XtraGrid;
using DevExpress.XtraGrid.Views.Grid;

namespace Vellora.Desktop.Theme;

/// <summary>
/// Vellora koyu teması ve standart DevExpress bileşen üretici yardımcı sınıfı.
/// </summary>
public static class UiFactory
{
    public static readonly Color BgDark = Color.FromArgb(10, 11, 15);
    public static readonly Color CardDark = Color.FromArgb(19, 21, 27);
    public static readonly Color AccentTeal = Color.FromArgb(45, 212, 191);
    public static readonly Color AccentCyan = Color.FromArgb(56, 189, 248);
    public static readonly Color DangerRed = Color.FromArgb(255, 107, 107);
    public static readonly Color TextPrimary = Color.FromArgb(245, 245, 247);
    public static readonly Color TextMuted = Color.FromArgb(161, 161, 168);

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
        view.OptionsFind.FindNullPrompt = "Tabloda ara (plaka, ad, model, kod)...";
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
            btn.Appearance.BackColor = accentColor.Value;
            btn.Appearance.ForeColor = Color.FromArgb(8, 18, 16);
            btn.Appearance.Options.UseBackColor = true;
            btn.Appearance.Options.UseForeColor = true;
        }
        return btn;
    }

    public static LabelControl CreateFieldLabel(string text)
    {
        var lbl = new LabelControl { Text = text };
        lbl.Appearance.ForeColor = TextMuted;
        lbl.Appearance.Font = new Font("Segoe UI", 9f);
        lbl.Appearance.Options.UseForeColor = true;
        lbl.Appearance.Options.UseFont = true;
        return lbl;
    }

    public static (PanelControl Card, LabelControl ValueLabel) CreateKpiCard(string title, string initialValue)
    {
        var card = new PanelControl
        {
            BorderStyle = BorderStyles.Simple,
            Padding = new Padding(14, 10, 14, 10),
            Height = 86,
            Dock = DockStyle.Fill,
            Margin = new Padding(6)
        };
        card.Appearance.BackColor = CardDark;
        card.Appearance.Options.UseBackColor = true;

        var lblTitle = new LabelControl
        {
            Text = title,
            Dock = DockStyle.Top,
            AutoSizeMode = LabelAutoSizeMode.None,
            Height = 22
        };
        lblTitle.Appearance.ForeColor = TextMuted;
        lblTitle.Appearance.Font = new Font("Segoe UI", 9f);
        lblTitle.Appearance.Options.UseForeColor = true;
        lblTitle.Appearance.Options.UseFont = true;

        var lblVal = new LabelControl
        {
            Text = initialValue,
            Dock = DockStyle.Fill,
            AutoSizeMode = LabelAutoSizeMode.None
        };
        lblVal.Appearance.ForeColor = AccentTeal;
        lblVal.Appearance.Font = new Font("Segoe UI", 18f, FontStyle.Bold);
        lblVal.Appearance.TextOptions.VAlignment = VertAlignment.Center;
        lblVal.Appearance.Options.UseForeColor = true;
        lblVal.Appearance.Options.UseFont = true;
        lblVal.Appearance.Options.UseTextOptions = true;

        card.Controls.Add(lblVal);
        card.Controls.Add(lblTitle);
        return (card, lblVal);
    }

    public static void ExportGridToExcel(GridControl grid, string defaultFileName)
    {
        using var sfd = new SaveFileDialog
        {
            Filter = "Excel Dosyası (*.xlsx)|*.xlsx|PDF Dosyası (*.pdf)|*.pdf",
            FileName = defaultFileName
        };
        if (sfd.ShowDialog() != DialogResult.OK) return;

        if (sfd.FileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            grid.ExportToPdf(sfd.FileName);
        else
            grid.ExportToXlsx(sfd.FileName);

        XtraMessageBox.Show($"Rapor dışa aktarıldı:\n{sfd.FileName}", "Dışa Aktarma Başarılı", MessageBoxButtons.OK, MessageBoxIcon.Information);
    }
}
