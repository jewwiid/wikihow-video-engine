#!/usr/bin/env python3
"""Make Playwright's Chromium start on a Linux box without root/apt: find the shared libraries it can't load
(ldd "not found"), download the matching Debian (trixie) packages and unpack them into <dest> (no dpkg needed).
Then point LD_LIBRARY_PATH at <dest>/usr/lib/<triplet> (scripts/env.sh does this for .vendor/libs).

    python3 scripts/linux_libs.py <dest-dir> <chromium-binary> [more binaries...]

This is the fix that made the Sag x Scorpio render work in a sandbox that lacked libatk-1.0, libatspi,
libXcomposite and libXdamage. Loops until ldd reports nothing missing (max 12 rounds).
"""
import io, json, lzma, os, platform, re, subprocess, sys, tarfile, urllib.request, gzip

MIRROR = "http://deb.debian.org/debian/"
SUITE = os.environ.get("DEB_SUITE", "trixie")
ARCH = {"aarch64": ("arm64", "aarch64-linux-gnu"), "x86_64": ("amd64", "x86_64-linux-gnu")}[platform.machine()]
# soname -> Debian package (trixie names; t64 = the 64-bit time_t transition)
PKG = {'libatk-1.0.so.0': 'libatk1.0-0t64', 'libatspi.so.0': 'libatspi2.0-0t64', 'libXcomposite.so.1': 'libxcomposite1', 'libXdamage.so.1': 'libxdamage1',
'libatk-bridge-2.0.so.0': 'libatk-bridge2.0-0t64', 'libcups.so.2': 'libcups2t64', 'libxkbcommon.so.0': 'libxkbcommon0', 'libXrandr.so.2': 'libxrandr2',
'libgbm.so.1': 'libgbm1', 'libasound.so.2': 'libasound2t64', 'libpango-1.0.so.0': 'libpango-1.0-0', 'libcairo.so.2': 'libcairo2', 'libnss3.so': 'libnss3',
'libnssutil3.so': 'libnss3', 'libsmime3.so': 'libnss3', 'libnspr4.so': 'libnspr4', 'libplc4.so': 'libnspr4', 'libplds4.so': 'libnspr4', 'libdrm.so.2': 'libdrm2',
'libXfixes.so.3': 'libxfixes3', 'libdbus-1.so.3': 'libdbus-1-3', 'libavahi-common.so.3': 'libavahi-common3', 'libavahi-client.so.3': 'libavahi-client3',
'libgnutls.so.30': 'libgnutls30t64', 'libXext.so.6': 'libxext6', 'libXi.so.6': 'libxi6', 'libXrender.so.1': 'libxrender1', 'libwayland-server.so.0': 'libwayland-server0',
'libxcb-randr.so.0': 'libxcb-randr0', 'libexpat.so.1': 'libexpat1', 'libX11.so.6': 'libx11-6', 'libxcb.so.1': 'libxcb1', 'libXau.so.6': 'libxau6', 'libXdmcp.so.6': 'libxdmcp6',
'libglib-2.0.so.0': 'libglib2.0-0t64', 'libgobject-2.0.so.0': 'libglib2.0-0t64', 'libgio-2.0.so.0': 'libglib2.0-0t64', 'libgmodule-2.0.so.0': 'libglib2.0-0t64',
'libsystemd.so.0': 'libsystemd0', 'libharfbuzz.so.0': 'libharfbuzz0b', 'libfribidi.so.0': 'libfribidi0', 'libthai.so.0': 'libthai0', 'libdatrie.so.1': 'libdatrie1',
'libpixman-1.so.0': 'libpixman-1-0', 'libfontconfig.so.1': 'libfontconfig1', 'libfreetype.so.6': 'libfreetype6', 'libpng16.so.16': 'libpng16-16t64',
'libxcb-shm.so.0': 'libxcb-shm0', 'libxcb-render.so.0': 'libxcb-render0', 'libgraphite2.so.3': 'libgraphite2-3', 'libbrotlidec.so.1': 'libbrotli1',
'libbrotlicommon.so.1': 'libbrotli1', 'libffi.so.8': 'libffi8', 'libpcre2-8.so.0': 'libpcre2-8-0', 'libmount.so.1': 'libmount1', 'libselinux.so.1': 'libselinux1',
'libblkid.so.1': 'libblkid1', 'libp11-kit.so.0': 'libp11-kit0', 'libidn2.so.0': 'libidn2-0', 'libunistring.so.5': 'libunistring5', 'libtasn1.so.6': 'libtasn1-6',
'libnettle.so.8': 'libnettle8', 'libhogweed.so.6': 'libhogweed6', 'libgmp.so.10': 'libgmp10', 'libcap.so.2': 'libcap2', 'libgcrypt.so.20': 'libgcrypt20',
'liblz4.so.1': 'liblz4-1', 'liblzma.so.5': 'liblzma5', 'libzstd.so.1': 'libzstd1', 'libgpg-error.so.0': 'libgpg-error0', 'libbsd.so.0': 'libbsd0', 'libmd.so.0': 'libmd0',
'libz.so.1': 'zlib1g', 'libkrb5.so.3': 'libkrb5-3', 'libgssapi_krb5.so.2': 'libgssapi-krb5-2', 'libk5crypto.so.3': 'libk5crypto3', 'libcom_err.so.2': 'libcom-err2',
'libkrb5support.so.0': 'libkrb5support0', 'libkeyutils.so.1': 'libkeyutils1'}


