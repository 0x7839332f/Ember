using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// The files Setup carries: one solid stream of every application file, cut into
// blocks and compressed with LZMS, the Windows compressor behind ESD images.
// It ships with Windows 8 and later, so Setup needs no unpacker of its own.
//
// Layout: "EMBERPK1", header length (int32), UTF-8 JSON header, then the blocks.
// The header lists the files in stream order and every block's sizes and the
// SHA-256 of its compressed bytes, so a damaged download is caught before use.
static class Payload {
 public const string Magic="EMBERPK1";
 public const int BlockSize=64*1024*1024;
 public class Header {public int schema{get;set;} public string version{get;set;} public List<object[]> files{get;set;} public List<object[]> blocks{get;set;} public long total{get;set;}}
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=64*1024*1024};

 [DllImport("cabinet.dll",SetLastError=true)] static extern bool CreateCompressor(uint algorithm,IntPtr allocation,out IntPtr handle);
 [DllImport("cabinet.dll",SetLastError=true)] static extern bool Compress(IntPtr handle,byte[] source,UIntPtr sourceSize,byte[] target,UIntPtr targetSize,out UIntPtr written);
 [DllImport("cabinet.dll")] static extern bool CloseCompressor(IntPtr handle);
 [DllImport("cabinet.dll",SetLastError=true)] static extern bool SetCompressorInformation(IntPtr handle,int information,ref uint value,UIntPtr size);
 [DllImport("cabinet.dll",SetLastError=true)] static extern bool CreateDecompressor(uint algorithm,IntPtr allocation,out IntPtr handle);
 [DllImport("cabinet.dll",SetLastError=true)] static extern bool Decompress(IntPtr handle,byte[] source,UIntPtr sourceSize,byte[] target,UIntPtr targetSize,out UIntPtr written);
 [DllImport("cabinet.dll")] static extern bool CloseDecompressor(IntPtr handle);
 const uint Lzms=5;

 // A relative path inside the application folder, '/'-separated, with no way out of it.
 public static string SafeRelative(string value){
  if(String.IsNullOrEmpty(value)||value.Length>1024||value.IndexOf('\\')>=0||value.StartsWith("/")||value.IndexOf(':')>=0)throw new Exception("Unsafe file name in the package.");
  foreach(string part in value.Split('/'))if(part.Length==0||part=="."||part==".."||part.EndsWith(".")||part.EndsWith(" ")||part.IndexOfAny(Path.GetInvalidFileNameChars())>=0||Regex.IsMatch(part,@"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)",RegexOptions.IgnoreCase))throw new Exception("Unsafe file name in the package.");
  return value;
 }

 // Build time: pack a folder.
 public static void Pack(string root,string output,string version){
  var paths=new List<string>();Collect(root,"",paths);
  // Like files next to each other compress better.
  paths.Sort((a,b)=>{int e=String.CompareOrdinal(Path.GetExtension(a).ToLowerInvariant(),Path.GetExtension(b).ToLowerInvariant());return e!=0?e:String.CompareOrdinal(a,b);});
  var header=new Header{schema=1,version=version,files=new List<object[]>(),blocks=new List<object[]>()};
  string temp=output+".blocks";IntPtr compressor;if(!CreateCompressor(Lzms,IntPtr.Zero,out compressor))throw new Exception("LZMS is not available: "+Marshal.GetLastWin32Error());
  // A 64 MB window: on Electron and the engine this packs a quarter smaller than the default.
  uint window=(uint)BlockSize;if(!SetCompressorInformation(compressor,1,ref window,(UIntPtr)4)){CloseCompressor(compressor);throw new Exception("LZMS block size refused: "+Marshal.GetLastWin32Error());}
  try{
   using(var blocks=new FileStream(temp,FileMode.Create,FileAccess.Write)){
    byte[] buffer=new byte[BlockSize];int fill=0;
    Action flush=delegate{
     if(fill==0)return;UIntPtr need;Compress(compressor,buffer,(UIntPtr)fill,null,UIntPtr.Zero,out need);byte[] packed=new byte[(long)need.ToUInt64()];UIntPtr written;
     if(!Compress(compressor,buffer,(UIntPtr)fill,packed,(UIntPtr)packed.Length,out written))throw new Exception("LZMS compression failed: "+Marshal.GetLastWin32Error());
     int length=(int)written.ToUInt64();blocks.Write(packed,0,length);
     using(var sha=SHA256.Create())header.blocks.Add(new object[]{length,fill,Hex(sha.ComputeHash(packed,0,length))});
     Console.WriteLine("block "+header.blocks.Count+": "+fill+" -> "+length);fill=0;
    };
    foreach(string relative in paths){
     string file=Path.Combine(root,relative.Replace('/','\\'));long size=new FileInfo(file).Length;header.files.Add(new object[]{SafeRelative(relative),size});header.total+=size;
     using(var input=File.OpenRead(file)){int read;while((read=input.Read(buffer,fill,BlockSize-fill))>0){fill+=read;if(fill==BlockSize)flush();}}
    }
    flush();
   }
   byte[] json=Encoding.UTF8.GetBytes(Json.Serialize(header));
   using(var outFile=new FileStream(output,FileMode.Create,FileAccess.Write))using(var blocks=File.OpenRead(temp)){
    byte[] magic=Encoding.ASCII.GetBytes(Magic);outFile.Write(magic,0,magic.Length);outFile.Write(BitConverter.GetBytes(json.Length),0,4);outFile.Write(json,0,json.Length);blocks.CopyTo(outFile);
   }
  }finally{CloseCompressor(compressor);if(File.Exists(temp))File.Delete(temp);}
 }
 static void Collect(string root,string prefix,List<string> paths){
  foreach(string directory in Directory.GetDirectories(Path.Combine(root,prefix.Replace('/','\\')))){if((File.GetAttributes(directory)&FileAttributes.ReparsePoint)!=0)throw new Exception("Links cannot be packed.");Collect(root,prefix+Path.GetFileName(directory)+"/",paths);}
  foreach(string file in Directory.GetFiles(Path.Combine(root,prefix.Replace('/','\\'))))paths.Add(prefix+Path.GetFileName(file));
 }
 static string Hex(byte[] bytes){var text=new StringBuilder(bytes.Length*2);foreach(byte b in bytes)text.Append(b.ToString("x2"));return text.ToString();}

 // Install time: read the header, then write every file into a new folder.
 public static Header ReadHeader(Stream input){
  byte[] magic=new byte[8];ReadExactly(input,magic,8);if(Encoding.ASCII.GetString(magic)!=Magic)throw new Exception("The setup package is damaged.");
  byte[] length=new byte[4];ReadExactly(input,length,4);int size=BitConverter.ToInt32(length,0);if(size<=0||size>16*1024*1024)throw new Exception("The setup package is damaged.");
  byte[] json=new byte[size];ReadExactly(input,json,size);var header=Json.Deserialize<Header>(Encoding.UTF8.GetString(json));
  if(header==null||header.schema!=1||header.files==null||header.blocks==null)throw new Exception("The setup package is damaged.");
  return header;
 }
 static void ReadExactly(Stream input,byte[] buffer,int count){int done=0;while(done<count){int read=input.Read(buffer,done,count-done);if(read<=0)throw new Exception("The setup package is damaged.");done+=read;}}
 public static void Extract(Stream input,Header header,string target,Action<long,long> progress,Func<bool> cancelled){
  IntPtr decompressor;if(!CreateDecompressor(Lzms,IntPtr.Zero,out decompressor))throw new Exception("Windows cannot unpack this setup ("+Marshal.GetLastWin32Error()+").");
  try{
   int blockIndex=0;byte[] plain=null;int plainLength=0,plainOffset=0;long done=0;
   Func<bool> next=delegate{
    if(blockIndex>=header.blocks.Count)return false;object[] block=header.blocks[blockIndex++];int packedLength=Convert.ToInt32(block[0]),length=Convert.ToInt32(block[1]);string hash=Convert.ToString(block[2]);
    if(packedLength<=0||length<=0||length>BlockSize)throw new Exception("The setup package is damaged.");
    byte[] packed=new byte[packedLength];ReadExactly(input,packed,packedLength);using(var sha=SHA256.Create())if(Hex(sha.ComputeHash(packed))!=hash)throw new Exception("The setup file is damaged. Download it again.");
    if(plain==null||plain.Length<length)plain=new byte[length];UIntPtr written;
    if(!Decompress(decompressor,packed,(UIntPtr)packedLength,plain,(UIntPtr)plain.Length,out written)||(int)written.ToUInt64()!=length)throw new Exception("The setup package could not be unpacked.");
    plainLength=length;plainOffset=0;return true;
   };
   Directory.CreateDirectory(target);
   foreach(object[] entry in header.files){
    if(cancelled())throw new OperationCanceledException();
    string relative=SafeRelative(Convert.ToString(entry[0]));long size=Convert.ToInt64(entry[1]);if(size<0)throw new Exception("The setup package is damaged.");
    string file=Path.Combine(target,relative.Replace('/','\\'));Directory.CreateDirectory(Path.GetDirectoryName(file));
    using(var output=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None,65536)){
     long left=size;while(left>0){if(plainOffset>=plainLength&&!next())throw new Exception("The setup package is damaged.");int take=(int)Math.Min(left,plainLength-plainOffset);output.Write(plain,plainOffset,take);plainOffset+=take;left-=take;done+=take;if(progress!=null)progress(done,header.total);}
    }
   }
   if(done!=header.total)throw new Exception("The setup package is damaged.");
  }finally{CloseDecompressor(decompressor);}
 }
}
