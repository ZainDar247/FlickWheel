using System.Runtime.InteropServices;
using Launcher.Core;
using Shortcut = Launcher.Core.Shortcut;

namespace Launcher.App;

/// <summary>Presses keys and pastes in the program that was in front before the ring opened.</summary>
internal sealed class Typist(Control ui, Func<nint> before)
{
    private const ushort Ctrl = 0x11, Shift = 0x10, Alt = 0x12, Win = 0x5B, V = 0x56;
    private readonly SemaphoreSlim _one = new(1, 1);

    public async Task KeysAsync(IReadOnlyList<Shortcut> keys)
    {
        await _one.WaitAsync();
        try
        {
            await BackAsync();
            foreach (var k in keys) { Still(); Press(k); await Task.Delay(60); }
        }
        finally { _one.Release(); }
    }

    /// <summary>The text, then each picture, one after the other: that works in every program that takes the one or the other.</summary>
    public async Task PasteAsync(string? text, IReadOnlyList<string> images)
    {
        await _one.WaitAsync();
        try
        {
            var things = new List<DataObject>();
            if (!string.IsNullOrEmpty(text)) { var d = Ours(); d.SetText(text.Replace("\r\n", "\n").Replace("\n", "\r\n")); things.Add(d); }
            foreach (var f in images) things.Add(Picture(f)); // before anything is pasted: half a message would be worse than none
            await BackAsync();
            var old = await OnUi(Copy);
            try
            {
                foreach (var d in things)
                {
                    await OnUi(() => { Clipboard.SetDataObject(d, true, 10, 50); return true; });
                    Still();
                    Press(new Shortcut(true, false, false, false, V));
                    await Task.Delay(d.ContainsImage() ? 700 : 350); // the program reads the clipboard in its own time
                }
            }
            finally { await OnUi(() => { if (old is null) Clipboard.Clear(); else Clipboard.SetDataObject(old, true, 10, 50); return true; }); }
        }
        catch (ExternalException) { throw new LauncherException("another program is using the clipboard; try again"); }
        finally { _one.Release(); }
    }

    /// <summary>Give the keyboard back to the program the user came from, and wait for the keys that opened the ring to be let go.</summary>
    private async Task BackAsync()
    {
        var target = before();
        for (var i = 0; target != 0 && Native.GetForegroundWindow() != target; i++)
        {
            if (!Native.IsWindow(target)) throw new LauncherException("the program you came from is closed");
            if (i == 20) throw new LauncherException("the program you came from could not be brought back to the front");
            if (i % 5 == 1) await OnUi(() => { Native.ForceForeground(target); return true; });
            await Task.Delay(40);
        }
        // somebody who flicks lets go of the letter first: with Ctrl or Shift still down, other keys would arrive
        int[] held = [Ctrl, Shift, Alt, Win, Native.VK_RWIN];
        for (var i = 0; i < 40 && held.Any(Native.KeyDown); i++) await Task.Delay(25);
        foreach (var k in held.Where(Native.KeyDown)) Native.Send((ushort)k, false);
        await Task.Delay(40); // the program needs a moment to put the cursor back
    }

    /// <summary>Another window may have come to the front meanwhile: nothing may end up in that one.</summary>
    private void Still()
    {
        if (before() is var target and not 0 && Native.GetForegroundWindow() != target) throw new LauncherException("another window came to the front");
    }

    private static void Press(Shortcut s)
    {
        ushort[] mods = [.. new[] { (s.Ctrl, Ctrl), (s.Shift, Shift), (s.Alt, Alt), (s.Win, Win) }.Where(m => m.Item1).Select(m => m.Item2)];
        foreach (var m in mods) Native.Send(m, true);
        Native.Send((ushort)s.Vk, true);
        Native.Send((ushort)s.Vk, false);
        foreach (var m in mods.Reverse()) Native.Send(m, false);
    }

    /// <summary>Not for the clipboard history of Windows, nor for programs that collect what is copied.</summary>
    private static DataObject Ours()
    {
        var d = new DataObject();
        d.SetData("ExcludeClipboardContentFromMonitorProcessing", false, new MemoryStream([1]));
        d.SetData("CanIncludeInClipboardHistory", false, new MemoryStream(new byte[4]));
        d.SetData("CanUploadToCloudClipboard", false, new MemoryStream(new byte[4]));
        return d;
    }

    private static DataObject Picture(string file)
    {
        try
        {
            using var from = Image.FromFile(file);
            var d = Ours();
            d.SetImage(new Bitmap(from));
            var png = new MemoryStream();
            from.Save(png, System.Drawing.Imaging.ImageFormat.Png);
            d.SetData("PNG", false, png); // keeps what is transparent, for programs that know it
            return d;
        }
        catch (Exception e) when (e is IOException or OutOfMemoryException or ArgumentException or ExternalException) { throw new LauncherException($"the picture {Path.GetFileName(file)} can't be read"); }
    }

    /// <summary>What is on the clipboard now, as far as it can be kept. Null if there is nothing.</summary>
    private static DataObject? Copy()
    {
        if (Clipboard.GetDataObject() is not { } now) return null;
        var copy = new DataObject();
        var any = false;
        foreach (var f in new[] { DataFormats.UnicodeText, DataFormats.Text, DataFormats.Html, DataFormats.Rtf, DataFormats.FileDrop, DataFormats.Bitmap, "PNG" })
        {
            try { if (now.GetDataPresent(f) && now.GetData(f) is { } v) { copy.SetData(f, v); any = true; } }
            catch (Exception e) when (e is ExternalException or OutOfMemoryException or NotSupportedException) { /* this one can't be kept */ }
        }
        return any ? copy : null;
    }

    private Task<T> OnUi<T>(Func<T> work)
    {
        var tcs = new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
        ui.BeginInvoke(() => { try { tcs.SetResult(work()); } catch (Exception e) { tcs.SetException(e); } });
        return tcs.Task;
    }
}
