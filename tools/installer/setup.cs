using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

// Ember's setup and uninstall program. One source, built twice:
//  - Setup.exe carries the application as a packed resource (Ember.Payload).
//  - Uninstall.exe carries the list of files it may remove (Ember.Files) and
//    ships inside the application folder, so updates bring a matching one.
// Everything is per user: no administrator rights, nothing outside the
// install folder, the user's Start menu, desktop and HKCU. Clips are never touched.
static class Words {
 public static bool English;
 public static string T(string tr,string en){return English?en:tr;}
 public static string Detect(string preferred){
  if(preferred=="tr"||preferred=="en")return preferred;
  return CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="tr"?"tr":"en";
 }
}

// Where Setup writes outside its own folder. With --sandbox every write goes
// into that folder instead, so the real Start menu, desktop and registry stay as
// they are while Setup is being tested.
class Machine {
 public const string UninstallKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Ember";
 public const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
 public readonly string Sandbox,Desktop,Programs,RoamingData,LocalData,Videos;
 readonly string registryFile;
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
 public Machine(string sandbox){
  Sandbox=sandbox;
  if(sandbox==null){Desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);Programs=Environment.GetFolderPath(Environment.SpecialFolder.Programs);RoamingData=Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);LocalData=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);Videos=Environment.GetFolderPath(Environment.SpecialFolder.MyVideos);}
  else{Directory.CreateDirectory(sandbox);Desktop=Path.Combine(sandbox,"Desktop");Programs=Path.Combine(sandbox,"Programs");RoamingData=Path.Combine(sandbox,"Roaming");LocalData=Path.Combine(sandbox,"Local");Videos=Path.Combine(sandbox,"Videos");registryFile=Path.Combine(sandbox,"registry.json");}
 }
 Dictionary<string,Dictionary<string,object>> LoadFake(){if(!File.Exists(registryFile))return new Dictionary<string,Dictionary<string,object>>();return Json.Deserialize<Dictionary<string,Dictionary<string,object>>>(File.ReadAllText(registryFile))??new Dictionary<string,Dictionary<string,object>>();}
 void SaveFake(Dictionary<string,Dictionary<string,object>> data){File.WriteAllText(registryFile,Json.Serialize(data));}
 public object Get(string key,string name){
  if(Sandbox!=null){var data=LoadFake();Dictionary<string,object> values;object value;return data.TryGetValue(key,out values)&&values.TryGetValue(name,out value)?value:null;}
  using(var k=Registry.CurrentUser.OpenSubKey(key))return k==null?null:k.GetValue(name);
 }
 public void Set(string key,string name,object value){
  if(Sandbox!=null){var data=LoadFake();if(!data.ContainsKey(key))data[key]=new Dictionary<string,object>();data[key][name]=value;SaveFake(data);return;}
  using(var k=Registry.CurrentUser.CreateSubKey(key)){if(value is int)k.SetValue(name,value,RegistryValueKind.DWord);else k.SetValue(name,value,RegistryValueKind.String);}
 }
 public void Remove(string key,string name){
  if(Sandbox!=null){var data=LoadFake();if(data.ContainsKey(key)){data[key].Remove(name);SaveFake(data);}return;}
  using(var k=Registry.CurrentUser.OpenSubKey(key,true))if(k!=null)k.DeleteValue(name,false);
 }
 public void RemoveKey(string key){
  if(Sandbox!=null){var data=LoadFake();data.Remove(key);SaveFake(data);return;}
  Registry.CurrentUser.DeleteSubKeyTree(key,false);
 }
 public void Shortcut(string link,string target){
  Directory.CreateDirectory(Path.GetDirectoryName(link));
  Type type=Type.GetTypeFromProgID("WScript.Shell");object shell=Activator.CreateInstance(type),item=null;
  try{
   item=type.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,shell,new object[]{link});Type t=item.GetType();
   t.InvokeMember("TargetPath",BindingFlags.SetProperty,null,item,new object[]{target});
   t.InvokeMember("WorkingDirectory",BindingFlags.SetProperty,null,item,new object[]{Path.GetDirectoryName(target)});
   t.InvokeMember("IconLocation",BindingFlags.SetProperty,null,item,new object[]{target+",0"});
   t.InvokeMember("Description",BindingFlags.SetProperty,null,item,new object[]{"Ember"});
   t.InvokeMember("Save",BindingFlags.InvokeMethod,null,item,null);
  }finally{if(item!=null)Marshal.ReleaseComObject(item);Marshal.ReleaseComObject(shell);}
 }
 // The user's Ember settings, read only, for defaults and the uninstall message.
 public Dictionary<string,object> Settings(){
  try{string file=Path.Combine(RoamingData,"Ember","settings.json");if(!File.Exists(file)||new FileInfo(file).Length>1024*1024)return new Dictionary<string,object>();return Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(file))??new Dictionary<string,object>();}
  catch{return new Dictionary<string,object>();}
 }
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string className,string title);
 // Ember is never closed for the user: its buffer may hold the last minutes.
 public bool EmberRunning(string root){
  if(Sandbox==null&&FindWindow("Chrome_WidgetWin_1","Ember")!=IntPtr.Zero)return true;
  string exe=LongPath(Path.Combine(root,"Ember.exe"));
  foreach(Process p in Process.GetProcessesByName("Ember")){try{if(String.Equals(LongPath(p.MainModule.FileName),exe,StringComparison.OrdinalIgnoreCase))return true;}catch{}finally{p.Dispose();}}
  return false;
 }
 // A folder given in its short 8.3 form (C:\Users\RUNNER~1) names the same
 // file as its long form; compare the long forms.
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern uint GetLongPathName(string shortPath,StringBuilder longPath,uint size);
 static string LongPath(string path){var buffer=new StringBuilder(1024);uint n=GetLongPathName(path,buffer,(uint)buffer.Capacity);return n>0&&n<buffer.Capacity?buffer.ToString():path;}
}