def index(dest):
    cache = os.path.join(dest, f"packages-{SUITE}-{ARCH[0]}.json")
    if os.path.exists(cache): return json.load(open(cache))
    url = f"{MIRROR}dists/{SUITE}/main/binary-{ARCH[0]}/Packages.xz"
    raw = lzma.decompress(urllib.request.urlopen(url, timeout=60).read()).decode("utf-8", "replace")
    idx = {}
    for block in raw.split("\n\n"):
        m, f = re.search(r"^Package: (\S+)", block, re.M), re.search(r"^Filename: (\S+)", block, re.M)
        if m and f: idx[m.group(1)] = f.group(1)
    json.dump(idx, open(cache, "w")); return idx


def unpack_deb(data, dest):
    assert data[:8] == b"!<arch>\n", "not a .deb"
    pos = 8
    while pos < len(data):
        name = data[pos:pos + 16].decode().strip().rstrip("/"); size = int(data[pos + 48:pos + 58].decode().strip())
        body = data[pos + 60:pos + 60 + size]; pos += 60 + size + (size & 1)
        if name.startswith("data.tar"):
            if name.endswith(".zst"):
                body = subprocess.run(["zstd", "-dc"], input=body, capture_output=True, check=True).stdout; mode = "r:"
            else:
                mode = {"xz": "r:xz", "gz": "r:gz", "tar": "r:"}[name.rsplit(".", 1)[-1]]
            tf = tarfile.open(fileobj=io.BytesIO(body), mode=mode)
            try: tf.extractall(dest, filter='tar')
            except TypeError: tf.extractall(dest)
            return
    raise RuntimeError("no data.tar in .deb")


def missing(bins, dest):
    env = dict(os.environ, LD_LIBRARY_PATH=f"{dest}/usr/lib/{ARCH[1]}:{dest}/lib/{ARCH[1]}")
    miss = set(); libdir = f"{dest}/usr/lib/{ARCH[1]}"
    files = list(bins) + ([os.path.join(libdir, f) for f in os.listdir(libdir) if ".so" in f] if os.path.isdir(libdir) else [])
    for b in files:
        if not os.path.isfile(b): continue
        out = subprocess.run(["ldd", b], capture_output=True, text=True, env=env).stdout
        miss |= set(re.findall(r"^\s*(\S+) => not found", out, re.M))
    return miss


def main():
    dest, bins = os.path.abspath(sys.argv[1]), sys.argv[2:]
    os.makedirs(dest, exist_ok=True)
    done = set()
    for it in range(12):
        miss = missing(bins, dest)
        print(f"round {it}: missing {sorted(miss) or 'nothing'}")
        if not miss: break
        idx = index(dest); progress = False
        for so in sorted(miss):
            pk = PKG.get(so)
            if not pk or pk in done or pk not in idx:
                print(f"  no package known for {so} (add it to PKG)"); continue
            done.add(pk); progress = True
            unpack_deb(urllib.request.urlopen(MIRROR + idx[pk], timeout=60).read(), dest); print(f"  + {pk}")
        if not progress: sys.exit("stuck: some libraries have no known package")
    print(f"export LD_LIBRARY_PATH={dest}/usr/lib/{ARCH[1]}:$LD_LIBRARY_PATH   (scripts/env.sh does this for .vendor/libs)")


if __name__ == "__main__":
    main()
