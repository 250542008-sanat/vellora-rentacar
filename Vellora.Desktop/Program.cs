using System.Windows.Forms;
using DevExpress.Skins;
using Vellora.Core.AI;
using Vellora.Core.Data;
using Vellora.Core.Services;
using Vellora.Desktop.Forms;
using Vellora.Desktop.Theme;

namespace Vellora.Desktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();

        SkinManager.EnableFormSkins();

        var prefs = AppPreferences.Load();
        LocalizationManager.SetLanguage(LocalizationManager.FromCode(prefs.Language), persist: false);
        ThemeManager.Apply(
            string.Equals(prefs.Theme, "light", StringComparison.OrdinalIgnoreCase)
                ? AppThemeMode.Light
                : AppThemeMode.Dark,
            persist: false);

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
                $"{LocalizationManager.T("err.system_msg").Replace("{0}", ex.Message)}",
                LocalizationManager.T("err.system_title"),
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
        finally
        {
            VehicleImageCache.Clear();
        }
    }
}
