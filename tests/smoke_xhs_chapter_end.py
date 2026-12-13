"""对小红书成品 ZIP 跑章末结算，跳过战斗，保留真实定格、菜单、存档和下章启动。"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


class LocalServer(ThreadingHTTPServer):
    # Windows 删除临时包前必须等所有分包读取线程关闭文件。
    daemon_threads = False

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def tap(page, label):
    page.wait_for_function("label => window.G?.ui.menu?.options.includes(label) && G.ui.menu.t > .12",
                           arg=label, timeout=12000)
    x, y = page.evaluate("""label => {
        const m = G.ui.menu, i = m.options.indexOf(label), r = G.screen.getBoundingClientRect();
        let x, y;
        if (m.horizontal) {
            const points = [];
            for (let a = 0; a < 640; a++) if (m.hit({x:a,y:326},m) === i) points.push(a);
            x = points[points.length >> 1]; y = 326;
        } else {
            const l = G.ui.menuLayout(m);
            x = l.x + l.w/2; y = l.oy + 26*i + 8;
        }
        return [r.left+x*r.width/640, r.top+y*r.height/360];
    }""", label)
    page.touchscreen.tap(x, y)


def check(page, url):
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.G?.booted && G.ui.menu", timeout=30000)
    variant, keys = page.evaluate("""() => {
        if (G.dbg.autotest || G.CHAPTERS.some(c => !c.run)) throw Error('章节配置异常');
        window.endCount = 0;
        const original = G.uifx.tbc;
        G.uifx.tbc = function(opts) {
            endCount++;
            return original.call(this, {...opts, hold:.1});
        };
        // 只替换第一章剧情。后续结算走实际入口，不能从测试里写入进度或定格标记。
        G.CHAPTERS.find(c => c.key === 'ch1').run = async () => {
            G.fadeA = 0;
            await G.S.tbc();
        };
        return [XHS_VARIANT, G.CHAPTERS.map(c => c.key)];
    }""")
    assert variant in ("demo", "full")
    if variant == "demo":
        assert keys == ["ch1"]
    else:
        assert keys == ["prologue", *[f"ch{i}" for i in range(1, 9 if len(keys) == 10 else 12)], "final"]
    tap(page, "选择章节")
    page.wait_for_function("G.ui.menu?.options.some(x=>x.startsWith('第1章'))")
    tap(page, page.evaluate("G.ui.menu.options.find(x=>x.startsWith('第1章'))"))
    if variant == "demo":
        page.wait_for_function("document.body.innerText.includes('第一章试玩结束')", timeout=12000)
        assert page.evaluate("endCount === 1 && G.CHAPTERS.length === 1")
        return
    tap(page, "继续下一章")
    page.wait_for_function("G.curChapter === 2 && G.scene.name === 'world'", timeout=12000)
    assert page.evaluate("endCount === 1 && G.progress.max >= 2")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.G?.booted && G.ui.menu", timeout=30000)
    assert page.evaluate("G.progress.max >= 2")
    tap(page, "选择章节")
    for _ in range((len(keys)-1)//5):
        tap(page, "下一页")
        page.wait_for_timeout(350)
    page.wait_for_function("G.ui.menu?.options.some(x=>x.startsWith('终章'))", timeout=6000)
    tap(page, page.evaluate("G.ui.menu.options.find(x=>x.startsWith('终章'))"))
    page.wait_for_function("G.CHAPTERS[G.curChapter]?.key === 'final' && G.scene.name === 'world'")
    page.wait_for_timeout(900)
    assert not page.evaluate("document.getElementById('loading')?.innerText")


def run(browser, archive):
    with TemporaryDirectory() as directory, ZipFile(archive) as bundle:
        bundle.extractall(directory)
        with LocalServer(("127.0.0.1", 0), partial(Handler, directory=directory)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            page = browser.new_page(viewport={"width":844, "height":390}, is_mobile=True, has_touch=True)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(
                ("http://127.0.0.1:", "blob:", "data:")) else r.abort())
            try:
                check(page, f"http://127.0.0.1:{server.server_port}/index.html")
                assert not errors, errors
                print("PASS", Path(archive).name, flush=True)
            except Exception:
                print("FAIL", archive, errors, page.evaluate("document.getElementById('loading')?.innerText"))
                raise
            finally:
                page.close()
                server.shutdown()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("请传入至少一个小红书发行 ZIP 路径")
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for file in sys.argv[1:]:
            run(browser, file)
        browser.close()
