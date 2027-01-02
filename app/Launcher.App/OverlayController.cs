using Launcher.Core;
using Launcher.Web;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Launcher.App;

/// <summary>
/// The full-screen menu window. It is genuinely see-through (DWM glass + a transparent WebView2), so the live desktop
/// stays visible and un-dimmed around the ring. The window still takes focus and owns the pointer while it is up, so
/// clicks never leak through to the apps beneath and keyboard navigation works.
/// It is kept ready so that the ring opens at once. With "save memory" on it is closed after <see cref="IdleMinutes"/>
/// minutes without use, and the next opening starts it again.
/// </summary>
internal sealed class OverlayController
{
    private const int Offscreen = -32000;
    private static readonly TimeSpan IdleTime = TimeSpan.FromMinutes(IdleMinutes);
    private const int IdleMinutes = 10;

    private readonly EventBus _bus;
    private readonly Func<string> _pageUrl;
    private readonly Func<bool> _saveMemory;
    private readonly Func<bool> _held;
    private readonly Action<Exception> _failed;
    private OverlayForm? _form;
    private Task? _starting;
    private TaskCompletionSource? _listening;
    private Point? _wanted; // where to open the ring as soon as the window is ready
    private DateTime _openedAt, _usedAt = DateTime.UtcNow;
    private int _losses;
    private Point _origin;
    private double _scale = 1;
    private readonly System.Windows.Forms.Timer _revealFallback = new() { Interval = 450 };
    private readonly System.Windows.Forms.Timer _rest = new() { Interval = 2000 };
    private readonly System.Windows.Forms.Timer _housekeeping = new() { Interval = 30_000 };

    public OverlayController(EventBus bus, Func<string> pageUrl, Func<bool> saveMemory, Func<bool> held, Action<Exception> failed)
    {
        (_bus, _pageUrl, _saveMemory, _held, _failed) = (bus, pageUrl, saveMemory, held, failed);
        _revealFallback.Tick += (_, _) => Reveal();
        _rest.Tick += (_, _) => { _rest.Stop(); if (!Visible) Memory(CoreWebView2MemoryUsageTargetLevel.Low); };
        _housekeeping.Tick += (_, _) => Housekeeping();
        _housekeeping.Start();
    }

    /// <summary>The window that was in front when the ring was opened; 0 if the ring isn't what was used last.</summary>
    public nint Before { get; private set; }

    public bool Visible => _form is { Visible: true };

    /// <summary>Have the hidden window ready. The app does so at its start, so that opening the ring is instant.</summary>
    public Task ReadyAsync() => _form is not null ? Task.CompletedTask : _starting ??= StartAsync();

    private async Task StartAsync()
    {
        await Task.Yield(); // _starting has to be set before this can end
        var form = new OverlayForm();
        try
        {
            _ = form.Handle; // create the HWND without showing
            form.Deactivate += (_, _) =>
            {
                // lost focus to another window: the menu must not linger
                if (Visible && (DateTime.UtcNow - _openedAt).TotalMilliseconds > 500) Close(publish: true);
            };
            var listening = _listening = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            await WebHosting.InitAsync(form.Web, _pageUrl(), lost: () => form.BeginInvoke(() => Lost(form)));
            await Task.WhenAny(listening.Task, Task.Delay(10_000)); // before that, the page would miss "open the menu"
            if (form.IsDisposed) throw new LauncherException("its window crashed while it was starting");
            _form = form;
            _rest.Start();
        }
        catch { form.Dispose(); throw; }
        finally { _starting = null; }
    }

    /// <summary>The page has loaded and will hear the events.</summary>
    public void Listening() => _listening?.TrySetResult();

    private void Memory(CoreWebView2MemoryUsageTargetLevel level)
    {
        try { if (_form?.Web.CoreWebView2 is { } web) web.MemoryUsageTargetLevel = level; }
        catch (Exception e) when (e is System.Runtime.InteropServices.COMException or InvalidOperationException) { /* it has just crashed: Lost() follows */ }
    }

    private void Housekeeping()
    {
        if (_saveMemory()) { if (_form is not null && !Visible && DateTime.UtcNow - _usedAt > IdleTime) Drop(); }
        else if (_form is null && _starting is null && _losses < 3) _ = TryReadyAsync(); // "save memory" was turned off, or the start failed
    }

    private void Drop()
    {
        _rest.Stop();
        _revealFallback.Stop();
        var form = _form;
        _form = null;
        form?.Dispose();
    }

