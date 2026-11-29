using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;
using System.Windows.Forms;

internal static class Win7ComputerUse
{
    private static readonly object Gate = new object();
    private static readonly object Output = new object();
    private static readonly AutoResetEvent RequestReady = new AutoResetEvent(false);
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 8 * 1024 * 1024, RecursionLimit = 12 };
    private static readonly string[] Actions = { "windows", "inspect", "screenshot", "click", "type" };
    private static readonly HashSet<string> Allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    private static readonly Encoding Utf8 = new UTF8Encoding(false, true);
    private static StreamWriter Stdout;
    private static readonly Stopwatch Clock = Stopwatch.StartNew();
    private static readonly int Session = Process.GetCurrentProcess().SessionId;
    private static readonly SecurityIdentifier User = WindowsIdentity.GetCurrent().User;
    private static readonly string ImageName = Process.GetCurrentProcess().MainModule.FileName;
    private static bool Closing;
    private static Request Pending;
    private static bool Initialized;
    private static bool ClientElicitation;

    private sealed class Request
    {
        public object Id;
        public string Action;
        public IntPtr Window;
        public int Index;
        public string Text;
        public bool Cancelled;
        public string ConsentId;
        public bool? Consent;
    }

    [MTAThread]
    private static int Main(string[] args)
    {
        if (Session == 0 || !Environment.UserInteractive || IsAdministrator() || args.Length == 0)
        {
            Console.Error.WriteLine("Computer Use requires an interactive, non-elevated user and explicitly allowed executable paths.");
            return 1;
        }
        foreach (string path in args)
        {
            if (path.Length < 4 || !Char.IsLetter(path[0]) || path[1] != ':' || path[2] != '\\'
                || GetDriveType(Path.GetPathRoot(path)) != 3
                || !String.Equals(Path.GetExtension(path), ".exe", StringComparison.OrdinalIgnoreCase)
                || !File.Exists(path))
            {
                Console.Error.WriteLine("Expected an absolute, local executable path.");
                return 1;
            }
            Allowed.Add(Path.GetFullPath(path));
        }
        if (GetFileType(GetStdHandle(-10)) != 3 || GetFileType(GetStdHandle(-11)) != 3)
            return 1;
        var input = new StreamReader(Console.OpenStandardInput(), Utf8);
        Stdout = new StreamWriter(Console.OpenStandardOutput(), Utf8) { AutoFlush = true };
        var worker = new Thread(Dispatch) { IsBackground = true };
        worker.SetApartmentState(ApartmentState.MTA);
        worker.Start();
        string line;
        while ((line = input.ReadLine()) != null)
        {
            if (line.Length > 32768)
                break;
            Handle(line);
        }
        lock (Gate)
        {
            Closing = true;
            if (Pending != null)
                Pending.Cancelled = true;
            Monitor.PulseAll(Gate);
        }
        return 0;
    }

    private static void Dispatch()
    {
        while (true)
        {
            RequestReady.WaitOne();
            Request request;
            lock (Gate)
                request = Pending;
            Run(request);
        }
    }

    private static void Handle(string line)
    {
        object id = null;
        try
        {
            var message = new JavaScriptSerializer { RecursionLimit = 12 }.Deserialize<Dictionary<string, object>>(line);
            id = Field(message, "id");
            string method = Field(message, "method") as string;
            var args = Field(message, "params") as Dictionary<string, object>;
            if ((Field(message, "jsonrpc") as string) != "2.0")
                throw new InvalidOperationException("Expected JSON-RPC 2.0.");
            if (method == null)
            {
                lock (Gate)
                {
                    var result = Field(message, "result") as Dictionary<string, object>;
                    if (Pending != null && Pending.ConsentId != null && Object.Equals(Pending.ConsentId, id) && !Pending.Consent.HasValue)
                    {
                        Pending.Consent = Object.Equals(Field(result, "action"), "accept");
                        Monitor.PulseAll(Gate);
                    }
                }
                return;
            }
            if (method == "notifications/cancelled")
            {
                lock (Gate)
                    if (Pending != null && Object.Equals(Pending.Id, Field(args, "requestId")))
                    {
                        Pending.Cancelled = true;
                        Monitor.PulseAll(Gate);
                    }
                return;
            }
            if (id == null || !(id is string || id is int || id is long))
                return;
            if (method == "initialize")
            {
                string version = Field(args, "protocolVersion") as string;
                if (version != "2024-11-05" && version != "2025-03-26" && version != "2025-06-18" && version != "2025-11-25")
                    version = "2025-06-18";
                var capabilities = Field(args, "capabilities") as Dictionary<string, object>;
                ClientElicitation = Field(capabilities, "elicitation") is Dictionary<string, object>;
                Initialized = true;
                Result(id, new { protocolVersion = version, capabilities = new { tools = new { } },
                    serverInfo = new { name = "win7-computer-use", version = "1.0.0" } });
                return;
            }
            if (method == "ping")
            {
                Result(id, new { });
                return;
            }
            if (!Initialized)
                throw new InvalidOperationException("Initialize the connection first.");
            if (method == "tools/list")
            {
                Result(id, new { tools = new[] { new { name = "desktop",
                    description = "Control an explicitly allowed Win7 application. Each action requires one-time consent. Inspect the target before invoking an element or setting an editable field. An element index applies only to its latest inspection.",
                    inputSchema = new { type = "object", additionalProperties = false,
                        required = new[] { "action" }, properties = new Dictionary<string, object> {
                            { "action", new Dictionary<string, object> { { "type", "string" }, { "enum", Actions } } },
                            { "window", new { type = "string" } },
                            { "element", new { type = "integer", minimum = 0 } },
                            { "text", new { type = "string", maxLength = 500 } }
                        }
                    }
                } } });
                return;
            }
            if (method != "tools/call")
            {
                Error(id, -32601, "Unknown method.");
                return;
            }
            if ((Field(args, "name") as string) != "desktop")
                throw new InvalidOperationException("Unknown tool.");
            var request = Parse(id, Field(args, "arguments") as Dictionary<string, object>);
            lock (Gate)
            {
                if (Closing || Pending != null)
                    throw new InvalidOperationException("Another desktop action is pending.");
                Pending = request;
            }
            RequestReady.Set();
        }
        catch (InvalidOperationException error) { if (id != null) Error(id, -32602, error.Message); }
        catch (Exception) { if (id != null) Error(id, -32600, "Invalid request."); }
    }

    private static Request Parse(object id, Dictionary<string, object> args)
    {
        var request = new Request { Id = id, Action = Field(args, "action") as string, Index = -1 };
        if (Array.IndexOf(Actions, request.Action) < 0)
            throw new InvalidOperationException("Unknown desktop action.");
        if (request.Action == "windows")
            return request;
        long handle;
        if (!Int64.TryParse(Field(args, "window") as string, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out handle) || handle <= 0)
            throw new InvalidOperationException("A listed window handle is required.");
        request.Window = new IntPtr(handle);
        if (request.Action == "click" || request.Action == "type")
        {
            object index = Field(args, "element");
            if (!(index is int) || (int)index < 0)
                throw new InvalidOperationException("A previously inspected element index is required.");
            request.Index = (int)index;
        }
        if (request.Action == "type")
        {
            request.Text = Field(args, "text") as string;
            if (request.Text == null || request.Text.Length > 500 || request.Text.AnyControl())
                throw new InvalidOperationException("Text must contain up to 500 printable characters.");
        }
        return request;
    }

    private sealed class WindowInfo
    {
        public IntPtr Handle;
        public uint ProcessId;
        public DateTime Started;
        public string Path;
        public string Title;
        public string Id { get { return Handle.ToInt64().ToString("x", CultureInfo.InvariantCulture); } }
    }

    private sealed class Snapshot
    {
        public WindowInfo Window;
        public List<AutomationElement> Elements;
        public long Created;
    }

    private static Snapshot Latest;

    private static void Run(Request request)
    {
        try
        {
            CheckActive(request);
            var target = request.Action == "windows" ? null : Find(request.Window);
            var control = request.Index < 0 ? null : SelectControl(target, request.Index, request.Action);
            var operation = request.Action == "windows"
                ? "List windows belonging to enabled applications."
                : request.Action + " in " + Clean(target.Title, 100) + "\r\n" + target.Path;
            if (control != null)
                operation += "\r\nControl: " + Describe(control);
            if (request.Text != null)
                operation += "\r\nText: " + request.Text;
            if (!(ClientElicitation ? AskClient(request, operation) : Ask(request, operation)))
                throw new InvalidOperationException("The desktop action was declined, cancelled, or expired.");
            CheckActive(request);
            if (target != null)
                EnsureSame(target, Find(request.Window));
            if (request.Action == "windows")
            {
                var windows = new List<object>();
                EnumWindows((handle, data) => {
                    try
                    {
                        var window = Find(handle);
                        windows.Add(new { window = window.Id, title = Clean(window.Title, 120), application = Path.GetFileName(window.Path) });
                    }
                    catch (Exception) { }
                    return windows.Count < 50;
                }, IntPtr.Zero);
                ToolText(request, Json.Serialize(windows), false);
            }
            else if (request.Action == "inspect")
            {
                Inspect(request, target);
            }
            else if (request.Action == "screenshot")
            {
                Capture(request, target);
            }
            else
            {
                var current = SelectControl(target, request.Index, request.Action);
                if (!Automation.Compare(control, current))
                    throw new InvalidOperationException("The selected control changed.");
                CheckActive(request);
                if (request.Action == "click")
                    ((InvokePattern)current.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
                else
                    SetText(current, target, request.Text);
                ToolText(request, "Desktop action completed. Inspect again to verify the result.", false);
            }
        }
        catch (InvalidOperationException error) { ToolText(request, error.Message, true); }
        catch (Exception) { ToolText(request, "The window or control is unavailable for Computer Use.", true); }
        finally
        {
            lock (Gate)
                Pending = null;
        }
    }

    private static void Inspect(Request request, WindowInfo target)
    {
        Latest = null;
        var root = AutomationElement.FromHandle(target.Handle);
        var elements = new List<AutomationElement>();
        var data = new List<object>();
        var walker = TreeWalker.ControlViewWalker;
        var open = new Queue<AutomationElement>();
        open.Enqueue(root);
        while (open.Count > 0 && elements.Count < 60)
        {
            CheckActive(request);
            var item = open.Dequeue();
            bool own = item.Current.ProcessId == target.ProcessId;
            if (own && (!item.Current.IsOffscreen || Automation.Compare(item, root)))
            {
                object pattern = null;
                bool password = item.Current.IsPassword;
                bool invokes = !password && item.TryGetCurrentPattern(InvokePattern.Pattern, out pattern);
                bool hasValue = !password && item.TryGetCurrentPattern(ValuePattern.Pattern, out pattern);
                var value = hasValue ? (ValuePattern)pattern : null;
                IntPtr edit = password ? IntPtr.Zero : NotepadEdit(item, target);
                data.Add(new { element = elements.Count, control = Describe(item), click = invokes,
                    type = edit != IntPtr.Zero || (value != null && !value.Current.IsReadOnly),
                    value = value != null ? Clean(value.Current.Value, 300) : ReadNotepad(edit) });
                elements.Add(item);
            }
            if (!own)
                continue;
            for (var child = walker.GetFirstChild(item); child != null && open.Count + elements.Count < 90; child = walker.GetNextSibling(child))
                open.Enqueue(child);
        }
        CheckActive(request);
        Latest = new Snapshot { Window = target, Elements = elements, Created = Clock.ElapsedMilliseconds };
        ToolText(request, Json.Serialize(data), false);
    }

    private static AutomationElement SelectControl(WindowInfo target, int index, string action)
    {
        if (Latest == null || Clock.ElapsedMilliseconds - Latest.Created > 90000 || index >= Latest.Elements.Count)
            throw new InvalidOperationException("Inspect the target again before selecting a control.");
        EnsureSame(Latest.Window, target);
        var control = Latest.Elements[index];
        var root = AutomationElement.FromHandle(target.Handle);
        var ancestor = control;
        for (int depth = 0; ancestor != null && !Automation.Compare(ancestor, root); depth++)
        {
            if (depth == 40)
                throw new InvalidOperationException("The control no longer belongs to the inspected window.");
            ancestor = TreeWalker.ControlViewWalker.GetParent(ancestor);
        }
        if (ancestor == null || control.Current.ProcessId != target.ProcessId || !control.Current.IsEnabled
            || control.Current.IsOffscreen || control.Current.IsPassword)
            throw new InvalidOperationException("The control is unavailable for this action.");
        object pattern;
        if (action == "click" && !control.TryGetCurrentPattern(InvokePattern.Pattern, out pattern))
            throw new InvalidOperationException("The control does not support Invoke.");
        if (action == "type" && NotepadEdit(control, target) == IntPtr.Zero &&
            (!control.TryGetCurrentPattern(ValuePattern.Pattern, out pattern) || ((ValuePattern)pattern).Current.IsReadOnly))
            throw new InvalidOperationException("The control is not editable through UI Automation.");
        return control;
    }

    private static IntPtr NotepadEdit(AutomationElement control, WindowInfo target)
    {
        string notepad = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "notepad.exe");
        if (!String.Equals(target.Path, notepad, StringComparison.OrdinalIgnoreCase) || control.Current.ControlType != ControlType.Document)
            return IntPtr.Zero;
        var handle = new IntPtr(control.Current.NativeWindowHandle);
        uint pid;
        var name = new StringBuilder(32);
        if (GetWindowThreadProcessId(handle, out pid) == 0 || pid != target.ProcessId || GetAncestor(handle, 2) != target.Handle
            || !IsWindowVisible(handle) || !IsWindowEnabled(handle)
            || GetClassName(handle, name, name.Capacity) == 0 || name.ToString() != "Edit"
            || (GetWindowLong(handle, -16) & 0x820) != 0)
            return IntPtr.Zero;
        return handle;
    }

    private static string ReadNotepad(IntPtr edit)
    {
        if (edit == IntPtr.Zero)
            return null;
        var text = new StringBuilder(301);
        IntPtr read;
        if (ReadWindowText(edit, 0x000D, new IntPtr(text.Capacity), text, 0x0002, 1000, out read) == IntPtr.Zero)
            throw new InvalidOperationException("The Notepad editor did not provide its text.");
        return Clean(text.ToString(), 300);
    }

    private static void SetText(AutomationElement control, WindowInfo target, string text)
    {
        var edit = NotepadEdit(control, target);
        if (edit == IntPtr.Zero)
        {
            ((ValuePattern)control.GetCurrentPattern(ValuePattern.Pattern)).SetValue(text);
            return;
        }
        IntPtr written;
        if (WriteWindowText(edit, 0x000C, IntPtr.Zero, text, 0x0002, 1000, out written) == IntPtr.Zero || written == IntPtr.Zero)
            throw new InvalidOperationException("The Notepad editor did not accept the text.");
    }

    private static void Capture(Request request, WindowInfo target)
    {
        Rect rect;
        if (IsIconic(target.Handle) || !GetWindowRect(target.Handle, out rect))
            throw new InvalidOperationException("Restore the window before requesting a screenshot.");
        int width = rect.Right - rect.Left, height = rect.Bottom - rect.Top;
        if (width <= 0 || height <= 0 || width > 2560 || height > 1600)
            throw new InvalidOperationException("The window dimensions are outside the supported range.");
        using (var image = new Bitmap(width, height))
        {
            using (var graphics = Graphics.FromImage(image))
            {
                IntPtr dc = graphics.GetHdc();
                try
                {
                    CheckActive(request);
                    if (!PrintWindow(target.Handle, dc, 0))
                        throw new InvalidOperationException("The application did not provide a window screenshot.");
                }
                finally { graphics.ReleaseHdc(dc); }
            }
            CheckActive(request);
            EnsureSame(target, Find(request.Window));
            using (var output = new MemoryStream())
            {
                image.Save(output, ImageFormat.Png);
                if (output.Length > 5 * 1024 * 1024)
                    throw new InvalidOperationException("The window screenshot is too large.");
                lock (Gate)
                    if (!Closing && !request.Cancelled)
                        Result(request.Id, new { content = new[] { new { type = "image", mimeType = "image/png", data = Convert.ToBase64String(output.ToArray()) } } });
            }
        }
    }

    private static bool AskClient(Request request, string details)
    {
        var deadline = Clock.ElapsedMilliseconds + 45000;
        lock (Gate)
        {
            request.ConsentId = "win7-desktop:" + Guid.NewGuid().ToString("N");
            Send(new { jsonrpc = "2.0", id = request.ConsentId, method = "elicitation/create",
                @params = new { mode = "form", message = "Win7 Computer Use request\n" + details,
                    requestedSchema = new { type = "object", properties = new Dictionary<string, object>() } } });
            while (!Closing && !request.Cancelled && !request.Consent.HasValue)
            {
                long remaining = deadline - Clock.ElapsedMilliseconds;
                if (remaining <= 0)
                    break;
                Monitor.Wait(Gate, (int)remaining);
            }
            bool granted = !Closing && !request.Cancelled && request.Consent == true && Clock.ElapsedMilliseconds < deadline;
            request.ConsentId = null;
            return granted;
        }
    }

    private static bool Ask(Request request, string details)
    {
        bool allowed = false;
        var consent = new Thread(() => {
            try { allowed = ShowConsent(request, details); }
            catch (Exception) { }
        }) { IsBackground = true };
        consent.SetApartmentState(ApartmentState.STA);
        consent.Start();
        return consent.Join(47000) && allowed;
    }

    private static bool ShowConsent(Request request, string details)
    {
        using (var form = new ConsentForm { Text = "Codex T3 Win 7 - Computer Use", Width = 565, Height = 315,
            StartPosition = FormStartPosition.CenterScreen, Font = SystemFonts.MessageBoxFont, TopMost = true, MaximizeBox = false, MinimizeBox = false })
        {
            var text = new TextBox { Multiline = true, ReadOnly = true, Left = 18, Top = 16, Width = 512, Height = 175, ScrollBars = ScrollBars.Vertical,
                Text = "Allow this one desktop action?\r\n\r\n" + details };
            var allow = new Button { Text = "Allow once", DialogResult = DialogResult.Yes, Left = 314, Top = 213, Width = 100 };
            var deny = new Button { Text = "Deny", DialogResult = DialogResult.No, Left = 428, Top = 213, Width = 100 };
            form.Controls.AddRange(new Control[] { text, allow, deny });
            form.CancelButton = deny;
            form.AcceptButton = deny;
            form.Shown += (sender, args) => deny.Focus();
            long deadline = Clock.ElapsedMilliseconds + 45000;
            using (var timer = new System.Windows.Forms.Timer { Interval = 100 })
            {
                timer.Tick += (sender, args) => {
                    if (Clock.ElapsedMilliseconds >= deadline || !Active(request))
                        form.Close();
                };
                timer.Start();
                return form.ShowDialog() == DialogResult.Yes && Clock.ElapsedMilliseconds < deadline && Active(request);
            }
        }
    }

    private sealed class ConsentForm : Form
    {
        protected override void SetVisibleCore(bool value)
        {
            if (value)
                ShowWindow(Handle, 5);
            base.SetVisibleCore(value);
        }
    }

    private static WindowInfo Find(IntPtr handle)
    {
        uint pid;
        if (GetWindowThreadProcessId(handle, out pid) == 0 || !IsWindowVisible(handle) || GetAncestor(handle, 2) != handle)
            throw new InvalidOperationException("The target is not a visible application window.");
        using (var process = Process.GetProcessById((int)pid))
        {
            string path = process.MainModule.FileName;
            if (process.SessionId != Session || !Allowed.Contains(path) || !SameUser(process.Handle)
                || String.Equals(path, ImageName, StringComparison.OrdinalIgnoreCase)
                || String.Equals(Path.GetFileName(path), "win7-computer-use.exe", StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("The window does not belong to an allowed application in this user session.");
            var title = new StringBuilder(384);
            GetWindowText(handle, title, title.Capacity);
            return new WindowInfo { Handle = handle, ProcessId = pid, Path = path, Started = process.StartTime, Title = title.ToString() };
        }
    }

    private static bool SameUser(IntPtr process)
    {
        IntPtr token;
        if (!OpenProcessToken(process, 8, out token))
            return false;
        try
        {
            int elevated, written;
            if (!GetTokenInformation(token, 20, out elevated, sizeof(int), out written) || elevated != 0)
                return false;
            using (var identity = new WindowsIdentity(token))
                return User.Equals(identity.User);
        }
        finally { CloseHandle(token); }
    }

    private static void EnsureSame(WindowInfo original, WindowInfo current)
    {
        if (original.Handle != current.Handle || original.ProcessId != current.ProcessId ||
            original.Started != current.Started || original.Title != current.Title ||
            !String.Equals(original.Path, current.Path, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("The target window changed. Inspect it again.");
    }

    private static bool IsAdministrator()
    {
        using (var identity = WindowsIdentity.GetCurrent())
            return new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
    }

    private static bool Active(Request request)
    {
        lock (Gate)
            if (Closing || request.Cancelled)
                return false;
        IntPtr desktop = OpenInputDesktop(0, false, 1);
        if (desktop == IntPtr.Zero)
            return false;
        try
        {
            var name = new StringBuilder(64);
            uint needed;
            return GetUserObjectInformation(desktop, 2, name, (uint)(name.Capacity * 2), out needed)
                && name.ToString() == "Default";
        }
        finally { CloseDesktop(desktop); }
    }

    private static void CheckActive(Request request)
    {
        if (!Active(request))
            throw new InvalidOperationException("The desktop is locked or the action was cancelled.");
    }

    private static string Describe(AutomationElement element)
    {
        return Clean(element.Current.ControlType.ProgrammaticName + " " + element.Current.Name, 150);
    }

    private static string Clean(string value, int maximum)
    {
        if (value == null)
            return "";
        var result = new StringBuilder();
        foreach (char character in value)
        {
            if (result.Length >= maximum)
                break;
            if (!Char.IsControl(character) && Char.GetUnicodeCategory(character) != UnicodeCategory.Format)
                result.Append(character);
        }
        return result.ToString();
    }

    private static bool AnyControl(this string value)
    {
        return value != Clean(value, value.Length);
    }

    private static object Field(Dictionary<string, object> value, string name)
    {
        object found;
        return value != null && value.TryGetValue(name, out found) ? found : null;
    }

    private static void ToolText(Request request, string text, bool error)
    {
        lock (Gate)
            if (!Closing && !request.Cancelled)
                Result(request.Id, new { content = new[] { new { type = "text", text = text } }, isError = error });
    }

    private static void Result(object id, object value)
    {
        Send(new { jsonrpc = "2.0", id = id, result = value });
    }

    private static void Error(object id, int code, string message)
    {
        Send(new { jsonrpc = "2.0", id = id, error = new { code = code, message = message } });
    }

    private static void Send(object value)
    {
        lock (Output)
        {
            Stdout.WriteLine(Json.Serialize(value));
        }
    }

    private delegate bool WindowVisitor(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)]
    private struct Rect { public int Left, Top, Right, Bottom; }

    [DllImport("user32.dll")] private static extern bool EnumWindows(WindowVisitor visitor, IntPtr data);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
    [DllImport("user32.dll")] private static extern IntPtr GetAncestor(IntPtr window, uint flags);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] private static extern bool IsWindowEnabled(IntPtr window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr handle, StringBuilder text, int capacity);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] private static extern int GetWindowLong(IntPtr handle, int index);
    [DllImport("user32.dll", EntryPoint = "SendMessageTimeoutW", CharSet = CharSet.Unicode)] private static extern IntPtr ReadWindowText(IntPtr handle, uint message, IntPtr size, StringBuilder text, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll", EntryPoint = "SendMessageTimeoutW", CharSet = CharSet.Unicode)] private static extern IntPtr WriteWindowText(IntPtr handle, uint message, IntPtr unused, string text, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr window, int mode);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")] private static extern bool PrintWindow(IntPtr window, IntPtr dc, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder text, int maximum);
    [DllImport("user32.dll")] private static extern IntPtr OpenInputDesktop(uint flags, bool inherit, uint access);
    [DllImport("user32.dll")] private static extern bool CloseDesktop(IntPtr desktop);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern bool GetUserObjectInformation(IntPtr handle, int index, StringBuilder name, uint length, out uint needed);
    [DllImport("advapi32.dll")] private static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
    [DllImport("advapi32.dll")] private static extern bool GetTokenInformation(IntPtr token, int kind, out int data, int size, out int written);
    [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll")] private static extern IntPtr GetStdHandle(int kind);
    [DllImport("kernel32.dll")] private static extern uint GetFileType(IntPtr handle);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] private static extern uint GetDriveType(string root);
}
