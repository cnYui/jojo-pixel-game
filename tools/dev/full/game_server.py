"""浏览器检查共用的本地服务器。

标准库的 HTTPServer 只让 5 个连接排队，页面一次要拉两百多个脚本和图片，机器一忙就会拒绝连接；
被拒的那个脚本浏览器不会重试，页面便永远停在加载画面。这里把排队数调大，并用长连接减少新建连接。
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


class QuietHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_):
        pass


class GameServer(ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True

    def handle_error(self, request, client_address):
        """页面关掉时还没传完的文件会报连接中断，不算错。"""
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


def serve(root):
    """在空闲端口上提供 root 目录，返回已经在跑的服务器；用完调 shutdown()。"""
    server = GameServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    return server
