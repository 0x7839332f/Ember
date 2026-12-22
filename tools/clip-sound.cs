using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

// Plays Ember's clip sound while its window is closed. Reads one command per
// line on standard input: "play <wav file>" or "stop". The sound arrives as a
// WAV that Ember has already brought to the chosen volume. Exits when Ember
// closes the pipe, so it never outlives the app.
static class ClipSound {
 [DllImport("winmm.dll",CharSet=CharSet.Unicode)] static extern bool PlaySound(string file,IntPtr module,uint flags);
 const uint Async=0x1,NoDefault=0x2,FileName=0x20000;
 static int Main(){
  using(var input=new StreamReader(Console.OpenStandardInput(),new UTF8Encoding(false))){
   string line;
   while((line=input.ReadLine())!=null){
    if(line.StartsWith("play ",StringComparison.Ordinal)){string file=line.Substring(5);if(File.Exists(file))PlaySound(file,IntPtr.Zero,Async|NoDefault|FileName);}
    else if(line=="stop")PlaySound(null,IntPtr.Zero,0);
   }
  }
  return 0;
 }
}
