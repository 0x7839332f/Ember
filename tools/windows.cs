using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.IO;
using Microsoft.Win32;
using System.Web.Script.Serialization;

class ForegroundWatcher {
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int Left,Top,Right,Bottom; }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct MonitorInfo {
        public int Size; public Rect Bounds,Work; public uint Flags;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string DeviceName;
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct DisplayDevice {
        public int Size;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string DeviceName;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string DeviceString;
        public uint StateFlags;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string DeviceID;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string DeviceKey;
    }
    class Display {
        public string id,name; public int width,height,x,y; public bool primary,available=true;
    }
    class Window {
        public long hwnd; public string title,@class,exe,exePath,monitorId;
    }
    public class GameProfile { public string exePath {get;set;} public string @class {get;set;} public string name {get;set;} public string captureMethod {get;set;} }
    public class SteamGame { public string root {get;set;} public string name {get;set;} public string appId {get;set;} }
    public class Catalogue { public int version {get;set;} public GameProfile[] profiles {get;set;} public SteamGame[] steam {get;set;} }
    static Catalogue Games=new Catalogue();
    static string CatalogueFile;static DateTime CatalogueTime=DateTime.MinValue;
    delegate bool MonitorCallback(IntPtr monitor,IntPtr dc,ref Rect rect,IntPtr data);
    delegate bool WindowCallback(IntPtr window,IntPtr data);
    static readonly Dictionary<IntPtr,string> MonitorIds=new Dictionary<IntPtr,string>();
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc,IntPtr rect,MonitorCallback callback,IntPtr data);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor,ref MonitorInfo info);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool EnumDisplayDevices(string device,uint index,ref DisplayDevice display,uint flags);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window,uint flags);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowCallback callback,IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int max);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int max);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access,bool inherit,uint pid);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process,uint flags,StringBuilder name,ref int size);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

    static void RefreshCatalogue() {
        if(String.IsNullOrEmpty(CatalogueFile))return;
        try {var stamp=File.GetLastWriteTimeUtc(CatalogueFile);if(stamp==CatalogueTime)return;var next=new JavaScriptSerializer().Deserialize<Catalogue>(File.ReadAllText(CatalogueFile,Encoding.UTF8));if(next!=null && next.version==1){Games=next;CatalogueTime=stamp;}}catch { }
    }
    static string Canonical(string value) {return (value??"").Replace('/','\\').TrimEnd('\\');}
    static bool IsGameWindow(string exe,string exePath,string cls,string title,string target) {
        if(!String.IsNullOrEmpty(target))return IsGame(exe,target);
        if(Games.profiles!=null)foreach(var profile in Games.profiles)if(!String.IsNullOrEmpty(profile.exePath) && String.Equals(Canonical(exePath),Canonical(profile.exePath),StringComparison.OrdinalIgnoreCase) && profile.@class==(cls??""))return true;
        if(IsGame(exe,null))return true;
        if(Regex.IsMatch(exe,@"^javaw?\.exe$",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant))return Regex.IsMatch(cls??"",@"^(GLFW\d*|LWJGL)$",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant) && Regex.IsMatch(title??"",@"minecraft|lunar client|badlion|feather client",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
        if(String.IsNullOrEmpty(title) || Regex.IsMatch(exe,@"^(steam.*|crash.*|unitycrash.*|.*launcher|.*updater|unins\d*|setup|cef.*|.*helper)\.exe$",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant))return false;
        if(Games.steam!=null)foreach(var game in Games.steam)if(!String.IsNullOrEmpty(game.root) && Canonical(exePath).StartsWith(Canonical(game.root)+"\\",StringComparison.OrdinalIgnoreCase))return true;
        return false;
    }

    // OBS monitor_capture uses this exact interface ID, not DISPLAY1 or an index.
    static Display ReadDisplay(IntPtr monitor) {
        var info=new MonitorInfo();info.Size=Marshal.SizeOf(typeof(MonitorInfo));
        if(monitor==IntPtr.Zero || !GetMonitorInfo(monitor,ref info))return null;
        var device=new DisplayDevice();device.Size=Marshal.SizeOf(typeof(DisplayDevice));
        if(!EnumDisplayDevices(info.DeviceName,0,ref device,1) || String.IsNullOrEmpty(device.DeviceID) || device.DeviceID=="DUMMY")return null;
        int width=info.Bounds.Right-info.Bounds.Left,height=info.Bounds.Bottom-info.Bounds.Top;
        if(width<=0 || height<=0)return null;
        return new Display { id=device.DeviceID,name=String.IsNullOrEmpty(device.DeviceString)?info.DeviceName:device.DeviceString,width=width,height=height,x=info.Bounds.Left,y=info.Bounds.Top,primary=(info.Flags&1)!=0 };
    }
    static List<Display> ListDisplays() {
        var displays=new List<Display>();var ids=new Dictionary<IntPtr,string>();
        if(!EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,delegate(IntPtr monitor,IntPtr dc,ref Rect rect,IntPtr data){
            var display=ReadDisplay(monitor);if(display!=null){displays.Add(display);ids[monitor]=display.id;}return true;
        },IntPtr.Zero))throw new InvalidOperationException("Windows display enumeration failed.");
        MonitorIds.Clear();foreach(var entry in ids)MonitorIds[entry.Key]=entry.Value;
        return displays;
    }
    static string MonitorId(IntPtr window) {
        string id;return MonitorIds.TryGetValue(MonitorFromWindow(window,2),out id)?id:null;
    }
    static bool IsGame(string exe,string target) {
        return !String.IsNullOrEmpty(target)?String.Equals(exe,target,StringComparison.OrdinalIgnoreCase):Regex.IsMatch(exe,@"^(VALORANT.*|cs2|tf_win64|tf|quakelive.*|ddnet.*|r5apex|FortniteClient.*|Overwatch|dota2|RocketLeague|RainbowSix.*)\.exe$",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
    }
    static Window ReadWindow(IntPtr h,bool monitor) {
        if(h==IntPtr.Zero || !IsWindow(h))return null;
        uint pid;GetWindowThreadProcessId(h,out pid);
        using(var process=Process.GetProcessById((int)pid)) {
            var title=new StringBuilder(1024);var cls=new StringBuilder(256);
            GetWindowText(h,title,title.Capacity);GetClassName(h,cls,cls.Capacity);
            string exePath=null;var handle=OpenProcess(0x1000,false,pid);
            if(handle!=IntPtr.Zero)try{var name=new StringBuilder(32768);int length=name.Capacity;if(QueryFullProcessImageName(handle,0,name,ref length))exePath=name.ToString();}finally{CloseHandle(handle);}
            return new Window {hwnd=h.ToInt64(),title=title.ToString(),@class=cls.ToString(),exe=process.ProcessName+".exe",exePath=exePath,monitorId=monitor?MonitorId(h):null};
        }
    }
    static IntPtr FindGame(string target) {
        IntPtr found=IntPtr.Zero;
        EnumWindows(delegate(IntPtr h,IntPtr data){
            try {if(IsWindowVisible(h)){var window=ReadWindow(h,false);if(window!=null && IsGameWindow(window.exe,window.exePath,window.@class,window.title,target)){found=h;return false;}}}catch { }
            return true;
        },IntPtr.Zero);
        return found;
    }
    static int Main(string[] args) {
        Console.OutputEncoding=new UTF8Encoding(false);SetProcessDPIAware();
        var json=new JavaScriptSerializer();
        if(args.Length==1 && args[0]=="--steam-roots") {
            var roots=new List<string>();
            try {using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam")){var root=key==null?null:key.GetValue("SteamPath") as string;if(!String.IsNullOrEmpty(root))roots.Add(root);}}catch { }
            Console.WriteLine(json.Serialize(roots));return 0;
        }
        if(args.Length==1 && args[0]=="--list-windows") {
            var windows=new List<Window>();ListDisplays();
            EnumWindows(delegate(IntPtr h,IntPtr data){try{if(IsWindowVisible(h)){var window=ReadWindow(h,true);if(window!=null && !String.IsNullOrEmpty(window.title) && !String.IsNullOrEmpty(window.exePath))windows.Add(window);}}catch { }return true;},IntPtr.Zero);
            Console.WriteLine(json.Serialize(windows));return 0;
        }
        if(args.Length==1 && args[0]=="--list-displays") {
            try {Console.WriteLine(json.Serialize(ListDisplays()));return 0;}
            catch(Exception error){Console.Error.WriteLine(error.Message);return 1;}
        }
        string target=null;
        for(int i=0;i<args.Length;i+=2){if(i+1>=args.Length){Console.Error.WriteLine("Unsupported or missing window watcher argument.");return 2;}if(args[i]=="--target-exe")target=args[i+1];else if(args[i]=="--catalog")CatalogueFile=args[i+1];else{Console.Error.WriteLine("Unsupported window watcher arguments.");return 2;}}
        string previous=null,previousDisplays=null,previousError=null,displayError=null;IntPtr gameWindow=IntPtr.Zero;DateTime nextGameSearch=DateTime.MinValue,nextDisplays=DateTime.MinValue;List<Display> displays=null;
        while(true) {
            try {
                if(DateTime.UtcNow>=nextDisplays) {
                    RefreshCatalogue();
                    try {displays=ListDisplays();displayError=null;}catch(Exception error){displayError=error.Message;}
                    nextDisplays=DateTime.UtcNow.AddSeconds(2);
                }
                Window foreground=null;try {foreground=ReadWindow(GetForegroundWindow(),true);}catch { }
                if(foreground!=null && IsGameWindow(foreground.exe,foreground.exePath,foreground.@class,foreground.title,target))gameWindow=new IntPtr(foreground.hwnd);
                if((gameWindow==IntPtr.Zero || !IsWindow(gameWindow)) && DateTime.UtcNow>=nextGameSearch){gameWindow=FindGame(target);nextGameSearch=DateTime.UtcNow.AddSeconds(2);}
                Window game=null;
                try {game=ReadWindow(gameWindow,true);if(game!=null && !IsGameWindow(game.exe,game.exePath,game.@class,game.title,target)){gameWindow=IntPtr.Zero;game=null;}}catch {gameWindow=IntPtr.Zero;}
                var displaySignature=json.Serialize(displays);
                // Keep observing the target window after focus leaves it, including moves.
                var signature=json.Serialize(new {foreground,gameWindow=game,displays,displayError});
                if(signature!=previous) {
                    Console.WriteLine(json.Serialize(new {hwnd=foreground==null?0:foreground.hwnd,title=foreground==null?"":foreground.title,@class=foreground==null?"":foreground.@class,exe=foreground==null?"":foreground.exe,exePath=foreground==null?null:foreground.exePath,monitorId=foreground==null?null:foreground.monitorId,gameWindow=game,displays=displaySignature!=previousDisplays || previousError!=null?displays:null,displayError}));
                    previous=signature;previousDisplays=displaySignature;
                }
                previousError=displayError;
            }catch(Exception error){Console.Error.WriteLine(error.Message);}
            Thread.Sleep(350);
        }
    }
}
