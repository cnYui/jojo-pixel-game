"""解包成品并用本机 Playwright 验证；公网脚本统一由验收替身接管。"""
import argparse
import functools
import http.server
from pathlib import Path
import subprocess
import sys
import threading
import zipfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'release'))
from run_full_campaign import Handler
from build_platforms import check_iq_files


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    dist = args.out / 'ad-test-dist'
    with zipfile.ZipFile(args.archive) as archive:
        check_iq_files({name: archive.read(name) for name in archive.namelist()})
        assert args.archive.stat().st_size < 20_000_000
        assert 'index.html' in archive.namelist()
        archive.extractall(dist)
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(dist))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        result = subprocess.run(['node', str(HERE / 'test_package.cjs'), '--url', f'http://127.0.0.1:{server.server_port}/index.html', '--out', str(args.out)])
        server.shutdown()
    raise SystemExit(result.returncode)
