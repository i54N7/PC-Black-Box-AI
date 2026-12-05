"""Assemble a pinned Windows x64 development package."""

import argparse
import hashlib
import os
from pathlib import Path
from shutil import copyfile, which
import subprocess
import sys
from zipfile import ZipFile

from build_frontend import ROOT, prepare, write_icon


PYTHON_SHA256 = "76f238f606250c87c6beac75dccd35ee99070a13490555936abb6cb64ecce3d0"


def package(archive, embedded, deploy, output, cargo, dotnet):
    if hashlib.sha256(embedded.read_bytes()).hexdigest() != PYTHON_SHA256:
        raise ValueError("Unexpected Python archive hash")
    if output.exists() and any(output.iterdir()):
        raise ValueError("Build into an empty output directory")
    prepare(archive, deploy)
    write_icon(ROOT / "frontend" / "bba-icon.png", ROOT / "src-tauri" / "icons" / "icon.ico")
    cargo_home = Path(os.environ.get("CARGO_HOME", Path.home() / ".cargo")).resolve()
    rust_flags = [f"--remap-path-prefix={ROOT}=bba-desktop",
                  f"--remap-path-prefix={cargo_home}=cargo-cache"]
    custom_flags = os.environ.get("CARGO_ENCODED_RUSTFLAGS")
    if custom_flags:
        rust_flags.insert(0, custom_flags)
    rust_env = {**os.environ, "CARGO_ENCODED_RUSTFLAGS": "\x1f".join(rust_flags)}
    subprocess.run([cargo, "build", "--locked", "--release", "--manifest-path", "src-tauri/Cargo.toml"],
                   cwd=ROOT, env=rust_env, check=True)

    hardware = output / "engine" / "hardware"
    net_env = {**os.environ, "DOTNET_CLI_TELEMETRY_OPTOUT": "1", "DOTNET_GENERATE_ASPNET_CERTIFICATE": "false",
               "DOTNET_ADD_GLOBAL_TOOLS_TO_PATH": "false", "DOTNET_NOLOGO": "true"}
    subprocess.run([
        dotnet, "publish", "HardwareBridge/HardwareBridge.csproj", "-c", "Release", "-r", "win-x64",
        "--self-contained", "true", f"-p:RestoreConfigFile={ROOT / 'HardwareBridge' / 'NuGet.config'}",
        f"-p:PathMap={ROOT / 'HardwareBridge'}=bba-desktop/HardwareBridge",
        "-p:RestoreLockedMode=true", "--output", str(hardware),
    ], cwd=ROOT, env=net_env, check=True)
    for name in ("LICENSE-original.txt", "LICENSE-LibreHardwareMonitor.txt"):
        copyfile(ROOT / "HardwareBridge" / name, hardware / name)
    net_root = Path(which(dotnet)).resolve().parent
    for name in ("LICENSE.txt", "ThirdPartyNotices.txt"):
        if (net_root / name).is_file():
            copyfile(net_root / name, hardware / f"dotnet-{name}")

    runtime = output / "engine" / "python"
    with ZipFile(embedded) as bundle:
        bundle.extractall(runtime)
    (runtime / "python313._pth").write_text("python313.zip\n.\n../collector\nLib/site-packages\n", encoding="ascii")
    subprocess.run([
        sys.executable, "-m", "pip", "--disable-pip-version-check", "install", "--require-hashes", "--only-binary=:all:",
        "--platform", "win_amd64", "--implementation", "cp", "--python-version", "3.13", "--no-deps", "--no-compile",
        "--target", str(runtime / "Lib" / "site-packages"), "-r", "collector/requirements-win-amd64.txt",
    ], cwd=ROOT, check=True)
    workers = output / "engine" / "collector"
    workers.mkdir()
    for worker in ("worker.py", "recording.py", "telemetry.py", "request_json.py", "evidence.py", "evidence_key.py"):
        copyfile(ROOT / "collector" / worker, workers / worker)
    target = ROOT / os.environ.get("CARGO_TARGET_DIR", "src-tauri/target") / "release"
    copyfile(target / "bba-desktop.exe", output / "bba-desktop.exe")
    (output / "Open BBA.cmd").write_text((ROOT / "Open BBA.cmd").read_text(encoding="ascii"),
                                       encoding="ascii", newline="\r\n")
    copyfile(ROOT / "README.md", output / "README.md")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--approved-archive", type=Path, required=True)
    parser.add_argument("--python-embeddable-zip", type=Path, required=True)
    parser.add_argument("--deploy", type=Path, default=ROOT.parent / "BBA_V25_Deploy")
    parser.add_argument("--output", type=Path, default=ROOT / "out" / "BBA-Desktop")
    parser.add_argument("--cargo", default="cargo")
    parser.add_argument("--dotnet", default="dotnet")
    args = parser.parse_args()
    print(package(args.approved_archive.resolve(), args.python_embeddable_zip.resolve(),
                  args.deploy.resolve(), args.output.resolve(), args.cargo, args.dotnet))
