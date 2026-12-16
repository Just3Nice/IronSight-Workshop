using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new WorkshopWindow());
    }
}

internal sealed class WorkshopWindow : Form
{
    private const string Host = "workshop105.test";
    private readonly WebView2 view = new() { Dock = DockStyle.Fill };
    private bool ready;

    public WorkshopWindow()
    {
        Text = "IronSight Workshop 105 - Test";
        Width = 1440;
        Height = 900;
        MinimumSize = new Size(800, 600);
        Controls.Add(view);
        Shown += async (_, _) => await StartAsync();
        FormClosing += (_, e) =>
        {
            if (ready && e.CloseReason == CloseReason.UserClosing &&
                MessageBox.Show(this, "Save your project before closing. Close Workshop?",
                    Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes)
                e.Cancel = true;
        };
    }

    private static bool Local(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        uri.Scheme == "https" && uri.Host == Host && uri.IsDefaultPort;

    private async Task StartAsync()
    {
        try
        {
            var folder = Path.Combine(AppContext.BaseDirectory, "content");
            if (!File.Exists(Path.Combine(folder, "Workshop_104.html")))
                throw new FileNotFoundException("Editor content is missing. Run Build-Workshop105.ps1.");
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "IronSightWorkshop", "105-test", "WebView2");
            Directory.CreateDirectory(profile);
            var env = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDevToolsEnabled = true;
            core.SetVirtualHostNameToFolderMapping(Host, folder, CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (_, e) => { if (!Local(e.Uri)) e.Cancel = true; };
            core.NewWindowRequested += (_, e) => { e.Handled = true; };
            core.PermissionRequested += (_, e) => { e.State = CoreWebView2PermissionState.Deny; };
            core.NavigationCompleted += (_, e) =>
            {
                if (!e.IsSuccess)
                    MessageBox.Show(this, "Editor navigation failed: " + e.WebErrorStatus, Text);
                else ready = true;
            };
            core.Navigate("https://" + Host + "/Workshop_104.html");
        }
        catch (Exception ex)
        {
            if (IsDisposed) return;
            MessageBox.Show(this, "Could not open Workshop 105. Ensure Microsoft Edge WebView2 Runtime is installed.\n\n" +
                ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
