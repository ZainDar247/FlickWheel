using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using Launcher.Core;
using Launcher.Web;

namespace Launcher.App;

/// <summary>What is in the Start menu: desktop programs and Store apps alike, from Windows' own "Applications" folder.</summary>
internal static class InstalledApps
{
    private static readonly object Gate = new();
    private static Task<IReadOnlyList<InstalledApp>>? _reading;

    /// <summary>Whoever asks while it is being read gets the same answer: two threads can't use the shell's folder object at once.</summary>
    public static Task<IReadOnlyList<InstalledApp>> ListAsync()
    {
        lock (Gate) return _reading is { IsCompleted: false } now ? now : _reading = ReadAsync();
    }

    private static Task<IReadOnlyList<InstalledApp>> ReadAsync() => OnShellThread<IReadOnlyList<InstalledApp>>(() =>
    {
        try
        {
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application", true)!)!;
            var list = new List<InstalledApp>();
            foreach (var item in shell.NameSpace(InstalledApp.Folder.TrimEnd('\\')).Items())
            {
                string name = item.Name, id = item.Path;
                // links to web pages and manuals are in there too
                if (string.IsNullOrWhiteSpace(name) || id.Contains("://", StringComparison.Ordinal)) continue;
                list.Add(new InstalledApp(name, InstalledApp.Folder + id));
            }
            return [.. list.OrderBy(a => a.Name, StringComparer.OrdinalIgnoreCase)];
        }
        catch (Exception e) when (e is COMException or Microsoft.CSharp.RuntimeBinder.RuntimeBinderException or InvalidCastException)
        {
            throw new LauncherException($"Windows did not give the list of apps: {e.Message}");
        }
    });

    /// <summary>The apps that Windows opens web pages and mail addresses with, if they are in the list.</summary>
    public static async Task<IReadOnlyList<string>> DefaultsAsync()
    {
        var apps = await ListAsync();
        var found = new List<string>();
        foreach (var what in new[] { "https", "mailto" })
        {
            string id = Ask(what, 21 /* ASSOCSTR_APPID */), name = Ask(what, 4 /* ASSOCSTR_FRIENDLYAPPNAME */);
            var app = apps.FirstOrDefault(a => id.Length > 0 && a.Path.Equals(InstalledApp.Folder + id, StringComparison.OrdinalIgnoreCase))
                ?? apps.FirstOrDefault(a => name.Length > 0 && a.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            if (app is not null && !found.Contains(app.Path)) found.Add(app.Path);
        }
        return found;
    }

    private static string Ask(string scheme, int what)
    {
        var text = new char[1024];
        var size = (uint)text.Length;
        return AssocQueryString(0x1000 /* ASSOCF_IS_PROTOCOL */, what, scheme, null, text, ref size) == 0 ? new string(text, 0, (int)Math.Max(0, size - 1)) : "";
    }

    public static Task<byte[]?> IconAsync(string path) => OnShellThread(() => Icon(path, 96));

    /// <summary>The shell's objects want a thread of their own kind (STA); the app's own one must not wait for them.</summary>
    private static Task<T> OnShellThread<T>(Func<T> work)
    {
        var done = new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
        var thread = new Thread(() => { try { done.SetResult(work()); } catch (Exception e) { done.SetException(e); } }) { IsBackground = true };
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        return done.Task;
    }

    private static byte[]? Icon(string path, int size)
    {
        var iid = typeof(IShellItemImageFactory).GUID;
        if (SHCreateItemFromParsingName(path, 0, ref iid, out var factory) != 0) return null;
        nint bitmap = 0;
        try
        {
            if (factory.GetImage(new SIZE { Width = size, Height = size }, 0x4 /* SIIGBF_ICONONLY */, out bitmap) != 0) return null;
            return Png(bitmap);
        }
        finally
        {
            if (bitmap != 0) DeleteObject(bitmap);
            Marshal.ReleaseComObject(factory);
        }
    }

    /// <summary>Image.FromHbitmap drops the transparency, so the pixels are copied as they are.</summary>
    private static byte[]? Png(nint bitmap)
    {
        if (GetObject(bitmap, Marshal.SizeOf<BITMAP>(), out var b) == 0 || b.BitsPixel != 32) return null;
        var head = new BITMAPINFOHEADER { Size = Marshal.SizeOf<BITMAPINFOHEADER>(), Width = b.Width, Height = -b.Height, Planes = 1, BitCount = 32 };
        using var image = new Bitmap(b.Width, b.Height, PixelFormat.Format32bppPArgb);
        var bits = image.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb);
        var screen = GetDC(0);
        try { if (GetDIBits(screen, bitmap, 0, (uint)b.Height, bits.Scan0, ref head, 0) == 0) return null; }
        finally { ReleaseDC(0, screen); image.UnlockBits(bits); }
        using var png = new MemoryStream();
        image.Save(png, ImageFormat.Png);
        return png.ToArray();
    }

    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellItemImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out nint bitmap); }

    [StructLayout(LayoutKind.Sequential)] private struct SIZE { public int Width, Height; }
    [StructLayout(LayoutKind.Sequential)] private struct BITMAP { public int Type, Width, Height, WidthBytes; public ushort Planes, BitsPixel; public nint Bits; }
    [StructLayout(LayoutKind.Sequential)]
    private struct BITMAPINFOHEADER { public int Size, Width, Height; public short Planes, BitCount; public int Compression, SizeImage, XPels, YPels, ClrUsed, ClrImportant; }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] private static extern int SHCreateItemFromParsingName(string path, nint context, ref Guid iid, out IShellItemImageFactory item);
    [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] private static extern int AssocQueryString(int flags, int what, string assoc, string? extra, [Out] char[] text, ref uint size);
    [DllImport("gdi32.dll")] private static extern int GetObject(nint h, int size, out BITMAP b);
    [DllImport("gdi32.dll")] private static extern int GetDIBits(nint dc, nint bitmap, uint start, uint lines, nint bits, ref BITMAPINFOHEADER head, uint usage);
    [DllImport("gdi32.dll")] private static extern bool DeleteObject(nint h);
    [DllImport("user32.dll")] private static extern nint GetDC(nint window);
    [DllImport("user32.dll")] private static extern int ReleaseDC(nint window, nint dc);
}
