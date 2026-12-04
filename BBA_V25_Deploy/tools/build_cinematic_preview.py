"""Build the owner-local Windows preview folder with a private verified archive."""

import argparse
import shutil
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


APP_ROOT = Path(__file__).resolve().parents[1]
RUNTIME = Path(sys.base_prefix)
APP_FILES = ('landing03_preview.py', 'public_app.py', 'account_api.py', 'ai_server.py', 'agent.py')
RUNTIME_FILES = ('python.exe', 'python3.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'LICENSE.txt')
STDLIB_OMIT = {'site-packages', '__pycache__', 'test', 'tests', 'idlelib', 'tkinter', 'turtledemo', 'ensurepip'}
EXTENSIONS_OMIT = {'_tkinter.pyd', 'tcl86t.dll', 'tk86t.dll'}
LAUNCHER = r'''@echo off
setlocal
pushd "%~dp0"
set "GROQ_API_KEY="
set "SUPABASE_URL="
set "SUPABASE_PUBLISHABLE_KEY="
set "BBA_PUBLIC_ORIGIN="
set "RENDER_EXTERNAL_URL="
if /i "%~1"=="--check" goto :check
"runtime\python.exe" -B "app\landing03_preview.py" "approved-baseline.zip" --port 0 --open
if errorlevel 1 pause
exit /b
:check
"runtime\python.exe" -B "app\landing03_preview.py" "approved-baseline.zip" --check
exit /b
'''


def build(approved, output):
    sys.path.insert(0, str(APP_ROOT))
    from landing03_preview import check_preview, create_app
    check_preview(create_app(approved))
    if sys.platform != 'win32':
        raise RuntimeError('Build this package with Windows CPython.')
    version = f'python{sys.version_info.major}{sys.version_info.minor}'
    runtime = output / 'runtime'
    runtime.mkdir(parents=True, exist_ok=True)
    for name in (*RUNTIME_FILES, f'{version}.dll'):
        shutil.copyfile(RUNTIME / name, runtime / name)
    extensions = runtime / 'DLLs'
    extensions.mkdir(exist_ok=True)
    for asset in (RUNTIME / 'DLLs').iterdir():
        if asset.suffix in ('.pyd', '.dll') and not asset.name.startswith('_test') and asset.name not in EXTENSIONS_OMIT:
            shutil.copyfile(asset, extensions / asset.name)

    lib = RUNTIME / 'Lib'
    with ZipFile(runtime / f'{version}.zip', 'w', compression=ZIP_DEFLATED, compresslevel=6) as modules:
        for file in sorted(lib.rglob('*.py')):
            relative = file.relative_to(lib)
            if not STDLIB_OMIT.intersection(relative.parts):
                modules.write(file, relative.as_posix())
    (runtime / f'{version}._pth').write_text(f'{version}.zip\nDLLs\n../app\n', encoding='ascii')

    app = output / 'app'
    app.mkdir(exist_ok=True)
    for name in APP_FILES:
        shutil.copyfile(APP_ROOT / name, app / name)
    for file in sorted((APP_ROOT / 'web').rglob('*')):
        if file.is_file() and file.suffix in ('.html', '.css', '.js', '.svg', '.jpg', '.png', '.webp', '.glb', '.woff2', '.txt'):
            target = app / file.relative_to(APP_ROOT)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, target)
    shutil.copyfile(approved, output / 'approved-baseline.zip')
    (output / 'Open BBA.cmd').write_text(LAUNCHER, encoding='ascii', newline='\r\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('approved', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    build(args.approved, args.output)