class EmberRunningException:Exception {public EmberRunningException():base("Ember is running."){}}
class UserFacingException:Exception {public UserFacingException(string message):base(message){}}

class Choices {
 public string Target,Language;public bool Desktop=true,StartMenu=true,Launch=true,Minimized,AutoBuffer=true,Silent;public string Sandbox;
}

static class Installer {
 static string Full(string value){
  if(String.IsNullOrWhiteSpace(value)||!System.Text.RegularExpressions.Regex.IsMatch(value,@"^[A-Za-z]:[\\/]"))throw new UserFacingException(Words.T("Tam bir klasör yolu gerekli.","A full folder path is needed."));
  string full=Path.GetFullPath(value).TrimEnd('\\','/');if(full.Length<4)throw new UserFacingException(Words.T("Ember bir sürücünün köküne kurulamaz.","Ember cannot be installed at the root of a drive."));return full;
 }
 public static bool IsEmber(string folder){return File.Exists(Path.Combine(folder,"Ember.exe"));}
 // A folder picked in the dialog gets its own Ember folder unless it already is one.
 public static string ForPick(string picked){
  string full=Path.GetFullPath(picked).TrimEnd('\\');
  if(IsEmber(full)||String.Equals(Path.GetFileName(full),"Ember",StringComparison.OrdinalIgnoreCase)&&(!Directory.Exists(full)||!Directory.EnumerateFileSystemEntries(full).Any()))return full;
  return Path.Combine(full,"Ember");
 }
 static void Move(string source,string target){for(int i=0;;i++){try{Directory.Move(source,target);return;}catch(IOException){if(i>=39)throw;Thread.Sleep(100);}catch(UnauthorizedAccessException){if(i>=39)throw;Thread.Sleep(100);}}}
 static void Remove(string folder){try{if(Directory.Exists(folder))Directory.Delete(folder,true);}catch{}}

 public static void Run(Choices choice,Machine machine,Stream payload,Payload.Header header,Action<string,double?> report,Func<bool> cancelled){
  string target=Full(choice.Target);bool upgrade=IsEmber(target);
  if(!upgrade&&Directory.Exists(target)&&Directory.EnumerateFileSystemEntries(target).Any())throw new UserFacingException(Words.T("Bu klasör boş değil. Boş bir klasör ya da başka bir yer seç.","This folder is not empty. Pick an empty folder or another place."));
  if(machine.EmberRunning(target))throw new EmberRunningException();
  string parent=Path.GetDirectoryName(target),leaf=Path.GetFileName(target),nonce=Guid.NewGuid().ToString("N");
  string staging=Path.Combine(parent,"."+leaf+"-setup-"+nonce),backup=Path.Combine(parent,"."+leaf+"-old-"+nonce);
  Directory.CreateDirectory(parent);
  try{
   long last=0;
   Payload.Extract(payload,header,staging,(done,total)=>{if(done==total||done-last>=4*1024*1024){last=done;report("copy",total>0?(double?)(.92*done/total):null);}},cancelled);
   if(!IsEmber(staging))throw new UserFacingException(Words.T("Kurulum paketi eksik.","The setup package is incomplete."));
   report("place",.94);
   if(upgrade){
    if(machine.EmberRunning(target))throw new EmberRunningException();
    Move(target,backup);
    try{Move(staging,target);}catch{Move(backup,target);throw;}
   }else Move(staging,target);
  }catch{Remove(staging);throw;}
  if(upgrade)Remove(backup);
  report("finish",.97);
  Settle(choice,machine,target,header.total,upgrade);
  report("done",1);
 }

