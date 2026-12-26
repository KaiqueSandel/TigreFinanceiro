"""Check the produced PE and bundled files. Run after windows/build.mjs."""
from pathlib import Path
from hashlib import sha256
import pefile
import json
import xml.etree.ElementTree as ET

out = Path("outputs/win")
exe = out / "TigreFinanceiro.exe"
pe = pefile.PE(str(exe))
assert pe.FILE_HEADER.Machine == 0x8664 and pe.OPTIONAL_HEADER.Subsystem == 2
resources = {entry.id: entry for entry in pe.DIRECTORY_ENTRY_RESOURCE.entries}
assert {3, 10, 14, 16, 24}.issubset(resources)

def read(entry):
    data = entry.directory.entries[0].data.struct
    return pe.get_data(data.OffsetToData, data.Size)

assets = {entry.id: read(entry) for entry in resources[10].directory.entries}
files = ["loader.dll", "index.html", "app.js", "style.css", "inter.woff2",
         "tigre.webp", "favicon.svg", "tigre192.png", "licencas.txt"]
for i, name in enumerate(files, start=200):
    assert assets[i] == (out / name).read_bytes(), name
manifest = read(resources[24].directory.entries[0])
assert ET.fromstring(manifest).find(".//{*}requestedExecutionLevel").get("level") == "asInvoker"
version = json.loads(Path("package.json").read_text())["version"] + ".0"
assert ET.fromstring(manifest).find(".//{*}assemblyIdentity").get("version") == version
vi = pe.VS_FIXEDFILEINFO[0]
assert [vi.FileVersionMS >> 16, vi.FileVersionMS & 65535, vi.FileVersionLS >> 16, vi.FileVersionLS & 65535] == list(map(int, version.split(".")))
assert Path("LICENSE").read_bytes() in assets[208]
assert b"TigreFinanceiro_v2" in assets[202] and b"QA22Local" not in assets[202]
dll = pefile.PE(data=assets[200])
assert dll.FILE_HEADER.Machine == 0x8664
assert b'CreateCoreWebView2EnvironmentWithOptions' in [s.name for s in dll.DIRECTORY_ENTRY_EXPORT.symbols]
imports = {f.name for lib in pe.DIRECTORY_ENTRY_IMPORT for f in lib.imports}
assert {b'CryptProtectData', b'CryptUnprotectData', b'GetSaveFileNameW'}.issubset(imports)
print("PE x64, GUI, icons, version, manifest, WebView2 loader and 9 embedded resources OK")
print(sha256(exe.read_bytes()).hexdigest())
