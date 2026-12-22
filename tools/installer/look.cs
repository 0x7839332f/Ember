using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// Ember's look for the small native windows: setup, uninstall and the update
// helper. The same colours, mark and tick bar as the app, drawn with GDI+.
static class Look {
 public static readonly Color Bg=Rgb(0x1b1c1b),Up=Rgb(0x232523),Hi=Rgb(0x2c2e2b),HiHover=Rgb(0x363935),Off=Rgb(0x434741),Line=Rgb(0x30332f),Text=Rgb(0xeceee9),Mut=Rgb(0xa5a9a2),Ember=Rgb(0xf25c2e),EmberHover=Rgb(0xf4704a),Ink=Rgb(0x1c0b04),Danger=Rgb(0xef6a5a);
 static Color Rgb(int value){return Color.FromArgb(255,(value>>16)&255,(value>>8)&255,value&255);}
 // Sizes are given in pixels at 100% scale; fonts in points follow the display scale.
 public static Font Font(float px,bool bold){return new Font("Segoe UI",px*.75f,bold?FontStyle.Bold:FontStyle.Regular);}
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 public static void Start(){try{SetProcessDPIAware();}catch{}Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);}
 public static GraphicsPath Rounded(RectangleF r,float radius){
  var path=new GraphicsPath();float d=Math.Min(radius*2,Math.Min(r.Width,r.Height));
  if(d<=0){path.AddRectangle(r);return path;}
  path.AddArc(r.X,r.Y,d,d,180,90);path.AddArc(r.Right-d,r.Y,d,d,270,90);path.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);path.AddArc(r.X,r.Bottom-d,d,d,90,90);path.CloseFigure();return path;
 }
 // The mark on a 52-unit grid: a burning ember with the last minutes cut away.
 public static void Mark(Graphics g,RectangleF r){
  var state=g.Save();g.SmoothingMode=SmoothingMode.AntiAlias;g.TranslateTransform(r.X,r.Y);g.ScaleTransform(r.Width/52f,r.Height/52f);g.TranslateTransform(-6,-6);
  using(var left=new GraphicsPath())using(var right=new GraphicsPath())using(var ash=new SolidBrush(Text))using(var ember=new SolidBrush(Ember)){
   left.AddArc(8,8,48,48,-77.97f,-204.06f);left.CloseFigure();right.AddArc(8,8,48,48,-65.38f,130.76f);right.CloseFigure();
   g.FillPath(ash,left);g.FillPath(ember,right);
  }
  g.Restore(state);
 }
 // Held time, one tick per slice: lit ticks stand tall in ember, the rest sit low.
 public static void Ticks(Graphics g,RectangleF r,int count,double lit,int litFrom){
  var state=g.Save();g.SmoothingMode=SmoothingMode.AntiAlias;float step=r.Width/count,bar=Math.Max(2f,Math.Min(4f,step*.45f));
  using(var on=new SolidBrush(Ember))using(var off=new SolidBrush(Off))for(int i=0;i<count;i++){
   bool isOn=i>=litFrom&&i<lit;float x=r.X+i*step+(step-bar)/2;
   var rect=isOn?new RectangleF(x,r.Y,bar,r.Height):new RectangleF(x,r.Y+r.Height*.28f,bar,r.Height*.44f);
   using(var path=Rounded(rect,1))g.FillPath(isOn?on:off,path);
  }
  g.Restore(state);
 }
}

// A flat button: graphite, or ember for the one main action.
class FlatButton:Button {
 public bool Primary; bool hover;
 public FlatButton(string text,bool primary){Text=text;Primary=primary;SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);FlatStyle=FlatStyle.Flat;Font=Look.Font(14,true);Cursor=Cursors.Hand;Size=new Size(Math.Max(76,(int)Math.Ceiling(TextRenderer.MeasureText(text,Font).Width/Frame.DeviceScale())+36),40);}
 protected override void OnMouseEnter(EventArgs e){hover=true;Invalidate();base.OnMouseEnter(e);}
 protected override void OnMouseLeave(EventArgs e){hover=false;Invalidate();base.OnMouseLeave(e);}
 protected override void OnPaint(PaintEventArgs e){
  var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.Clear(Parent==null?Look.Bg:Parent.BackColor);float s=g.DpiX/96f;
  Color fill=Primary?(hover?Look.EmberHover:Look.Ember):(hover?Look.HiHover:Look.Hi),ink=Primary?Look.Ink:Look.Text;
  if(!Enabled){fill=Color.FromArgb(110,fill);ink=Color.FromArgb(140,ink);}
  var box=new RectangleF(1,1,Width-2,Height-2);using(var path=Look.Rounded(box,7*s))using(var brush=new SolidBrush(fill))g.FillPath(brush,path);
  if(Focused&&ShowFocusCues)using(var path=Look.Rounded(new RectangleF(1.5f,1.5f,Width-3,Height-3),7*s))using(var pen=new Pen(Primary?Look.Text:Look.Ember,2*s))g.DrawPath(pen,path);
  TextRenderer.DrawText(g,Text,Font,ClientRectangle,ink,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix);
 }
}