 // Everything after the files: the preferences Ember reads once, Windows sign-in,
 // shortcuts and the entry in Settings > Apps.
 static void Settle(Choices choice,Machine machine,string target,long bytes,bool upgrade){
  var ini=new StringBuilder();
  ini.Append("[Setup]\r\nid={").Append(Guid.NewGuid().ToString().ToUpperInvariant()).Append("}\r\nlanguage=").Append(choice.Language).Append("\r\nlaunch=").Append(choice.Launch?1:0).Append("\r\nlaunchMinimized=").Append(choice.Minimized?1:0).Append("\r\nautoBuffer=").Append(choice.AutoBuffer?1:0).Append("\r\n");
  File.WriteAllText(Path.Combine(target,"installation.ini"),ini.ToString(),new UTF8Encoding(false));
  string exe=Path.Combine(target,"Ember.exe"),run="\""+exe+"\" --startup";
  if(choice.Launch)machine.Set(Machine.RunKey,"Ember",run);
  else{object current=machine.Get(Machine.RunKey,"Ember");if(current is string&&((string)current).IndexOf(exe,StringComparison.OrdinalIgnoreCase)>=0)machine.Remove(Machine.RunKey,"Ember");}
  string desktopLink=Path.Combine(machine.Desktop,"Ember.lnk"),menuFolder=Path.Combine(machine.Programs,"Ember"),menuLink=Path.Combine(menuFolder,"Ember.lnk");
  object location=machine.Get(Machine.UninstallKey,"InstallLocation");
  if(location is string&&String.Equals((string)location,target,StringComparison.OrdinalIgnoreCase)){
   if(Equals(machine.Get(Machine.UninstallKey,"DesktopShortcut"),1)&&!choice.Desktop&&File.Exists(desktopLink))File.Delete(desktopLink);
   if(Equals(machine.Get(Machine.UninstallKey,"StartMenuShortcut"),1)&&!choice.StartMenu){if(File.Exists(menuLink))File.Delete(menuLink);try{Directory.Delete(menuFolder);}catch{}}
  }
  if(choice.Desktop)machine.Shortcut(desktopLink,exe);
  if(choice.StartMenu)machine.Shortcut(menuLink,exe);
  string version=Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
  string key=Machine.UninstallKey,uninstall=Path.Combine(target,"Uninstall.exe");
  machine.Set(key,"DisplayName","Ember");machine.Set(key,"DisplayVersion",version);machine.Set(key,"Publisher","Ember contributors");machine.Set(key,"DisplayIcon",exe);machine.Set(key,"InstallLocation",target);
  machine.Set(key,"UninstallString","\""+uninstall+"\"");machine.Set(key,"QuietUninstallString","\""+uninstall+"\" /S");machine.Set(key,"URLInfoAbout","https://github.com/0x7839332f/ember");
  machine.Set(key,"NoModify",1);machine.Set(key,"NoRepair",1);machine.Set(key,"InstallerLanguage",choice.Language=="en"?1033:1055);machine.Set(key,"DesktopShortcut",choice.Desktop?1:0);machine.Set(key,"StartMenuShortcut",choice.StartMenu?1:0);
  machine.Set(key,"EstimatedSize",(int)Math.Min(int.MaxValue,bytes/1024));
 }
}

static class Uninstaller {
 static readonly string[] VideoTypes={".mp4",".mkv",".mov",".webm"};
 public static string[] Files(){
  using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Ember.Files")){if(stream==null)return null;using(var reader=new StreamReader(stream,Encoding.UTF8))return reader.ReadToEnd().Split(new[]{'\n'},StringSplitOptions.RemoveEmptyEntries).Select(line=>line.Trim()).Where(line=>line.Length>0).ToArray();}
 }
 public static string ClipFolder(Machine machine){object folder;var settings=machine.Settings();return settings.TryGetValue("folder",out folder)&&folder is string&&Path.IsPathRooted((string)folder)?(string)folder:Path.Combine(machine.Videos,"Ember");}
 public static int CountClips(string folder){
  int count=0;if(!Directory.Exists(folder))return 0;var pending=new Stack<KeyValuePair<string,int>>();pending.Push(new KeyValuePair<string,int>(folder,0));
  while(pending.Count>0&&count<100000){var item=pending.Pop();try{foreach(string file in Directory.EnumerateFiles(item.Key))if(VideoTypes.Contains(Path.GetExtension(file).ToLowerInvariant()))count++;if(item.Value<3)foreach(string sub in Directory.EnumerateDirectories(item.Key))pending.Push(new KeyValuePair<string,int>(sub,item.Value+1));}catch{}}
  return count;
 }
 public static string ShortFolder(string folder,Machine machine){
  string videos=machine.Videos.TrimEnd('\\');
  if(folder.StartsWith(videos+"\\",StringComparison.OrdinalIgnoreCase)||String.Equals(folder,videos,StringComparison.OrdinalIgnoreCase))return Words.T("Videolar","Videos")+folder.Substring(videos.Length);
  return folder;
 }
 static bool Inside(string path,string root){string a=Path.GetFullPath(path).TrimEnd('\\'),b=Path.GetFullPath(root).TrimEnd('\\');return String.Equals(a,b,StringComparison.OrdinalIgnoreCase)||a.StartsWith(b+"\\",StringComparison.OrdinalIgnoreCase);}
 static void Delete(string file){for(int i=0;i<20;i++){try{if(File.Exists(file)){File.SetAttributes(file,FileAttributes.Normal);File.Delete(file);}return;}catch(IOException){Thread.Sleep(100);}catch(UnauthorizedAccessException){Thread.Sleep(100);}}}
 public static void Run(string root,Machine machine,bool removeSettings,Action<double?> report){
  if(!Installer.IsEmber(root)&&!File.Exists(Path.Combine(root,"installation.ini")))throw new UserFacingException(Words.T("Bu klasörde Ember bulunamadı.","Ember was not found in this folder."));
  if(machine.EmberRunning(root))throw new EmberRunningException();
  string[] files=Files()??new string[0];var directories=new HashSet<string>(StringComparer.OrdinalIgnoreCase);int done=0;
  foreach(string relative in files.Concat(new[]{"installation.ini","Uninstall.exe"})){
   string safe=Payload.SafeRelative(relative);Delete(Path.Combine(root,safe.Replace('/','\\')));
   for(string dir=Path.GetDirectoryName(safe.Replace('/','\\'));!String.IsNullOrEmpty(dir);dir=Path.GetDirectoryName(dir))directories.Add(dir);
   if(++done%50==0)report((double)done/(files.Length+2)*.9);
  }
  foreach(string dir in directories.OrderByDescending(d=>d.Count(c=>c=='\\')))try{Directory.Delete(Path.Combine(root,dir));}catch{}
  try{Directory.Delete(root);}catch{}
  report(.95);
  string exe=Path.Combine(root,"Ember.exe");object run=machine.Get(Machine.RunKey,"Ember");
  if(run is string&&((string)run).IndexOf(exe,StringComparison.OrdinalIgnoreCase)>=0)machine.Remove(Machine.RunKey,"Ember");
  object location=machine.Get(Machine.UninstallKey,"InstallLocation");
  if(location is string&&String.Equals(((string)location).TrimEnd('\\'),root.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase)){
   if(Equals(machine.Get(Machine.UninstallKey,"DesktopShortcut"),1))Delete(Path.Combine(machine.Desktop,"Ember.lnk"));
   if(Equals(machine.Get(Machine.UninstallKey,"StartMenuShortcut"),1)){Delete(Path.Combine(machine.Programs,"Ember","Ember.lnk"));try{Directory.Delete(Path.Combine(machine.Programs,"Ember"));}catch{}}
   machine.RemoveKey(Machine.UninstallKey);
  }
  // Settings only when asked, and never a clip folder that lives among them.
  if(removeSettings){
   string data=Path.Combine(machine.RoamingData,"Ember"),clips=ClipFolder(machine);
   if(Directory.Exists(data)){if(Inside(clips,data)||Inside(data,clips))Delete(Path.Combine(data,"settings.json"));else try{Directory.Delete(data,true);}catch{}}
  }
  report(1);
 }
}

