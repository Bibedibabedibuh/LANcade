// Apply our Windows icon, version information and GUI subsystem to the SEA output.
using System;
using System.IO;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Reflection;
[assembly:AssemblyTitle("LANcade – Party-Lobby")]
[assembly:AssemblyProduct("LANcade")]
[assembly:AssemblyCompany("LANcade")]
[assembly:AssemblyDescription("Party-Session mit Dagestan Octagon, Gib ihm Tauziehen, Kickring und weiteren Spielen")]
[assembly:AssemblyCopyright("LANcade · Node.js contributors (MIT)")]
// AssemblyVersion and AssemblyFileVersion come from app/package.json at build time.
class Brand {
  delegate bool Each(IntPtr handle,IntPtr type,IntPtr name,IntPtr unused);
  delegate bool EachLanguage(IntPtr handle,IntPtr type,IntPtr name,ushort language,IntPtr unused);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr LoadLibraryEx(string file,IntPtr unused,int flags);
  [DllImport("kernel32",SetLastError=true)] static extern bool FreeLibrary(IntPtr h);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool EnumResourceNames(IntPtr h,IntPtr type,Each callback,IntPtr u);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool EnumResourceLanguages(IntPtr h,IntPtr type,IntPtr name,EachLanguage callback,IntPtr u);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr FindResourceEx(IntPtr h,IntPtr type,IntPtr name,ushort language);
  [DllImport("kernel32",SetLastError=true)] static extern IntPtr LoadResource(IntPtr h,IntPtr info);
  [DllImport("kernel32",SetLastError=true)] static extern IntPtr LockResource(IntPtr data);
  [DllImport("kernel32",SetLastError=true)] static extern int SizeofResource(IntPtr h,IntPtr info);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr BeginUpdateResource(string file,bool clear);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool UpdateResource(IntPtr change,IntPtr type,IntPtr name,ushort language,byte[] buf,int length);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool EndUpdateResource(IntPtr change,bool cancel);
  static void Require(bool ok){if(!ok)throw new Win32Exception(Marshal.GetLastWin32Error());}
  static void Resources(string file,IntPtr change,bool clear){
    var h=LoadLibraryEx(file,IntPtr.Zero,2);Require(h!=IntPtr.Zero);
    try {
      foreach(int id in new[]{3,14,16}) {
        EnumResourceNames(h,(IntPtr)id,(lib,type,name,unused)=>{
          Require(EnumResourceLanguages(lib,type,name,(m,t,n,lang,u)=>{
            byte[] data=null;
            if(!clear){
              var info=FindResourceEx(m,t,n,lang);Require(info!=IntPtr.Zero);
              var ptr=LockResource(LoadResource(m,info));Require(ptr!=IntPtr.Zero);
              data=new byte[SizeofResource(m,info)];Marshal.Copy(ptr,data,0,data.Length);
            }
            Require(UpdateResource(change,t,n,lang,data,data==null?0:data.Length));
            return true;
          },IntPtr.Zero));
          return true;
        },IntPtr.Zero);
      }
    } finally { FreeLibrary(h); }
  }
  static void Main(string[] args){
    var file=Path.GetFullPath(args[0]);
    var change=BeginUpdateResource(file,false);Require(change!=IntPtr.Zero);
    try {
      Resources(file,change,true);
      Resources(Assembly.GetExecutingAssembly().Location,change,false);
    } catch { EndUpdateResource(change,true);throw; }
    Require(EndUpdateResource(change,false));
    // IMAGE_OPTIONAL_HEADER64.Subsystem. Windows must never allocate a console,
    // even briefly. Redirected streams still work for the command-line tests.
    using (var stream = File.Open(file, FileMode.Open, FileAccess.ReadWrite)) {
      var r = new BinaryReader(stream);
      stream.Position = 0x3c;
      stream.Position = r.ReadUInt32();
      if (r.ReadUInt32()!=0x4550 || r.ReadUInt16()!=0x8664) throw new InvalidDataException("Expected x64 PE");
      stream.Position += 18;
      long optional = stream.Position;
      if (r.ReadUInt16()!=0x20b) throw new InvalidDataException("Expected PE32+");
      stream.Position = optional + 68;
      if (r.ReadUInt16()!=3) throw new InvalidDataException("Expected console subsystem");
      stream.Position -= 2;
      new BinaryWriter(stream).Write((ushort)2);
    }
  }
}
