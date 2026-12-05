"""Build and serve the public Landing 03 release without shipping the private baseline."""
import argparse
from pathlib import Path
from urllib.parse import parse_qs, urlencode
from wsgiref.util import setup_testing_defaults
from zipfile import ZIP_DEFLATED, ZipFile

import landing03_preview as landing
import public_app

BUNDLE = Path(__file__).with_name("landing03-release.zip")
PAGES = {"index.html", "personal", "enterprise"}
NAMES = PAGES | {
    "design.js", "design.css", "saker-official.jpg", "saker-official.png", "night-flight.jpg", "bba-brand-banner.webp", "bba-brand-amethyst.webp", "saker-brand-banner.webp", "saker-official.webp", "welcome.jpg",
    "legacy-account.js", "integration.js", "integration.css", "mvp.js",
    "chart.js", "flight-motion.js", "typography.css", "signalroom.css",
    "signalroom.js", "immersive.css", "immersive-story.js", "identity.css",
    "identity.js", "dual.css", "gauges.js", "public-original.js",
    "public-original.css", "workspaces.js", "download/", "download.js",
} | {f"fonts/{name}" for name in landing.FONTS}


def member(name):
    return "download/index.html" if name == "download/" else name


def build(archive):
    assets = landing.preview_assets(archive)
    if set(assets) != NAMES:
        raise ValueError("Unexpected public asset list; review before publishing")
    tmp = BUNDLE.with_suffix(".tmp")
    with ZipFile(tmp, "w", compression=ZIP_DEFLATED, compresslevel=6) as z:
        for name in sorted(assets):
            z.writestr(member(name), assets[name])
    tmp.replace(BUNDLE)
    print(f"Generated {len(assets)} public assets: {BUNDLE}")


def load():
    with ZipFile(BUNDLE) as z:
        names = [member(name) for name in NAMES]
        if sorted(z.namelist()) != sorted(names):
            raise ValueError("Unexpected release bundle contents")
        if sum(info.file_size for info in z.infolist()) > 32 * 1024 * 1024:
            raise ValueError("Release bundle exceeds size limit")
        assets = {name: z.read(member(name)) for name in NAMES}
    # The download document is maintained independently of the frozen artwork bundle.
    download = (Path(__file__).parent / "web" / "landing03-download.html").read_bytes()
    for brand in ("bba-brand-banner", "bba-brand-amethyst", "saker-brand-banner", "saker-official"):
        download = download.replace((brand + ".png").encode(), (brand + ".webp").encode())
    assets["download/"] = download
    return assets


def production_app(original_app):
    assets = load()
    site = landing.create_app_from_assets(assets, original_app, production=True)

    def application(env, start):
        if env.get("REQUEST_METHOD") in ("GET", "HEAD") and env.get("PATH_INFO") in ("/", "/index.html"):
            query = parse_qs(env.get("QUERY_STRING", ""))
            params = {}
            if query.get("lang") == ["ar"]:
                params["lang"] = "ar"
            if query.get("google") in (["success"], ["failed"]):
                params["google"] = query["google"][0]
            target = landing.PREFIX + ("?" + urlencode(params) if params else "")
            start("302 Found", [("Location", target), ("Content-Length", "0"),
                                ("Cache-Control", "no-store"), ("Referrer-Policy", "no-referrer"),
                                ("X-Content-Type-Options", "nosniff")])
            return [b""]
        return site(env, start)
    return application


def check():
    app = public_app.application
    def request(path, method="GET", query="", cookie=""):
        env = {"PATH_INFO": path, "REQUEST_METHOD": method, "QUERY_STRING": query,
               "HTTP_COOKIE": cookie}
        setup_testing_defaults(env)
        response = []
        body = b"".join(app(env, lambda status, headers: response.append((status, dict(headers)))))
        return response[0][0], response[0][1], body

    status, headers, _ = request("/", query="google=success&lang=ar&ignored=1")
    if status != "302 Found" or headers.get("Location") != "/landing-03/?lang=ar&google=success":
        raise RuntimeError("Root/Google callback redirect failed")
    status, _, _ = request("/healthz")
    if status != "200 OK":
        raise RuntimeError("Existing health endpoint failed")
    for name in sorted(NAMES):
        path = landing.PREFIX + name
        status, headers, body = request(path)
        if (status != "200 OK" or not body or headers.get("Content-Security-Policy") != landing.PREVIEW_CSP
                or headers.get("X-Robots-Tag") or headers.get("Cache-Control") != ("public, max-age=300" if name.endswith(".webp") or name == "welcome.jpg" else "no-store")):
            raise RuntimeError(f"Release asset check failed: {path}")
        status, head, empty = request(path, "HEAD")
        if status != "200 OK" or empty or head.get("Content-Length") != str(len(body)):
            raise RuntimeError(f"HEAD check failed: {path}")
    for name in sorted(n for n in NAMES if n.endswith(".webp")):
        status, headers, image = request(landing.PREFIX + name)
        if status != "200 OK" or headers.get("Content-Type") != "image/webp" or image[:4] != b"RIFF" or image[8:12] != b"WEBP":
            raise RuntimeError(f"Invalid optimized artwork: {name}")
    _, _, download = request(landing.PREFIX + "download/")
    installer = b"https://github.com/i54N7/PC-Black-Box-AI/releases/download/v0.1.0-rc17/BBA-Setup-0.1.0-x64.exe"
    if download.count(installer) != 2:
        raise RuntimeError("Bilingual installer links missing")
    print("Windows installer links: PASS")
    print("Public artwork and isolated image cache: PASS")
    # Release-specific smoke checks: verify bundled assets, not just HTTP 200.
    from struct import unpack
    _, _, html = request(landing.PREFIX)
    required = (b'id="l03-welcome"', b'id="origin"', b'id="story"',
                b'id="intelligence"', b'id="download-entry"', b'id="fd-download-link"')
    for marker in required:
        if html.count(marker) != 1:
            raise RuntimeError(f"Missing or duplicated release element: {marker!r}")
    _, _, script = request(landing.PREFIX + "immersive-story.js")
    _, _, styles = request(landing.PREFIX + "dual.css")
    if b"Flight Deck 3:" not in script or b"fd-spatial" not in styles:
        raise RuntimeError("Approved spatial presentation is not bundled")
    _, headers, logo = request(landing.PREFIX + "saker-official.png")
    if (not headers.get("Content-Type", "").startswith("image/png") or
            len(logo) < 24 or logo[:8] != bytes.fromhex("89504e470d0a1a0a") or
            logo[12:16] != b"IHDR"):
        raise RuntimeError("SAKER PNG asset is invalid")
    width, height = unpack(">II", logo[16:24])
    if width != height or width < 512:
        raise RuntimeError("SAKER artwork must be square and at least 512 pixels")
    print(f"Spatial presentation, unique page elements and SAKER PNG ({width}x{height}): PASS")
    status, _, body = request(landing.PREFIX, cookie=public_app.account_api.ACCESS + "=test")
    if status != "200 OK" or b'<body data-account-pending id="l03-root"' not in body:
        raise RuntimeError("Session verification hint missing")
    print("Production routes, assets, CSP, HEAD, Google redirect and session hint: PASS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if not (args.build or args.check):
        parser.error("Provide --build ARCHIVE or --check")
    if args.build:
        build(args.build)
    check()