// The window for both programs. Pages swap their controls; the frame stays.
class SetupWindow:Frame {
 readonly Machine machine;readonly Choices choice;readonly bool uninstall;readonly string root;
 readonly Payload.Header header;readonly Func<Stream> openPayload;
 readonly List<Control> page=new List<Control>();
 volatile bool cancelRequested;bool working;string finishedTarget;
 public SetupWindow(Machine machine,Choices choice,Payload.Header header,Func<Stream> openPayload):base(""){this.machine=machine;this.choice=choice;this.header=header;this.openPayload=openPayload;ShowChoose();}
 public SetupWindow(Machine machine,string root):base(""){this.machine=machine;this.root=root;uninstall=true;choice=new Choices();ShowConfirm();}
 void Clear(){foreach(Control c in page){Controls.Remove(c);c.Dispose();}page.Clear();AcceptButton=null;CancelButton=null;Caption=Words.T("Ember kurulumu","Ember setup");Text=Caption;Invalidate();}
 T Add<T>(T control)where T:Control{page.Add(control);Controls.Add(control);return control;}
 // Pages are laid out at 100% and then grown to the display scale in one step.
 void Fit(){foreach(Control c in page)c.Scale(new SizeF(S,S));}
 void Heading(string title,string text){Add(Line(title,40,108,540,34,20,true,Look.Text));if(text!=null)Add(Line(text,40,146,540,44,13.5f,false,Look.Mut));}
 FlatButton ButtonAt(string text,bool primary,int right){var b=Add(new FlatButton(text,primary));b.Location=new Point(right-b.Width,358);return b;}
 static string Bytes(long bytes){double gb=bytes/1e9;return gb>=1?gb.ToString(gb>=10?"0":"0.#",CultureInfo.CurrentCulture)+" GB":Math.Max(1,Math.Round(bytes/1e6))+" MB";}
 protected override void OnFormClosing(FormClosingEventArgs e){if(working){e.Cancel=true;if(!uninstall)cancelRequested=true;}base.OnFormClosing(e);}
 protected override bool ProcessCmdKey(ref Message msg,Keys keys){if(keys==Keys.Escape&&!working){Close();return true;}return base.ProcessCmdKey(ref msg,keys);}

