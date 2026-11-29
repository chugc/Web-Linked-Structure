using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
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
        public const string Version = "1.0.0-beta.5";
        // WebView2 maps this host to the local site directory, preserving existing localStorage.
        public const string Host = "chugc.cc.cd";
        public const string Origin = "https://chugc.cc.cd/";
        // chugc.bond is canonical; the previous host stays acceptable so an older
        // build still syncs after the old address starts redirecting.
        public const string UpdateOrigin = "https://chugc.bond/";
        public static readonly string[] UpdateFallbackOrigins = { "https://web.chugc.workers.dev/" };
        public const string Feedback = "https://cciwbmtmlrlgpgewiaqk.supabase.co/functions/v1/study-feedback/submit";

        // The site synchroniser may only read from an origin we publish ourselves.
        public static bool IsAcceptedOrigin(string text) =>
            Uri.TryCreate(text, UriKind.Absolute, out var uri)
            && uri.Scheme == "https"
            && new[] { UpdateOrigin }.Concat(UpdateFallbackOrigins).Any(o =>
                   string.Equals(uri.GetLeftPart(UriPartial.Authority) + "/", o, StringComparison.Ordinal));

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
            foreach (var url in new[] { UpdateOrigin, "https://youtube.com/", "http://example.org/", "mailto:a@example.org", "tel:+880123" })
                if (!IsExternal(url)) throw new Exception("Expected browser URL: " + url);
            foreach (var url in new[] { "file:///C:/Windows/win.ini", "javascript:alert(1)", "data:text/html,hi", "https://u:p@example.org/", "http://127.0.0.1:9999/", "mailto:a@example.org%0aBcc:x@example.org" })
                if (IsExternal(url)) throw new Exception("Unsafe external URL: " + url);
            foreach (var rel in new[] { "index.html", "assets/style.css", "assets/fonts/OFL-noto-sans-bengali.txt" })
                if (!SiteUpdater.IsSafeRelativePath(rel)) throw new Exception("Expected safe manifest path: " + rel);
            foreach (var rel in new[] { "", "/index.html", "../secret.txt", "assets/../secret.txt", ".git/config", "assets\\app.js", "assets/" })
                if (SiteUpdater.IsSafeRelativePath(rel)) throw new Exception("Unsafe manifest path accepted: " + rel);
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
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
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

    internal sealed class ManifestEntry
    {
        public string path { get; set; } = "";
        public int size { get; set; }
        public string sha256 { get; set; } = "";
    }

    internal sealed class OfflineManifest
    {
        public int version { get; set; }
        public ManifestEntry[] files { get; set; } = new ManifestEntry[0];
    }

    internal sealed class UpdateState
    {
        public string slot { get; set; } = "";
        public string manifestHash { get; set; } = "";
        public string bundledHash { get; set; } = "";
    }

    internal sealed class SiteUpdater
    {
        static readonly Regex SafePath = new Regex(@"^[A-Za-z0-9_./-]+$", RegexOptions.Compiled);
        static readonly Regex Hex64 = new Regex(@"^[a-f0-9]{64}$", RegexOptions.Compiled);
        const int MaxFiles = 500;
        const int MaxTotalBytes = 30 * 1024 * 1024;
        const int MaxManifestBytes = 512 * 1024;

        readonly string bundledRoot;
        readonly string storeDir;
        readonly string stateFile;
        readonly string? bundledHash;
        readonly JavaScriptSerializer serializer = new JavaScriptSerializer { MaxJsonLength = 2 * 1024 * 1024 };
        readonly object syncLock = new object();
        string activeRoot;
        string? activeSlot;
        string? activeHash;

        public SiteUpdater(string bundled, string userDataDir)
        {
            bundledRoot = Path.GetFullPath(bundled);
            storeDir = Path.Combine(Path.GetFullPath(userDataDir), "site-updates");
            stateFile = Path.Combine(storeDir, "current.json");
            bundledHash = ReadManifestHash(bundledRoot);
            activeRoot = bundledRoot;
            activeHash = bundledHash;
            try
            {
                if (File.Exists(stateFile))
                {
                    var state = serializer.Deserialize<UpdateState>(File.ReadAllText(stateFile, Encoding.UTF8));
                    if (state != null && (state.slot == "site-a" || state.slot == "site-b") && state.bundledHash == bundledHash)
                    {
                        string slotDir = Path.Combine(storeDir, state.slot);
                        string? slotHash = ReadManifestHash(slotDir);
                        if (slotHash != null && slotHash == state.manifestHash && File.Exists(Path.Combine(slotDir, "index.html")))
                        {
                            activeRoot = slotDir;
                            activeSlot = state.slot;
                            activeHash = slotHash;
                        }
                    }
                }
            }
            catch { }
        }

        public string ActiveRoot => activeRoot;

        public static bool IsSafeRelativePath(string rel)
        {
            if (string.IsNullOrEmpty(rel) || rel.Length > 240 || !SafePath.IsMatch(rel)) return false;
            if (rel.StartsWith("/", StringComparison.Ordinal) || rel.EndsWith("/", StringComparison.Ordinal)) return false;
            return rel.Split('/').All(part => part.Length > 0 && !part.StartsWith(".", StringComparison.Ordinal));
        }

        static string Sha256Hex(byte[] bytes)
        {
            using (var sha = SHA256.Create())
            {
                byte[] digest = sha.ComputeHash(bytes);
                var sb = new StringBuilder(64);
                foreach (byte b in digest) sb.Append(b.ToString("x2"));
                return sb.ToString();
            }
        }

        OfflineManifest Validate(OfflineManifest? manifest)
        {
            if (manifest == null || manifest.version != 1 || manifest.files == null) throw new Exception("Invalid offline manifest");
            if (manifest.files.Length < 1 || manifest.files.Length > MaxFiles) throw new Exception("Manifest file count out of bounds");
            var seen = new HashSet<string>(StringComparer.Ordinal);
            long total = 0;
            bool hasIndex = false;
            foreach (var entry in manifest.files)
            {
                if (entry == null || !IsSafeRelativePath(entry.path) || !seen.Add(entry.path)) throw new Exception("Invalid manifest path");
                if (entry.size < 0 || entry.size > MaxTotalBytes) throw new Exception("Invalid manifest file size");
                if (string.IsNullOrEmpty(entry.sha256) || !Hex64.IsMatch(entry.sha256)) throw new Exception("Invalid manifest checksum");
                total += entry.size;
                if (total > MaxTotalBytes) throw new Exception("Manifest exceeds size budget");
                if (entry.path == "index.html") hasIndex = true;
            }
            if (!hasIndex) throw new Exception("Manifest missing index.html");
            return manifest;
        }

        string? ReadManifestHash(string dir)
        {
            try
            {
                string file = Path.Combine(dir, "offline-manifest.json");
                if (!File.Exists(file)) return null;
                byte[] bytes = File.ReadAllBytes(file);
                Validate(serializer.Deserialize<OfflineManifest>(Encoding.UTF8.GetString(bytes)));
                return Sha256Hex(bytes);
            }
            catch { return null; }
        }

        static byte[] FetchBytes(string url, int maxBytes)
        {
            if (!Program.IsAcceptedOrigin(url)) throw new Exception("Non-canonical update URL");
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = "GET";
            req.AllowAutoRedirect = false;
            req.Timeout = 20000;
            req.ReadWriteTimeout = 20000;
            req.Headers[HttpRequestHeader.CacheControl] = "no-cache";
            req.UserAgent = "CHUGC-Study-Portal-Lite/" + Program.Version;
            using (var resp = (HttpWebResponse)req.GetResponse())
            {
                if (resp.StatusCode != HttpStatusCode.OK) throw new Exception("HTTP " + (int)resp.StatusCode);
                using (var stream = resp.GetResponseStream())
                using (var mem = new MemoryStream())
                {
                    if (stream == null) throw new Exception("Empty update stream");
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = stream.Read(buffer, 0, buffer.Length)) > 0)
                    {
                        if (mem.Length + read > maxBytes) throw new Exception("Update payload exceeded limit");
                        mem.Write(buffer, 0, read);
                    }
                    return mem.ToArray();
                }
            }
        }

        byte[]? MatchingLocal(string relPath, int size, string expectedHash)
        {
            foreach (string root in activeRoot == bundledRoot ? new[] { bundledRoot } : new[] { activeRoot, bundledRoot })
            {
                try
                {
                    string fullRoot = Path.GetFullPath(root);
                    string candidate = Path.GetFullPath(Path.Combine(fullRoot, relPath.Replace('/', Path.DirectorySeparatorChar)));
                    if (!candidate.StartsWith(fullRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) continue;
                    var info = new FileInfo(candidate);
                    if (!info.Exists || info.Length != size) continue;
                    byte[] data = File.ReadAllBytes(candidate);
                    if (data.Length == size && Sha256Hex(data) == expectedHash) return data;
                }
                catch { }
            }
            return null;
        }

        public string? Sync()
        {
            lock (syncLock)
            {
                byte[] rawManifest = FetchBytes(Program.UpdateOrigin + "offline-manifest.json", MaxManifestBytes);
                string nextHash = Sha256Hex(rawManifest);
                if (nextHash == activeHash) return null;
                var manifest = Validate(serializer.Deserialize<OfflineManifest>(Encoding.UTF8.GetString(rawManifest)));

                string nextSlot = activeSlot == "site-a" ? "site-b" : "site-a";
                string stageDir = Path.GetFullPath(Path.Combine(storeDir, nextSlot));
                if (Directory.Exists(stageDir)) Directory.Delete(stageDir, true);
                Directory.CreateDirectory(stageDir);

                foreach (var entry in manifest.files)
                {
                    string dest = Path.GetFullPath(Path.Combine(stageDir, entry.path.Replace('/', Path.DirectorySeparatorChar)));
                    if (!dest.StartsWith(stageDir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                        throw new Exception("Resolved path escaped staging directory");
                    byte[]? data = MatchingLocal(entry.path, entry.size, entry.sha256);
                    if (data == null)
                    {
                        data = FetchBytes(Program.UpdateOrigin + entry.path, entry.size);
                        if (data.Length != entry.size || Sha256Hex(data) != entry.sha256)
                            throw new Exception("Checksum mismatch for " + entry.path);
                    }
                    string? parent = Path.GetDirectoryName(dest);
                    if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                    File.WriteAllBytes(dest, data);
                }

                File.WriteAllBytes(Path.Combine(stageDir, "offline-manifest.json"), rawManifest);
                Directory.CreateDirectory(storeDir);
                string tmp = stateFile + ".tmp";
                File.WriteAllText(tmp, serializer.Serialize(new UpdateState
                {
                    slot = nextSlot,
                    manifestHash = nextHash,
                    bundledHash = bundledHash ?? ""
                }) + "\n", Encoding.UTF8);
                if (File.Exists(stateFile)) File.Delete(stateFile);
                File.Move(tmp, stateFile);

                activeRoot = stageDir;
                activeSlot = nextSlot;
                activeHash = nextHash;
                return activeRoot;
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
        readonly string bundledSite;
        readonly SiteUpdater? updater;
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
            bundledSite = Path.Combine(AppContext.BaseDirectory, "site");
            if (!File.Exists(Path.Combine(bundledSite, "index.html")))
                throw new Exception("Bundled site not found. Extract the ENTIRE ZIP before running the app.");
            if (!smoke) updater = new SiteUpdater(bundledSite, userData);
            Text = Program.Product;
            Width = 1200; Height = 800; MinimumSize = new Size(320, 480);
            Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            var menu = new MenuStrip();
            var nav = new ToolStripMenuItem("নেভিগেশন");
            nav.DropDownItems.Add("হোম", null, (_, __) => web.CoreWebView2?.Navigate(Program.Origin + "index.html"));
            nav.DropDownItems.Add("পেছনে", null, (_, __) => { if (web.CanGoBack) web.GoBack(); });
            nav.DropDownItems.Add("সামনে", null, (_, __) => { if (web.CanGoForward) web.GoForward(); });
            nav.DropDownItems.Add("রিলোড", null, (_, __) => { if (web.CoreWebView2 != null) web.Reload(); });
            nav.DropDownItems.Add("নতুন তথ্য যাচাই ও আপডেট", null, async (_, __) => await SyncOnlineAsync(true));
            nav.DropDownItems.Add("অনলাইন সাইট খুলুন", null, (_, __) => { if (!smoke) Program.OpenExternal(Program.UpdateOrigin); });
            menu.Items.Add(nav); Controls.Add(web); Controls.Add(menu); MainMenuStrip = menu;
            Shown += async (_, __) => await StartAsync();
            FormClosed += (_, __) => { timeout.Stop(); timeout.Dispose(); web.Dispose(); };
        }

        async Task SyncOnlineAsync(bool reloadWhenUpdated)
        {
            if (smoke || updater == null) return;
            try
            {
                string? nextRoot = await Task.Run(() => updater.Sync());
                if (nextRoot != null && !IsDisposed && web.CoreWebView2 != null)
                {
                    web.CoreWebView2.SetVirtualHostNameToFolderMapping(Program.Host, nextRoot, CoreWebView2HostResourceAccessKind.DenyCors);
                    if (reloadWhenUpdated) web.Reload();
                }
            }
            catch { /* Offline or unverified responses leave the current verified snapshot intact. */ }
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
                string initialSite = (!smoke && updater != null) ? updater.ActiveRoot : bundledSite;
                core.SetVirtualHostNameToFolderMapping(Program.Host, initialSite, CoreWebView2HostResourceAccessKind.DenyCors);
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
                if (!smoke) _ = SyncOnlineAsync(false);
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
