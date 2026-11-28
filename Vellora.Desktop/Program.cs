using System.Drawing;
using System.Windows.Forms;
using DevExpress.LookAndFeel;
using DevExpress.Skins;
using Vellora.Core.AI;
using Vellora.Core.Data;
using Vellora.Core.Services;
using Vellora.Desktop.Forms;

namespace Vellora.Desktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();

        // DevExpress koyu tema (tüm 22.x / 23.x / 24.x / 25.x sürümleriyle uyumlu)
        SkinManager.EnableFormSkins();
        try
        {
            UserLookAndFeel.Default.SetSkinStyle("Office 2019 Black");
        }
        catch
        {
            // Yedek varsayılan tema
        }

        try
        {
            var database = new VelloraDatabase();
            var rentalService = new RentalService(database);
            var aiService = new ResilientAiAssistantService();

            using var login = new LoginForm();
            if (login.ShowDialog() != DialogResult.OK)
                return;

            Application.Run(new MainForm(database, rentalService, aiService, login.AuthenticatedUser));
        }
        catch (Exception ex)
        {
            DevExpress.XtraEditors.XtraMessageBox.Show(
                $"Uygulama başlatılırken beklenmeyen bir hata oluştu:\n{ex.Message}",
                "Vellora Hata",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }
}