 // ---- Setup ------------------------------------------------------------------
 void ShowChoose(){
  Clear();bool upgrade=Installer.IsEmber(choice.Target);
  Heading(upgrade?Words.T("Ember güncellensin mi?","Update Ember?"):Words.T("Son dakikaları kaçırma","Never miss the last minutes"),upgrade?Words.T("Yeni sürüm eskisinin yerine kurulur. Kliplerin ve ayarların olduğu gibi kalır.","The new version replaces the old one. Your clips and settings stay as they are."):Words.T("Ember arka planda kaydeder. Tuşa bastığında az önce olan klip olur.","Ember records in the background. Press the key and what just happened becomes a clip."));
  Add(Line(Words.T("Kurulacak yer","Install to"),40,188,300,20,13,false,Look.Mut));
  var path=Add(new PathBox{Text=choice.Target,Location=new Point(40,212),Size=new Size(455,40)});
  var change=Add(new FlatButton(Words.T("Değiştir","Change"),false));change.Location=new Point(580-change.Width,212);path.Width=580-change.Width-8-40;
  change.Click+=delegate{using(var dialog=new FolderBrowserDialog{Description=Words.T("Ember’ın kurulacağı klasörü seç.","Choose where to install Ember."),SelectedPath=Directory.Exists(choice.Target)?choice.Target:Path.GetDirectoryName(choice.Target)}){if(dialog.ShowDialog(this)==DialogResult.OK){choice.Target=Installer.ForPick(dialog.SelectedPath);ShowChoose();}}};
  var desktop=Add(new TickBox(Words.T("Masaüstüne kısayol koy","Put a shortcut on the desktop"),null,choice.Desktop));desktop.Location=new Point(40,270);desktop.CheckedChanged+=delegate{choice.Desktop=desktop.Checked;};
  var launch=Add(new TickBox(Words.T("Windows açılınca başlat","Start with Windows"),null,choice.Launch));launch.Location=new Point(40,302);launch.CheckedChanged+=delegate{choice.Launch=launch.Checked;};
  Add(Line(Words.T("Yaklaşık "+Bytes(header.total)+" yer gerekir","Needs about "+Bytes(header.total)),40,370,300,20,13,false,Look.Mut));
  var install=ButtonAt(upgrade?Words.T("Güncelle","Update"):Words.T("Kur","Install"),true,580);install.Click+=delegate{Start();};AcceptButton=install;
  var lang=Add(new LinkLabel{Text="TR | EN",Location=new Point(500,10),Size=new Size(70,20),Font=Look.Font(12.5f,false),LinkColor=Look.Mut,ActiveLinkColor=Look.Text,BackColor=Look.Bg,LinkBehavior=LinkBehavior.NeverUnderline,TextAlign=ContentAlignment.MiddleRight,TabStop=false});
  lang.VisitedLinkColor=Look.Text;lang.Links.Clear();lang.Links.Add(0,2,"tr").Visited=!Words.English;lang.Links.Add(5,2,"en").Visited=Words.English;lang.LinkClicked+=(s,e)=>{choice.Language=(string)e.Link.LinkData;Words.English=choice.Language=="en";ShowChoose();};
  lang.AccessibleName=Words.T("Dil","Language");
  Fit();install.Select();
 }
 void Start(){
  string failure=null;
  try{if(!Installer.IsEmber(choice.Target)&&Directory.Exists(choice.Target)&&Directory.EnumerateFileSystemEntries(choice.Target).Any())failure=Words.T("Bu klasör boş değil. Boş bir klasör ya da başka bir yer seç.","This folder is not empty. Pick an empty folder or another place.");}catch(Exception e){failure=e.Message;}
  if(failure!=null){ShowError(failure,ShowChoose);return;}
  if(machine.EmberRunning(choice.Target)){ShowRunning(ShowChoose,Start);return;}
  Clear();bool upgrade=Installer.IsEmber(choice.Target);
  Heading(upgrade?Words.T("Güncelleniyor","Updating"):Words.T("Kuruluyor","Installing"),Words.T("Bir şey yapman gerekmiyor.","Nothing for you to do."));
  var bar=Add(new TickBar{Location=new Point(40,206),Size=new Size(540,32),Value=0});
  var phase=Add(Line(Words.T("Dosyalar açılıyor","Unpacking files"),40,252,400,20,13,false,Look.Mut));
  var percent=Add(Line("%0",480,252,100,20,13,false,Look.Mut));percent.TextAlign=ContentAlignment.TopRight;
  var cancel=ButtonAt(Words.T("Vazgeç","Cancel"),false,580);cancel.Click+=delegate{cancelRequested=true;cancel.Enabled=false;};Fit();
  working=true;cancelRequested=false;
  Action<string,double?> report=(step,value)=>{try{BeginInvoke(new Action(delegate{
   bar.Value=value;percent.Text=value.HasValue?"%"+Math.Round(value.Value*100):"";
   if(step=="copy")phase.Text=Words.T("Kayıt motoru ve uygulama kopyalanıyor","Copying the app and recording engine");
   else if(step=="place"||step=="finish"){phase.Text=Words.T("Kısayollar hazırlanıyor","Setting up shortcuts");cancel.Enabled=false;}
  }));}catch(InvalidOperationException){}};
  var worker=new Thread(delegate(){
   Exception error=null;
   try{using(var payload=openPayload()){Payload.ReadHeader(payload);Installer.Run(choice,machine,payload,header,report,()=>cancelRequested);}}catch(Exception e){error=e;}
   try{BeginInvoke(new Action(delegate{
    working=false;
    if(error==null){finishedTarget=choice.Target;ShowDone();}
    else if(error is OperationCanceledException)ShowChoose();
    else if(error is EmberRunningException)ShowRunning(ShowChoose,Start);
    else ShowError(error.Message,Start);
   }));}catch(InvalidOperationException){}
  }){IsBackground=true};
  worker.Start();
 }
 void ShowDone(){
  Clear();Heading(Words.T("Ember hazır","Ember is ready"),Words.T("Başlat menüsünde “Ember” diye aratarak da açabilirsin.","You can also find it by searching “Ember” in the Start menu."));
  Add(new TickBar{Location=new Point(40,206),Size=new Size(540,32),Value=1});
  var open=ButtonAt(Words.T("Ember’ı aç","Open Ember"),true,580);
  var close=ButtonAt(Words.T("Kapat","Close"),false,open.Left-8);close.Click+=delegate{Close();};
  open.Click+=delegate{Launch(finishedTarget,machine);Close();};AcceptButton=open;CancelButton=close;Fit();open.Select();
 }
 public static void Launch(string target,Machine machine){
  string exe=Path.Combine(target,"Ember.exe");
  if(machine.Sandbox!=null){File.AppendAllText(Path.Combine(machine.Sandbox,"launched.txt"),exe+Environment.NewLine);return;}
  try{Process.Start(new ProcessStartInfo{FileName=exe,WorkingDirectory=target,UseShellExecute=false});}catch{}
 }

