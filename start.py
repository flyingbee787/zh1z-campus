"""Build and run the self-contained campus preview from a clean checkout."""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "output"
PY = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def dependencies():
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm or not shutil.which("node"):
        raise RuntimeError("请安装 Node.js 22 或更高版本（含 npm）。")
    version = subprocess.check_output(["node", "-p", "process.versions.node.split('.')[0]"]).strip()
    if int(version) < 22:
        raise RuntimeError("请升级到 Node.js 22 或更高版本。")
    marker = Path("work/node_modules/.campus-deps")
    fingerprint = sha(Path("work/package-lock.json").read_bytes() + Path("work/package.json").read_bytes()
                      + sys.platform.encode() + version)
    if not marker.is_file() or marker.read_text() != fingerprint:
        print("正在安装网页依赖…", flush=True)
        run(npm, "ci", "--prefix", "work", "--prefer-offline", "--no-audit", "--no-fund")
        marker.write_text(fingerprint)
    if not PY.exists():
        print("正在创建项目专用 Python 环境…", flush=True)
        run(sys.executable, "-m", "venv", ".venv")
    required = Path("requirements.txt").read_text().strip()
    installed = subprocess.run([PY, "-I", "-c", "import websockets; print('websockets==' + websockets.__version__)"],
                               capture_output=True, text=True)
    if installed.returncode or installed.stdout.strip() != required:
        run(PY, "-m", "pip", "install", "--disable-pip-version-check", "-r", "requirements.txt")


def archive(lock):
    cached = OUT / "campus.glb.gz"
    if cached.is_file():
        data = cached.read_bytes()
        if sha(data) == lock["sha256"]:
            return data
    if not shutil.which("git") or not Path(".git").exists():
        raise RuntimeError("请用 Git 克隆仓库，或手动放入配套的 output/campus.glb.gz。")
    ref = "refs/tags/" + lock["tag"]
    run("git", "check-ref-format", ref)
    if subprocess.run(["git", "show-ref", "--verify", "--quiet", ref]).returncode:
        print("正在从 origin 获取地图快照…", flush=True)
        run("git", "fetch", "--no-tags", "origin", ref + ":" + ref)
    return subprocess.check_output(["git", "cat-file", "blob", ref + ":" + lock["archive"]])


def write_verified(path, data):
    if path.is_file() and sha(path.read_bytes()) == sha(data):
        return
    with tempfile.NamedTemporaryFile(dir=OUT, delete=False) as tmp:
        tmp.write(data)
    os.replace(tmp.name, path)


def restore():
    OUT.mkdir(exist_ok=True)
    lock = json.loads(Path("assets/map.lock.json").read_bytes())
    manifest = json.loads(Path("assets/campus.map.json").read_bytes())
    packed = archive(lock)
    if len(packed) != lock["bytes"] or sha(packed) != lock["sha256"]:
        raise RuntimeError("压缩包摘要不符，请核对地图标签和锁文件。")
    data = gzip.decompress(packed)
    if sha(data) != manifest["sha256"]:
        raise RuntimeError("解压后的地图与清单不符，已停止构建。")
    write_verified(OUT / "campus.glb.gz", packed)
    write_verified(OUT / "campus.glb", data)


def main():
    parser = argparse.ArgumentParser(description="珠海一中 · 仅在本机启动校园漫游")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="构建并执行回归测试，不启动房间")
    mode.add_argument("--build", action="store_true", help="只构建网页")
    mode.add_argument("--no-open", action="store_true", help="启动服务，手动打开浏览器")
    args = parser.parse_args()
    if sys.version_info < (3, 10):
        raise RuntimeError("请安装 Python 3.10 或更高版本。")
    os.chdir(ROOT)
    dependencies()
    restore()
    run("node", "src/pack.cjs")
    if args.check:
        run("node", "work/test-map.cjs")
        for test in ["football", "appearance", "mount", "chat", "conversations"]:
            run(PY, "-B", "online/test_" + test + ".py")
    elif not args.build:
        for port in (18784, 18785):
            with socket.socket() as sock:
                if sock.connect_ex(("127.0.0.1", port)) == 0:
                    raise RuntimeError(f"本机端口 {port} 已占用。如已启动本项目，刷新页面即可。")
        print("按 Ctrl+C 结束本地试玩。", flush=True)
        run(PY, "-B", "online/preview.py", *([] if args.no_open else ["--open"]))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        sys.exit(f"启动失败，{error}")
