# 默认只监听本机，测试通过端口0获取空闲端口，避免占用用户已经运行的服务。
import argparse
import functools
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import re

GAME = Path(__file__).resolve().parents[2] / '游戏'
# 从子目录启动时，浏览器会把入口的 ../../ 解析到站点根。仅映射入口 index.html 明确声明的公共脚本，不开放仓库目录。
SHARED = {
    '/' + key: GAME.parents[1] / key
    for key in re.findall(r'<script\b[^>]*\bsrc="\.\./\.\./((?:data|engine|src|story)/[^"]+)"', (GAME / 'index.html').read_text('utf-8'))
    if re.fullmatch(r'(?:data|engine|src|story)/(?:[\w-]+/)*[\w-]+\.js', key)
}


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        shared = SHARED.get(path.partition('?')[0])
        if shared is not None:
            return str(shared)
        return super().translate_path(path)

    def log_message(self, *_):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description='第五部本地静态服务器')
    parser.add_argument('--port', type=int, default=8755)
    args = parser.parse_args()
    handler = functools.partial(Handler, directory=str(GAME))
    with ThreadingHTTPServer(('127.0.0.1', args.port), handler) as server:
        print(json.dumps({'url': f'http://127.0.0.1:{server.server_port}/'}), flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