 // ---- Uninstall --------------------------------------------------------------
 void ShowConfirm(){
  Clear();string folder=Uninstaller.ClipFolder(machine);int clips=Uninstaller.CountClips(folder);string place=Uninstaller.ShortFolder(folder,machine);
  Heading(Words.T("Ember kaldırılsın mı?","Uninstall Ember?"),clips>0?Words.T("Yalnız uygulama silinir. "+clips+" klibin "+place+" klasöründe kalır.","Only the app is removed. Your "+clips+" clips stay in "+place+"."):Words.T("Yalnız uygulama silinir. Klip klasörüne dokunulmaz.","Only the app is removed. The clip folder is left alone."));
  var settings=Add(new TickBox(Words.T("Ayarlarımı da sil","Also delete my settings"),Words.T("İşaretlemezsen, yeniden kurduğunda her şey aynı gelir.","If you leave this off, everything is the same when you reinstall."),false));settings.Location=new Point(40,200);
  var remove=ButtonAt(Words.T("Kaldır","Uninstall"),true,580);var cancel=ButtonAt(Words.T("Vazgeç","Cancel"),false,remove.Left-8);
  cancel.Click+=delegate{Close();};CancelButton=cancel;remove.Click+=delegate{StartRemove(settings.Checked);};Fit();cancel.Select();
 }
 void StartRemove(bool removeSettings){
  if(machine.EmberRunning(root)){ShowRunning(ShowConfirm,()=>StartRemove(removeSettings));return;}
  Clear();Heading(Words.T("Kaldırılıyor","Uninstalling"),Words.T("Bir şey yapman gerekmiyor.","Nothing for you to do."));
  var bar=Add(new TickBar{Location=new Point(40,206),Size=new Size(540,32),Value=0});Fit();working=true;
  var worker=new Thread(delegate(){
   Exception error=null;try{Uninstaller.Run(root,machine,removeSettings,value=>{try{BeginInvoke(new Action(delegate{bar.Value=value;}));}catch(InvalidOperationException){}});}catch(Exception e){error=e;}
   try{BeginInvoke(new Action(delegate{working=false;if(error==null)ShowRemoved();else if(error is EmberRunningException)ShowRunning(ShowConfirm,()=>StartRemove(removeSettings));else ShowError(error.Message,ShowConfirm);}));}catch(InvalidOperationException){}
  }){IsBackground=true};worker.Start();
 }
 void ShowRemoved(){
  Clear();Heading(Words.T("Ember kaldırıldı","Ember is uninstalled"),Words.T("Kliplerin yerinde duruyor.","Your clips are where they were."));
  var close=ButtonAt(Words.T("Kapat","Close"),true,580);close.Click+=delegate{Close();};AcceptButton=close;CancelButton=close;Fit();close.Select();
 }

 // ---- Pictures of every page, for comparing with the design ----------------
 public void Shot(string folder,string prefix){
  Opacity=0;Show();
  Action<string> save=name=>{Application.DoEvents();using(var image=new Bitmap(Width,Height)){DrawToBitmap(image,new Rectangle(0,0,Width,Height));image.Save(Path.Combine(folder,prefix+name+".png"),System.Drawing.Imaging.ImageFormat.Png);}};
  if(!uninstall){
   save("choose");
   Clear();Heading(Words.T("Kuruluyor","Installing"),Words.T("Bir şey yapman gerekmiyor.","Nothing for you to do."));Add(new TickBar{Location=new Point(40,206),Size=new Size(540,32),Value=.62});Add(Line(Words.T("Kayıt motoru ve uygulama kopyalanıyor","Copying the app and recording engine"),40,252,400,20,13,false,Look.Mut));var p=Add(Line("%62",480,252,100,20,13,false,Look.Mut));p.TextAlign=ContentAlignment.TopRight;ButtonAt(Words.T("Vazgeç","Cancel"),false,580);Fit();save("working");
   finishedTarget=choice.Target;ShowDone();save("done");
   ShowRunning(ShowChoose,ShowChoose);save("running");
   ShowError(Words.T("Bu klasör boş değil. Boş bir klasör ya da başka bir yer seç.","This folder is not empty. Pick an empty folder or another place."),ShowChoose);save("error");
  }else{ShowConfirm();save("confirm");ShowRemoved();save("removed");}
  Close();
 }