    /// <summary>The page or the whole browser crashed: start again, but not for ever.</summary>
    private void Lost(OverlayForm form)
    {
        if (_form == form) Drop(); else { form.Dispose(); _listening?.TrySetResult(); }
        if (++_losses < 3 && !_saveMemory()) _ = TryReadyAsync();
    }

    private async Task<bool> TryReadyAsync()
    {
        try { await ReadyAsync(); return true; }
        catch (Exception e) { _losses++; _wanted = null; _failed(e); return false; }
    }

    public void Toggle()
    {
        if (Visible) Close(publish: true);
        else if (_wanted is not null) _wanted = null; // pressed again while it was starting
        else Open();
    }

    public void Open()
    {
        if (Visible || _wanted is not null) return;
        var cursor = Cursor.Position;
        if (_form is not null) OpenAt(cursor); else _ = OpenWhenReadyAsync(cursor);
    }

    private async Task OpenWhenReadyAsync(Point cursor)
    {
        _wanted = cursor; // the ring belongs where the pointer was when it was asked for
        if (!await TryReadyAsync() || _wanted is not { } at || Visible) return;
        _wanted = null;
        OpenAt(at);
    }

    private void OpenAt(Point cursor)
    {
        if (_form is null) return;
        _rest.Stop();
        Memory(CoreWebView2MemoryUsageTargetLevel.Normal);

        var bounds = Screen.FromPoint(cursor).Bounds; // physical px (PerMonitorV2)
        _scale = Native.ScaleAt(cursor.X, cursor.Y);
        _origin = bounds.Location;
        _openedAt = DateTime.UtcNow;

        if (Native.GetForegroundWindow() is var front and not 0 && front != _form.Handle) Before = front;

        // Show it off-screen first: the page can paint its first frame (and tell us so) without a flash of an empty
        // window; Reveal() then moves it onto the monitor.
        _form.Bounds = new Rectangle(Offscreen, Offscreen, bounds.Width, bounds.Height);
        _form.Show();
        Native.ClearFrame(_form.Handle);
        Native.ForceForeground(_form.Handle);
        _form.Web.Focus();

        _bus.Publish("menu:open", new
        {
            x = (cursor.X - bounds.X) / _scale,
            y = (cursor.Y - bounds.Y) / _scale,
            w = bounds.Width / _scale,
            h = bounds.Height / _scale,
            app = FrontProgram.FileOf(Before), // some folders belong to a program
            held = _held(), // still pressed: letting go on an item chooses it
        });
        _revealFallback.Start(); // never leave the user with an invisible window if the ack is lost
    }

    /// <summary>The trigger that opened the ring was let go.</summary>
    public void LetGo() { if (Visible) _bus.Publish("menu:letgo"); }

    public void Reveal()
    {
        _revealFallback.Stop();
        if (_form is { Visible: true } f) { f.Location = _origin; Native.ClearFrame(f.Handle); }
    }

    public void Close(bool publish)
    {
        _revealFallback.Stop();
        _wanted = null;
        if (_form is null) return;
        _form.Hide();
        _usedAt = DateTime.UtcNow;
        _losses = 0;
        _rest.Start();
        if (publish) _bus.Publish("menu:close");
    }

    /// <summary>Move the pointer; (x, y) are CSS px inside the overlay.</summary>
    public void Warp(double x, double y) =>
        Cursor.Position = new Point(_origin.X + (int)Math.Round(x * _scale), _origin.Y + (int)Math.Round(y * _scale));
}

internal sealed class OverlayForm : Form
{
    private const int WM_SETTINGCHANGE = 0x001A, WM_DISPLAYCHANGE = 0x007E, WM_THEMECHANGED = 0x031A, WM_DWMCOMPOSITIONCHANGED = 0x031E;

    // Black GDI pixels become transparent once the frame is extended into the client area, and the WebView2
    // background is transparent too — so only what the page draws is visible.
    public WebView2 Web { get; } = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Transparent };

    public OverlayForm()
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.Black;
        Text = Brand.Name + " overlay";
        Controls.Add(Web);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        Native.ClearFrame(Handle);
    }

    protected override void WndProc(ref Message m)
    {
        base.WndProc(ref m);
        if (m.Msg is WM_DWMCOMPOSITIONCHANGED or WM_THEMECHANGED or WM_SETTINGCHANGE or WM_DISPLAYCHANGE)
            BeginInvoke(() => Native.ClearFrame(Handle)); // put the transparent frame back after Windows re-applied its own
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= 0x80; // WS_EX_TOOLWINDOW: keep it out of Alt-Tab
            return cp;
        }
    }
}