// The square tick box with a line of text and an optional hint below it.
class TickBox:CheckBox {
 public string Hint; readonly Font hintFont=Look.Font(12.5f,false);
 public TickBox(string text,string hint,bool value){Text=text;Hint=hint;Checked=value;SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);Font=Look.Font(14,false);Cursor=Cursors.Hand;AutoSize=false;Size=new Size(460,hint==null?24:44);}
 protected override void OnPaint(PaintEventArgs e){
  var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.Clear(Parent==null?Look.Bg:Parent.BackColor);float s=g.DpiX/96f,size=20*s;
  var box=new RectangleF(1,2*s,size,size);
  using(var path=Look.Rounded(box,5*s)){
   if(Checked){using(var brush=new SolidBrush(Enabled?Look.Ember:Look.Off))g.FillPath(brush,path);using(var pen=new Pen(Look.Ink,2.2f*s){StartCap=LineCap.Round,EndCap=LineCap.Round,LineJoin=LineJoin.Round})g.DrawLines(pen,new[]{new PointF(box.X+5*s,box.Y+10.5f*s),new PointF(box.X+8.6f*s,box.Y+14*s),new PointF(box.X+15*s,box.Y+6.5f*s)});}
   else{using(var brush=new SolidBrush(Look.Up))g.FillPath(brush,path);using(var pen=new Pen(Look.Off,1.5f*s))g.DrawPath(pen,path);}
   if(Focused&&ShowFocusCues)using(var focus=Look.Rounded(new RectangleF(box.X-1,box.Y-1,box.Width+2,box.Height+2),6*s))using(var pen=new Pen(Look.Text,1.5f*s))g.DrawPath(pen,focus);
  }
  int x=(int)(31*s);
  TextRenderer.DrawText(g,Text,Font,new Rectangle(x,(int)(1*s),Width-x,(int)(22*s)),Enabled?Look.Text:Look.Mut,TextFormatFlags.Left|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix);
  if(Hint!=null)TextRenderer.DrawText(g,Hint,hintFont,new Rectangle(x,(int)(23*s),Width-x,(int)(20*s)),Look.Mut,TextFormatFlags.Left|TextFormatFlags.Top|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix|TextFormatFlags.EndEllipsis);
 }
 protected override void Dispose(bool disposing){if(disposing)hintFont.Dispose();base.Dispose(disposing);}
}

// The tick bar as a control. A null value sweeps a short run of ticks while
// the length of the work is unknown.
class TickBar:Control {
 double? value; readonly Timer timer=new Timer{Interval=40}; readonly System.Diagnostics.Stopwatch clock=System.Diagnostics.Stopwatch.StartNew();
 public int Count=72;
 public TickBar(){SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);timer.Tick+=delegate{Invalidate();};}
 public double? Value{get{return value;}set{this.value=value;timer.Enabled=Visible&&!value.HasValue;Invalidate();}}
 protected override void OnVisibleChanged(EventArgs e){timer.Enabled=Visible&&!value.HasValue;base.OnVisibleChanged(e);}
 protected override void OnPaint(PaintEventArgs e){
  var g=e.Graphics;g.Clear(Parent==null?Look.Bg:Parent.BackColor);var r=new RectangleF(0,0,Width,Height);
  if(value.HasValue)Look.Ticks(g,r,Count,Math.Round(Math.Max(0,Math.Min(1,value.Value))*Count),0);
  else{int run=Count/5;double t=clock.Elapsed.TotalSeconds/1.6;int from=(int)Math.Round((Count-run)*(.5-.5*Math.Cos(Math.PI*t)));Look.Ticks(g,r,Count,from+run,from);}
 }
 protected override void Dispose(bool disposing){if(disposing)timer.Dispose();base.Dispose(disposing);}
}