 // ---- Shared pages -----------------------------------------------------------
 void ShowRunning(Action back,Action retry){
  Clear();Heading(Words.T("Ember açık","Ember is running"),Words.T("İstediğin klibi kaydet, sonra tepsideki Ember menüsünden Çıkış’ı seç ve Tekrar dene’ye bas. Ember’ı senin yerine kapatmıyoruz, kayıttaki son dakikalar silinmesin.","Save any clip you want, then choose Exit from Ember’s tray menu and press Try again. Setup does not close Ember for you, so the last minutes being recorded are not lost."));
  var again=ButtonAt(Words.T("Tekrar dene","Try again"),true,580);var cancel=ButtonAt(Words.T("Vazgeç","Cancel"),false,again.Left-8);
  again.Click+=delegate{retry();};cancel.Click+=delegate{back();};AcceptButton=again;CancelButton=cancel;Fit();again.Select();
 }
 void ShowError(string message,Action retry){
  Clear();Heading(uninstall?Words.T("Kaldırılamadı","Could not uninstall"):Words.T("Kurulamadı","Could not install"),null);
  var details=Add(new TextBox{Text=message,Multiline=true,ReadOnly=true,BorderStyle=BorderStyle.None,BackColor=Look.Bg,ForeColor=Look.Mut,Font=Look.Font(13.5f,false),Location=new Point(40,148),Size=new Size(540,180),ScrollBars=ScrollBars.Vertical,TabStop=false});
  var again=ButtonAt(Words.T("Tekrar dene","Try again"),true,580);var close=ButtonAt(Words.T("Kapat","Close"),false,again.Left-8);
  again.Click+=delegate{retry();};close.Click+=delegate{Close();};AcceptButton=again;CancelButton=close;Fit();again.Select();
 }

 // The install folder, shown like a field.
 class PathBox:Control {
  public PathBox(){SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);Font=Look.Font(14,false);}
  protected override void OnTextChanged(EventArgs e){Invalidate();base.OnTextChanged(e);}
  protected override void OnPaint(PaintEventArgs e){
   var g=e.Graphics;g.Clear(Look.Bg);g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;float s=g.DpiX/96f;
   using(var path=Look.Rounded(new RectangleF(0,0,Width-1,Height-1),7*s))using(var brush=new SolidBrush(Look.Up))g.FillPath(brush,path);
   string shown=Text;string profile=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);if(shown.StartsWith(profile+"\\",StringComparison.OrdinalIgnoreCase))shown=shown.Substring(profile.Length+1);
   TextRenderer.DrawText(g,shown,Font,new Rectangle((int)(12*s),0,Width-(int)(24*s),Height),Look.Text,TextFormatFlags.Left|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.PathEllipsis|TextFormatFlags.NoPrefix);
  }
 }
}

