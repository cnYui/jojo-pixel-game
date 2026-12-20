# 默认只监听本机，测试通过端口0获取空闲端口，避免占用用户已经运行的服务。
import argparse
import functools
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

GAME = Path(__file__).resolve().parents[2] / '游戏'
# 从子目录启动时，浏览器会把入口的 ../../ 解析到站点根。仅映射已核对的公共脚本，不开放仓库目录。
SHARED = {
    '/' + key: GAME.parents[1] / key for key in (
        'data/episode-fx-f24.js', 'engine/side-fx-bind.js', 'engine/side-fx.js',
        'data/episode-fx-p5.js', 'engine/bind-P5.js', 'engine/field-layer.js', 'engine/field-p5.js',
        'engine/shared/fx_mid.js', 'engine/shared/post.js', 'engine/shared/stage-depth.js',
        'engine/shared/px.js', 'engine/shared/hit-reactions.js', 'engine/shared/enemy-ultimate.js', 'engine/shared/jojo-pixelfx.js',
        'engine/shared/battle-score.js', 'engine/shared/stand-attack-fx.js',
        'engine/shared/p45/fx.js', 'engine/shared/p45/audio.js', 'engine/shared/p45/party.js',
        'engine/shared/p45/bg.js', 'engine/shared/p45/debug.js', 'engine/shared/p45/timestop.js',
        'engine/status-core.js', 'data/status-icons.js', 'engine/status-view.js', 'engine/status-runtime.js',
    )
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