// The window frame: dark, rounded by Windows 11, with a small title line, a
// close button and the mark with the name. Pages add their own controls below.
class Frame:Form {
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window,int attribute,ref int value,int size);
 [DllImport("user32.dll")] static extern bool ReleaseCapture();
 [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr window,int message,IntPtr wParam,IntPtr lParam);
 public readonly FlatButton CloseButton; readonly Font captionFont=Look.Font(12.5f,false),nameFont=Look.Font(24,true);
 public string Caption; public bool ShowBrand=true; public readonly float S;
 public Frame(string caption){
  Caption=caption;Text=caption;FormBorderStyle=FormBorderStyle.None;AutoScaleMode=AutoScaleMode.None;S=DeviceScale();ClientSize=new Size((int)(620*S),(int)(430*S));
  BackColor=Look.Bg;ForeColor=Look.Text;Font=Look.Font(14,false);StartPosition=FormStartPosition.CenterScreen;DoubleBuffered=true;KeyPreview=true;
  try{Icon=Icon.ExtractAssociatedIcon(System.Reflection.Assembly.GetExecutingAssembly().Location);}catch{}
  CloseButton=new CloseGlyph{Location=new Point((int)(576*S),(int)(4*S)),Size=new Size((int)(36*S),(int)(30*S)),TabStop=false};CloseButton.Click+=delegate{Close();};Controls.Add(CloseButton);
  MouseDown+=(sender,e)=>{if(e.Button==MouseButtons.Left&&e.Y<36*DeviceScale()){ReleaseCapture();SendMessage(Handle,0xA1,new IntPtr(2),IntPtr.Zero);}};
 }
 public static float DeviceScale(){using(var g=Graphics.FromHwnd(IntPtr.Zero))return g.DpiX/96f;}
 protected override CreateParams CreateParams{get{var p=base.CreateParams;p.ClassStyle|=0x20000;p.Style|=0x00020000;return p;}}
 protected override void OnHandleCreated(EventArgs e){base.OnHandleCreated(e);try{int round=2;DwmSetWindowAttribute(Handle,33,ref round,4);int dark=1;DwmSetWindowAttribute(Handle,20,ref dark,4);int border=0x002e302d;DwmSetWindowAttribute(Handle,34,ref border,4);}catch{}}
 protected override void OnPaint(PaintEventArgs e){
  base.OnPaint(e);var g=e.Graphics;float s=g.DpiX/96f;
  TextRenderer.DrawText(g,Caption,captionFont,new Point((int)(16*s),(int)(10*s)),Look.Mut,TextFormatFlags.NoPrefix);
  if(ShowBrand){Look.Mark(g,new RectangleF(40*s,52*s,36*s,36*s));TextRenderer.DrawText(g,"Ember",nameFont,new Rectangle((int)(88*s),(int)(49*s),(int)(200*s),(int)(40*s)),Look.Text,TextFormatFlags.Left|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPrefix);}
 }
 protected override void Dispose(bool disposing){if(disposing){captionFont.Dispose();nameFont.Dispose();}base.Dispose(disposing);}
 public static Label Line(string text,int x,int y,int width,int height,float px,bool bold,Color color){return new Label{Text=text,Location=new Point(x,y),Size=new Size(width,height),Font=Look.Font(px,bold),ForeColor=color,BackColor=Look.Bg,UseMnemonic=false,AutoSize=false};}
 class CloseGlyph:FlatButton {
  public CloseGlyph():base("",false){Cursor=Cursors.Default;}
  protected override void OnPaint(PaintEventArgs e){
   var g=e.Graphics;g.Clear(Look.Bg);g.SmoothingMode=SmoothingMode.AntiAlias;float s=g.DpiX/96f,cx=Width/2f,cy=Height/2f,r=5*s;
   if(ClientRectangle.Contains(PointToClient(Cursor.Position)))using(var path=Look.Rounded(new RectangleF(2,2,Width-4,Height-4),6*s))using(var brush=new SolidBrush(Look.Hi))g.FillPath(brush,path);
   using(var pen=new Pen(Look.Mut,1.4f*s)){g.DrawLine(pen,cx-r,cy-r,cx+r,cy+r);g.DrawLine(pen,cx+r,cy-r,cx-r,cy+r);}
  }
 }
}