static class Program {
 [DllImport("kernel32.dll")] static extern bool AttachConsole(int process);
 static string Option(string[] args,string name){foreach(string a in args)if(a.StartsWith(name,StringComparison.OrdinalIgnoreCase))return a.Substring(name.Length);return null;}
 static bool Flag(string value,bool fallback){return value=="1"?true:value=="0"?false:fallback;}
 static bool Setting(Dictionary<string,object> settings,string key,bool fallback){object value;return settings.TryGetValue(key,out value)&&value is bool?(bool)value:fallback;}
 static Stream OpenPayload(){return Assembly.GetExecutingAssembly().GetManifestResourceStream("Ember.Payload");}
 static bool Supported(){
  if(!Environment.Is64BitOperatingSystem)return false;
  try{using(var key=Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion")){object major=key==null?null:key.GetValue("CurrentMajorVersionNumber");return major is int&&(int)major>=10;}}catch{return false;}
 }
 [STAThread] static int Main(string[] raw){
  try{Console.SetError(new StreamWriter(Console.OpenStandardError(),new UTF8Encoding(false)){AutoFlush=true});}catch{}
  // NSIS-style "/D=C:\Some Folder" may arrive unquoted, split at its spaces.
  var list=new List<string>();for(int i=0;i<raw.Length;i++){if(raw[i].StartsWith("/D=",StringComparison.OrdinalIgnoreCase)){string folder=raw[i];while(i+1<raw.Length&&!raw[i+1].StartsWith("/")&&!raw[i+1].StartsWith("--"))folder+=" "+raw[++i];list.Add(folder);continue;}list.Add(raw[i]);}
  string[] args=list.ToArray();
  bool silent=args.Any(a=>a.Equals("/S",StringComparison.OrdinalIgnoreCase));
  int sandboxAt=Array.FindIndex(args,a=>a=="--sandbox");string sandbox=sandboxAt>=0&&sandboxAt+1<args.Length?Path.GetFullPath(args[sandboxAt+1]):null;
  var machine=new Machine(sandbox);var settings=machine.Settings();
  object savedLanguage;Words.English=Words.Detect(Option(args,"/LANG=")??(settings.TryGetValue("language",out savedLanguage)?savedLanguage as string:null))=="en";
  if(!Supported()){if(!silent){Look.Start();MessageBox.Show(Words.T("Ember, 64 bit Windows 10 ya da Windows 11 ister.","Ember needs 64-bit Windows 10 or Windows 11."),"Ember",MessageBoxButtons.OK,MessageBoxIcon.Stop);}return 3;}
  using(var probe=OpenPayload()){if(probe!=null)return RunSetup(args,silent,machine,settings);}
  return RunUninstall(args,silent,machine,raw);
 }
 static int RunSetup(string[] args,bool silent,Machine machine,Dictionary<string,object> settings){
  var choice=new Choices{Language=Words.English?"en":"tr",Sandbox=machine.Sandbox,Silent=silent};
  object location=machine.Get(Machine.UninstallKey,"InstallLocation");
  choice.Target=Option(args,"/D=")??(location is string&&Installer.IsEmber((string)location)?(string)location:Path.Combine(machine.LocalData,"Programs","Ember"));
  choice.Launch=Flag(Option(args,"/LAUNCH="),Setting(settings,"launch",true));
  choice.Minimized=Flag(Option(args,"/MINIMIZED="),Setting(settings,"launchMinimized",false));
  choice.AutoBuffer=Flag(Option(args,"/AUTOBUFFER="),Setting(settings,"autoBuffer",true));
  object desktopBefore=machine.Get(Machine.UninstallKey,"DesktopShortcut");
  choice.Desktop=Flag(Option(args,"/DESKTOP="),desktopBefore is int?(int)desktopBefore==1:true);
  choice.StartMenu=Flag(Option(args,"/STARTMENU="),true);
  Payload.Header header;using(var payload=OpenPayload())header=Payload.ReadHeader(payload);
  if(silent){
   try{using(var payload=OpenPayload()){Payload.ReadHeader(payload);Installer.Run(choice,machine,payload,header,(s,v)=>{},()=>false);}return 0;}
   catch(EmberRunningException){return 2;}catch(Exception error){Console.Error.WriteLine(error.Message);return 1;}
  }
  Look.Start();
  int shotAt=Array.FindIndex(args,a=>a=="--shot");
  if(shotAt>=0){string folder=args[shotAt+1];using(var window=new SetupWindow(machine,choice,header,OpenPayload))window.Shot(folder,"setup-");using(var window=new SetupWindow(machine,choice.Target))window.Shot(folder,"uninstall-");return 0;}
  using(var window=new SetupWindow(machine,choice,header,OpenPayload))Application.Run(window);return 0;
 }
 // Uninstall.exe cannot delete itself while it runs, so it hands over to a copy
 // in the temporary folder, which removes the app and then itself.
 static int RunUninstall(string[] args,bool silent,Machine machine,string[] raw){
  if(Uninstaller.Files()==null){Console.Error.WriteLine("This program has nothing to install or remove.");return 1;}
  int fromAt=Array.FindIndex(args,a=>a=="--uninstall-from");
  if(fromAt<0){
   string root=Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location),copy=Path.Combine(Path.GetTempPath(),"ember-uninstall-"+Guid.NewGuid().ToString("N")+".exe");
   File.Copy(Assembly.GetExecutingAssembly().Location,copy);
   string forwarded=String.Join(" ",raw.Select(a=>"\""+a.Replace("\"","")+"\""));
   using(var child=Process.Start(new ProcessStartInfo{FileName=copy,Arguments="--uninstall-from \""+root+"\" "+forwarded,UseShellExecute=false,WorkingDirectory=Path.GetTempPath()})){if(silent){child.WaitForExit();return child.ExitCode;}}
   return 0;
  }
  string target=Path.GetFullPath(args[fromAt+1]).TrimEnd('\\');int code=0;
  try{
   if(silent){try{Uninstaller.Run(target,machine,args.Any(a=>a.Equals("/SETTINGS=1",StringComparison.OrdinalIgnoreCase)),v=>{});}catch(EmberRunningException){code=2;}catch(Exception error){Console.Error.WriteLine(error.Message);code=1;}}
   else{Look.Start();using(var window=new SetupWindow(machine,target))Application.Run(window);}
  }finally{
   string self=Assembly.GetExecutingAssembly().Location;
   // The Uninstall.exe that started this copy is still waiting on it, so that
   // file and the then empty folder go a moment later, together with this copy.
   string original=Path.Combine(target,"Uninstall.exe"),app=Path.Combine(target,"Ember.exe"),cleanup=!File.Exists(app)?"if not exist \""+app+"\" (del /f /q \""+original+"\" & rmdir \""+target+"\") & ":"";
   if(Path.GetFileName(self).StartsWith("ember-uninstall-",StringComparison.OrdinalIgnoreCase))try{Process.Start(new ProcessStartInfo{FileName=Path.Combine(Environment.SystemDirectory,"cmd.exe"),Arguments="/c ping -n 3 127.0.0.1 >nul & "+cleanup+"del /f /q \""+self+"\"",CreateNoWindow=true,UseShellExecute=false,WorkingDirectory=Path.GetTempPath()});}catch{}
  }
  return code;
 }
}
