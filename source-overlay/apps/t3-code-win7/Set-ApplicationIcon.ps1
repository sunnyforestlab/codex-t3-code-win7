[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Executable,
    [Parameter(Mandatory)][string]$Icon
)

$ErrorActionPreference = 'Stop'
$Executable = (Resolve-Path -LiteralPath $Executable).Path
$Icon = (Resolve-Path -LiteralPath $Icon).Path

if (-not ('T3Win7.ApplicationIcon' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace T3Win7 {
    public static class ApplicationIcon {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr BeginUpdateResource(string file, bool deleteExistingResources);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool UpdateResource(IntPtr update, IntPtr type, IntPtr name,
            ushort language, byte[] data, uint length);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool EndUpdateResource(IntPtr update, bool discard);

        private static void Write(IntPtr update, int type, int id, byte[] data) {
            // The verified DSH Electron image has group 1 and frames 1 through 7 in en-US.
            if (!UpdateResource(update, (IntPtr)type, (IntPtr)id, 1033, data, (uint)data.Length))
                throw new Win32Exception(Marshal.GetLastWin32Error());
        }

        private static void Align(BinaryWriter writer) {
            while ((writer.BaseStream.Position & 3) != 0)
                writer.Write((byte)0);
        }

        private static byte[] ResourceBlock(string key, ushort type, byte[] value, params byte[][] children) {
            using (var stream = new MemoryStream())
            using (var writer = new BinaryWriter(stream)) {
                writer.Write((ushort)0);
                writer.Write((ushort)(type == 1 ? value.Length / 2 : value.Length));
                writer.Write(type);
                writer.Write(Encoding.Unicode.GetBytes(key + '\0'));
                Align(writer);
                writer.Write(value);
                foreach (var child in children) {
                    Align(writer);
                    writer.Write(child);
                }
                writer.BaseStream.Position = 0;
                writer.Write(checked((ushort)stream.Length));
                return stream.ToArray();
            }
        }

        private static byte[] VersionString(string key, string value) {
            return ResourceBlock(key, 1, Encoding.Unicode.GetBytes(value + '\0'));
        }

        private static byte[] MakeVersionResource(string executable, string editionVersion) {
            const string product = "Codex T3 Win 7";
            const string author = "sunnyforestlab";
            var previous = FileVersionInfo.GetVersionInfo(executable);
            var version = new Version(editionVersion);
            uint versionMs = (uint)((version.Major << 16) | version.Minor);
            uint versionLs = (uint)(version.Build << 16);
            byte[] fixedInfo;
            using (var stream = new MemoryStream())
            using (var writer = new BinaryWriter(stream)) {
                foreach (uint item in new uint[] {
                    0xFEEF04BD, 0x00010000, versionMs, versionLs, versionMs, versionLs,
                    0x3F, 0, 0x00040004, 1, 0, 0, 0,
                }) writer.Write(item);
                fixedInfo = stream.ToArray();
            }
            const string credit = "Windows 7 edition by " + author;
            var legal = previous.LegalCopyright;
            if (string.IsNullOrEmpty(legal))
                legal = credit;
            else if (!legal.EndsWith(credit, StringComparison.Ordinal))
                legal += " / " + credit;
            var translations = ResourceBlock("VarFileInfo", 1, new byte[0],
                ResourceBlock("Translation", 0, new byte[] { 0x09, 0x04, 0xB0, 0x04 }));
            var strings = ResourceBlock("StringFileInfo", 1, new byte[0],
                ResourceBlock("040904B0", 1, new byte[0],
                    VersionString("CompanyName", author),
                    VersionString("FileDescription", product),
                    VersionString("FileVersion", editionVersion),
                    VersionString("InternalName", Path.GetFileNameWithoutExtension(executable)),
                    VersionString("LegalCopyright", legal),
                    VersionString("OriginalFilename", Path.GetFileName(executable)),
                    VersionString("ProductName", product),
                    VersionString("ProductVersion", editionVersion),
                    VersionString("Comments", "https://github.com/sunnyforestlab")));
            return ResourceBlock("VS_VERSION_INFO", 0, fixedInfo, strings, translations);
        }

        public static void Replace(string executable, string icon, string editionVersion) {
            using (var source = new BinaryReader(File.OpenRead(icon)))
            using (var group = new MemoryStream())
            using (var writer = new BinaryWriter(group)) {
                if (source.ReadUInt16() != 0 || source.ReadUInt16() != 1 || source.ReadUInt16() != 7)
                    throw new InvalidDataException("The shared application icon must contain seven Windows icon frames.");
                writer.Write((ushort)0);
                writer.Write((ushort)1);
                writer.Write((ushort)7);
                var frames = new byte[7][];
                for (int index = 0; index < frames.Length; index++) {
                    byte[] metadata = source.ReadBytes(12);
                    if (metadata.Length != 12)
                        throw new InvalidDataException("Incomplete icon directory.");
                    uint size = BitConverter.ToUInt32(metadata, 8);
                    uint offset = source.ReadUInt32();
                    long next = source.BaseStream.Position;
                    if (offset < 6 + 16 * frames.Length || size == 0 || (long)offset + size > source.BaseStream.Length)
                        throw new InvalidDataException("Invalid icon frame.");
                    writer.Write(metadata);
                    writer.Write((ushort)(index + 1));
                    source.BaseStream.Position = offset;
                    frames[index] = source.ReadBytes((int)size);
                    source.BaseStream.Position = next;
                }

                var versionResource = MakeVersionResource(executable, editionVersion);
                IntPtr update = BeginUpdateResource(executable, false);
                if (update == IntPtr.Zero)
                    throw new Win32Exception(Marshal.GetLastWin32Error());
                bool written = false;
                try {
                    for (int index = 0; index < frames.Length; index++)
                        Write(update, 3, index + 1, frames[index]);
                    Write(update, 14, 1, group.ToArray());
                    Write(update, 16, 1, versionResource);
                    written = true;
                } finally {
                    if (!EndUpdateResource(update, !written) && written)
                        throw new Win32Exception(Marshal.GetLastWin32Error());
                }
            }
        }
    }
}
'@
}

$baseline = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'baseline.json') -Raw | ConvertFrom-Json
[T3Win7.ApplicationIcon]::Replace($Executable, $Icon, ($baseline.upstreamTag -replace '^v', ''))
