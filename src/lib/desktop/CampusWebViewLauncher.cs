using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Campus Desktop WebView")]
[assembly: AssemblyDescription("Standalone Windows Desktop WebView Launcher for Tenant Campus Portals")]
[assembly: AssemblyProduct("Campus Desktop WebView")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace CampusWebViewLauncher
{
    [DataContract]
    internal sealed class AppConfig
    {
        [DataMember(Name = "url")]
        public string Url { get; set; }

        [DataMember(Name = "title")]
        public string Title { get; set; }

        [DataMember(Name = "slug")]
        public string Slug { get; set; }

        [DataMember(Name = "primaryColor")]
        public string PrimaryColor { get; set; }
    }

    internal static class Program
    {
        private const string Magic = "SIIWEBV1";

        [STAThread]
        private static int Main(string[] args)
        {
            AppConfig config = ReadEmbeddedConfig();
            if (args != null && args.Length > 0 && string.Equals(args[0], "--info", StringComparison.OrdinalIgnoreCase))
            {
                if (config == null)
                {
                    Console.WriteLine("{\"configured\":false}");
                    return 2;
                }
                Console.WriteLine(SerializeConfig(config));
                return 0;
            }

            if (config == null || string.IsNullOrWhiteSpace(config.Url))
            {
                MessageBox.Show(
                    "This Desktop WebView executable does not have a valid domain or URL configured.\nPlease re-download it from your campus website.",
                    "Campus Desktop WebView",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
                return 1;
            }

            string targetUrl = SanitizeHttpUrl(config.Url);
            if (string.IsNullOrEmpty(targetUrl))
            {
                MessageBox.Show(
                    "Configured URL must start with http:// or https://.",
                    string.IsNullOrWhiteSpace(config.Title) ? "Campus Desktop WebView" : config.Title,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }

            string appTitle = string.IsNullOrWhiteSpace(config.Title) ? "Campus WebView" : config.Title.Trim();
            string safeSlug = SanitizeSlug(!string.IsNullOrWhiteSpace(config.Slug) ? config.Slug : targetUrl);
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string profileDir = Path.Combine(localAppData, "CampusWebViewApps", safeSlug);

            try
            {
                Directory.CreateDirectory(profileDir);
            }
            catch
            {
                // Ignore directory errors; Chromium will handle fallback if needed
            }

            string browserExe = FindChromiumAppHost();
            if (!string.IsNullOrEmpty(browserExe))
            {
                try
                {
                    string arguments = string.Format(
                        "--app=\"{0}\" --user-data-dir=\"{1}\" --new-window --no-first-run --disable-features=msEdgeSidebarV2",
                        targetUrl.Replace("\"", ""),
                        profileDir.Replace("\"", "")
                    );
                    var psi = new ProcessStartInfo
                    {
                        FileName = browserExe,
                        Arguments = arguments,
                        UseShellExecute = false,
                    };
                    Process.Start(psi);
                    return 0;
                }
                catch
                {
                    // Fall through to default browser
                }
            }

            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = targetUrl,
                    UseShellExecute = true,
                });
                return 0;
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Unable to launch " + appTitle + " (" + targetUrl + ").\n" + ex.Message,
                    appTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return 1;
            }
        }

        private static string SanitizeHttpUrl(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return null;
            string trimmed = raw.Trim();
            Uri uri;
            if (!Uri.TryCreate(trimmed, UriKind.Absolute, out uri)) return null;
            if (!string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }
            return uri.AbsoluteUri;
        }

        private static string SanitizeSlug(string raw)
        {
            string cleaned = Regex.Replace((raw ?? "campus").ToLowerInvariant(), "[^a-z0-9_-]+", "-").Trim('-');
            if (string.IsNullOrEmpty(cleaned)) cleaned = "campus";
            return cleaned.Length > 48 ? cleaned.Substring(0, 48) : cleaned;
        }

        private static string FindChromiumAppHost()
        {
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

            string[] candidates = new[]
            {
                Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(local, @"Microsoft\Edge\Application\msedge.exe"),
                ReadAppPathRegistry(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe"),
                Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
                ReadAppPathRegistry(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe"),
                Path.Combine(pf, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
                Path.Combine(pf86, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
                Path.Combine(local, @"BraveSoftware\Brave-Browser\Application\brave.exe"),
            };

            foreach (string path in candidates)
            {
                if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
                {
                    return path;
                }
            }
            return null;
        }

        private static string ReadAppPathRegistry(string subKey)
        {
            try
            {
                using (RegistryKey key = Registry.LocalMachine.OpenSubKey(subKey))
                {
                    if (key != null)
                    {
                        object val = key.GetValue("");
                        if (val != null) return val.ToString();
                    }
                }
            }
            catch { }

            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(subKey))
                {
                    if (key != null)
                    {
                        object val = key.GetValue("");
                        if (val != null) return val.ToString();
                    }
                }
            }
            catch { }

            return null;
        }

        private static AppConfig ReadEmbeddedConfig()
        {
            try
            {
                string exePath = Assembly.GetExecutingAssembly().Location;
                if (string.IsNullOrEmpty(exePath) || !File.Exists(exePath)) return null;

                using (var fs = new FileStream(exePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    if (fs.Length < 16) return null;
                    fs.Seek(-16, SeekOrigin.End);

                    byte[] footer = new byte[16];
                    int readFooter = fs.Read(footer, 0, 16);
                    if (readFooter != 16) return null;

                    string magic = Encoding.ASCII.GetString(footer, 8, 8);
                    if (!string.Equals(magic, Magic, StringComparison.Ordinal)) return null;

                    long payloadLen = BitConverter.ToInt64(footer, 0);
                    if (payloadLen <= 0 || payloadLen > 1024 * 1024 || payloadLen + 16 > fs.Length) return null;

                    fs.Seek(-(16 + payloadLen), SeekOrigin.End);
                    byte[] payloadBytes = new byte[payloadLen];
                    int offset = 0;
                    while (offset < payloadLen)
                    {
                        int n = fs.Read(payloadBytes, offset, (int)(payloadLen - offset));
                        if (n <= 0) break;
                        offset += n;
                    }
                    if (offset != payloadLen) return null;

                    var serializer = new DataContractJsonSerializer(typeof(AppConfig));
                    using (var ms = new MemoryStream(payloadBytes))
                    {
                        return serializer.ReadObject(ms) as AppConfig;
                    }
                }
            }
            catch
            {
                return null;
            }
        }

        private static string SerializeConfig(AppConfig config)
        {
            var serializer = new DataContractJsonSerializer(typeof(AppConfig));
            using (var ms = new MemoryStream())
            {
                serializer.WriteObject(ms, config);
                return Encoding.UTF8.GetString(ms.ToArray());
            }
        }
    }
}
