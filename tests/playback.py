"""Run after node build.mjs with Playwright and Chromium installed."""
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright, Error

root = Path(__file__).resolve().parents[1] / 'dist'
assert (root / 'index.html').exists()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    import shutil
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    context = browser.new_context()
    pages = [context.new_page() for _ in range(5)]
    for page in pages:
        page.goto(url)
        page.click('.gold')
    failed = []
    for index in range(10):
        for album, page in enumerate(pages):
            page.locator('#albums button').nth(album).click()
            page.locator('.song').nth(index).click()
        for album, page in enumerate(pages):
            number = album * 10 + index + 1
            try:
                if page.is_visible('#audio'):
                    page.wait_for_function('document.querySelector("#audio").currentTime > 0', timeout=10000)
                else:
                    frame = page.frame_locator('#embed iframe')
                    button = frame.locator('button').first
                    button.wait_for(timeout=12000)
                    page.wait_for_timeout(1300)
                    button.click(timeout=4000)
                    try:
                        frame.locator('body').filter(has_text=r'0:00').wait_for(state='hidden', timeout=3500)
                    except Error:
                        if frame.locator('body').inner_text().count('0:00') == 2:
                            button.click(timeout=3000)
                    frame.locator('body').filter(has_text=re.compile(r"0:0[1-9]")).wait_for(timeout=8000)
                print('OK', number, flush=True)
            except Error as e:
                print('FAIL', number, str(e)[:100], flush=True)
                failed.append(number)
            page.evaluate('stopPlayback()')
    browser.close()
    print('Failed:', failed)
    raise SystemExit(bool(failed))
