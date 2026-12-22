using System;
// Build tool: pack.exe <application folder> <payload file> <version>
static class PackTool {
 static int Main(string[] args){
  if(args.Length!=3){Console.Error.WriteLine("Expected <application folder> <payload file> <version>.");return 2;}
  try{var clock=System.Diagnostics.Stopwatch.StartNew();Payload.Pack(args[0],args[1],args[2]);Console.WriteLine("packed in "+clock.Elapsed.TotalSeconds.ToString("0.0")+" s: "+new System.IO.FileInfo(args[1]).Length+" bytes");return 0;}
  catch(Exception error){Console.Error.WriteLine(error.Message);return 1;}
 }
}
