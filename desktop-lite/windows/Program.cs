using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ChugcLite
{
    internal static class Program
    {
        public const string Product = "CHUGC Study Portal Lite";
        public const string Version = "1.0.0-beta.2";
        // WebView2 maps this host to the bundled directory, not to the internet.
        // This existing public origin also keeps feedback CORS narrowly scoped.
        public const string Host = "chugc.cc.cd";
        public const string Origin = "https://chugc.cc.cd/";
        public const string Feedback = "https://cciwbmtmlrlgpgewiaqk.supabase.co/functions/v1/study-feedback/submit";

        public static bool IsInternal(string text) => Uri.TryCreate(text, UriKind.Absolute, out var uri)
            && uri.Scheme == "https" && uri.Host == Host && uri.Port == 443 && string.IsNullOrEmpty(uri.UserInfo);

        public static bool IsFeedbackRequest(string text, string method, bool offline) => !offline
            && text == Feedback && (method == "POST" || method == "OPTIONS");

        public static bool IsExternal(string text)
        {
            if (string.IsNullOrWhiteSpace(text) || text.Any(char.IsControl) || text.IndexOf('\\') >= 0
                || text.IndexOf("%0a", StringComparison.OrdinalIgnoreCase) >= 0 || text.IndexOf("%0d", StringComparison.OrdinalIgnoreCase) >= 0
                || !Uri.TryCreate(text, UriKind.Absolute, out var uri)) return false;
            if (uri.Scheme == "http" || uri.Scheme == "https")
                return string.IsNullOrEmpty(uri.UserInfo) && !string.IsNullOrEmpty(uri.Host) && !uri.IsLoopback;
            // .NET Framework parses mailto:a@example.org's local part as UserInfo
            // and gives it an empty AbsolutePath. It is an address, not HTTP auth.
            string address = text.Substring(text.IndexOf(':') + 1).Split('?')[0];
            return (uri.Scheme == "mailto" || uri.Scheme == "tel") && address.Length > 0 && !address.StartsWith("//", StringComparison.Ordinal);
        }

        public static void OpenExternal(string text)
        {
            if (!IsExternal(text)) return;
            try { Process.Start(new ProcessStartInfo(new Uri(text).AbsoluteUri) { UseShellExecute = true }); }
            catch { /* An unavailable default browser must not load its page inside the app. */ }
        }

        static void PolicyTest()
        {
            foreach (var method in new[] { "POST", "OPTIONS" })
            {
                if (!IsFeedbackRequest(Feedback, method, false) || IsFeedbackRequest(Feedback, method, true))
                    throw new Exception("Feedback network mode isolation failed");
            }
            foreach (var method in new[] { "GET", "PUT", "DELETE", "post" })
                if (IsFeedbackRequest(Feedback, method, false)) throw new Exception("Unsafe feedback method: " + method);
            foreach (var url in new[] { Feedback + "?x=1", Feedback + "/", Feedback + "#x", Feedback.Replace("https:", "http:"),
                Feedback.Replace(".co/", ".co.evil.example/"), Feedback.Replace("/study-feedback/", "/feedback/"),
                Feedback.Replace("https://", "https://user:pass@") })
                if (IsFeedbackRequest(url, "POST", false)) throw new Exception("Unsafe feedback endpoint: " + url);
            foreach (var url in new[] { Origin, Origin + "tracker.html#x", Origin + "routine.html?x=1#science" })
                if (!IsInternal(url)) throw new Exception("Expected internal URL: " + url);
            foreach (var url in new[] { "https://chugc.cc.cd.evil.example/", "http://chugc.cc.cd/", "https://chugc.cc.cd:444/", "https://u:p@chugc.cc.cd/", "file:///C:/Windows/win.ini", "javascript:alert(1)" })
                if (IsInternal(url)) throw new Exception("Unexpected internal URL: " + url);
            foreach (var url in new[] { "https://youtube.com/", "http://example.org/", "mailto:a@example.org", "tel:+880123" })
                if (!IsExternal(url)) throw new Exception("Expected browser URL: " + url);
            foreach (var url in new[] { "file:///C:/Windows/win.ini", "javascript:alert(1)", "data:text/html,hi", "https://u:p@example.org/", "http://127.0.0.1:9999/", "mailto:a@example.org%0aBcc:x@example.org" })
                if (IsExternal(url)) throw new Exception("Unsafe external URL: " + url);
        }

        public static string? Argument(string[] args, string name)
        {
            int index = Array.IndexOf(args, name);
            if (index < 0) return null;
            if (index + 1 >= args.Length || args[index + 1].StartsWith("--", StringComparison.Ordinal)) throw new ArgumentException("Missing value for " + name);
            return Path.GetFullPath(args[index + 1]);
        }

        [STAThread]
        static void Main(string[] args)
        {
            bool smoke = args.Contains("--smoke") || args.Contains("--policy-test");
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try
            {
                PolicyTest();
                if (args.Contains("--policy-test")) return;
                using (var form = new AppWindow(args)) Application.Run(form);
            }
            catch (Exception e)
            {
                Environment.ExitCode = 1;
                if (smoke) Console.Error.WriteLine(e);
                else MessageBox.Show(e.Message, Product, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    internal sealed class SmokeCheck
    {
        public SmokeCheck() { }
        public string page { get; set; } = "";
        public string name { get; set; } = "";
        public string check { get; set; } = "";
        public string setup { get; set; } = "";
    }

    internal sealed class AppWindow : Form
    {
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };
        readonly bool smoke;
        readonly bool verifyPersistence;
        readonly string userData;
        readonly string? report;
        readonly List<string> passed = new List<string>();
        readonly JavaScriptSerializer json = new JavaScriptSerializer();
        readonly Timer timeout = new Timer { Interval = 120000 };
        SmokeCheck[] checks = new SmokeCheck[0];
        int stage;
        bool checking;

        public AppWindow(string[] args)
        {
            smoke = args.Contains("--smoke");
            verifyPersistence = smoke && args.Contains("--verify-persistence");
            report = smoke ? Program.Argument(args, "--smoke-report") : null;
            userData = smoke ? (Program.Argument(args, "--smoke-profile") ?? Path.Combine(Path.GetTempPath(), "chugc-lite-test-" + Guid.NewGuid()))
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CHUGCStudyPortalLite");
            if (!File.Exists(Path.Combine(AppContext.BaseDirectory, "site", "index.html")))
                throw new Exception("Bundled site not found. Extract the ENTIRE ZIP before running the app.");
            Text = Program.Product;
            Width = 1200; Height = 800; MinimumSize = new Size(320, 480);
            Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            var menu = new MenuStrip();
            var nav = new ToolStripMenuItem("নেভিগেশন");
            nav.DropDownItems.Add("হোম", null, (_, __) => web.CoreWebView2?.Navigate(Program.Origin + "index.html"));
            nav.DropDownItems.Add("পেছনে", null, (_, __) => { if (web.CanGoBack) web.GoBack(); });
            nav.DropDownItems.Add("সামনে", null, (_, __) => { if (web.CanGoForward) web.GoForward(); });
            nav.DropDownItems.Add("রিলোড", null, (_, __) => { if (web.CoreWebView2 != null) web.Reload(); });
            nav.DropDownItems.Add("অনলাইন সাইট খুলুন", null, (_, __) => { if (!smoke) Program.OpenExternal(Program.Origin); });
            menu.Items.Add(nav); Controls.Add(web); Controls.Add(menu); MainMenuStrip = menu;
            Shown += async (_, __) => await StartAsync();
            FormClosed += (_, __) => { timeout.Stop(); timeout.Dispose(); web.Dispose(); };
        }

        async Task StartAsync()
        {
            try
            {
                // A shared, system-managed Evergreen WebView2 is required. Never install
                // a private browser/runtime, request admin access or add a native bridge.
                var environment = await CoreWebView2Environment.CreateAsync(null, userData);
                await web.EnsureCoreWebView2Async(environment);
                var core = web.CoreWebView2;
                core.SetVirtualHostNameToFolderMapping(Program.Host, Path.Combine(AppContext.BaseDirectory, "site"), CoreWebView2HostResourceAccessKind.DenyCors);
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
                core.FrameNavigationStarting += (_, e) => { if (!Program.IsInternal(e.Uri)) e.Cancel = true; };
                core.NavigationStarting += (_, e) =>
                {
                    if (Program.IsInternal(e.Uri)) return;
                    e.Cancel = true;
                    if (!smoke && e.IsUserInitiated) Program.OpenExternal(e.Uri);
                };
                core.NewWindowRequested += (_, e) =>
                {
                    e.Handled = true;
                    if (Program.IsInternal(e.Uri)) core.Navigate(e.Uri);
                    else if (!smoke && e.IsUserInitiated) Program.OpenExternal(e.Uri);
                };
                // No third-party scripts/subresources. Only the existing public feedback
                // submission endpoint is network-enabled, and not even that in smoke mode.
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                core.WebResourceRequested += (_, e) =>
                {
                    if (Program.IsInternal(e.Request.Uri)) return;
                    if (Program.IsFeedbackRequest(e.Request.Uri, e.Request.Method, smoke)) return;
                    e.Response = environment.CreateWebResourceResponse(new MemoryStream(), 403, "External renderer request blocked", "Content-Type: text/plain\r\nCache-Control: no-store");
                };
                core.DownloadStarting += (_, e) =>
                {
                    // The generated question-bank CSV is the only in-app download.
                    string uri = e.DownloadOperation.Uri;
                    if (smoke || !uri.StartsWith("blob:" + Program.Origin, StringComparison.OrdinalIgnoreCase)
                        || !e.DownloadOperation.MimeType.StartsWith("text/csv", StringComparison.OrdinalIgnoreCase)) e.Cancel = true;
                };
                if (smoke)
                {
                    checks = json.Deserialize<SmokeCheck[]>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "smoke-checks.json")));
                    if (checks.Length < 8) throw new Exception("Offline smoke checks missing");
                    timeout.Tick += (_, __) => Fail(new TimeoutException("Offline smoke test timed out"));
                    timeout.Start();
                    core.NavigationCompleted += async (_, e) =>
                    {
                        if (checking) return;
                        checking = true;
                        try
                        {
                            if (!e.IsSuccess) throw new Exception("Bundled navigation failed: " + e.WebErrorStatus);
                            await Task.Delay(150);
                            string expression = stage == 0 && verifyPersistence
                                ? "localStorage.getItem('hsc2027:physics:0') === '1' && localStorage.getItem('site:theme') === 'dark'"
                                : checks[stage].check;
                            if (!string.IsNullOrEmpty(checks[stage].setup))
                            {
                                if (checks[stage].setup != "feedback-smoke.js") throw new Exception("Unknown smoke fixture");
                                await core.ExecuteScriptAsync(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, checks[stage].setup)));
                            }
                            string result = await core.ExecuteScriptAsync(expression);
                            for (int attempt = 0; result == "false" && !string.IsNullOrEmpty(checks[stage].setup) && attempt < 240; attempt++)
                            {
                                await Task.Delay(50);
                                result = await core.ExecuteScriptAsync(expression);
                            }
                            if (result != "true") throw new Exception(checks[stage].name + " failed: " + result);
                            passed.Add(checks[stage].name);
                            if (++stage == checks.Length)
                            {
                                // Allow the engine to flush localStorage before a second
                                // process verifies the same isolated test profile.
                                await Task.Delay(1200);
                                WriteReport(true, null);
                                Environment.ExitCode = 0; Close();
                            }
                            else { checking = false; core.Navigate(Program.Origin + checks[stage].page); }
                        }
                        catch (Exception ex) { Fail(ex); }
                    };
                }
                core.Navigate(Program.Origin + "index.html");
            }
            catch (Exception ex)
            {
                if (smoke) Fail(ex);
                else
                {
                    MessageBox.Show("অ্যাপটি চালু করা যায়নি। Microsoft Edge WebView2 Runtime ও .NET Framework 4.8+ প্রয়োজন। ZIP-এর সব ফাইল extract করো।\n\n" + ex.Message,
                        Program.Product, MessageBoxButtons.OK, MessageBoxIcon.Error);
                    Environment.ExitCode = 1; Close();
                }
            }
        }

        void WriteReport(bool success, string? error)
        {
            if (report == null) return;
            File.WriteAllText(report, json.Serialize(new
            {
                schemaVersion = 1, platform = "windows", productName = Program.Product, version = Program.Version,
                success, offlineRenderer = true, persistenceAfterRestart = verifyPersistence,
                policyTestsPassed = true, framework = ".NET Framework 4.8", architecture = "x64",
                engine = "Microsoft Edge WebView2 " + web.CoreWebView2?.Environment.BrowserVersionString,
                checks = passed.ToArray(), error
            }) + "\n");
        }
        void Fail(Exception ex)
        {
            Console.Error.WriteLine(ex);
            try { WriteReport(false, ex.ToString()); } catch { }
            Environment.ExitCode = 1; Close();
        }
    }
}
