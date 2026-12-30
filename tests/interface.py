"""Run after node build.mjs with Playwright and Chromium installed."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'dist'
assert (root / 'index.html').exists()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    import shutil
    context = p.chromium.launch_persistent_context('', executable_path=shutil.which('chromium'))
    page = context.new_page()
    page.set_viewport_size({'width': 360, 'height': 800})
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    cdp = context.new_cdp_session(page)
    report = cdp.send('Page.getInstallabilityErrors')
    print('Chromium installability', report)
    assert not report['installabilityErrors']
    context.close()
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    context = browser.new_context(viewport={"width": 360, "height": 800})
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    page.click('.gold')
    page.click('#cinema summary')
    page.evaluate('document.querySelector("#film").play()')
    page.wait_for_function('document.querySelector("#film").currentTime > 0', timeout=6000)
    page.click('#cinema summary')
    page.wait_for_function('document.querySelector("#film").paused')
    for album in range(5):
        page.locator('#albums button').nth(album).click()
        assert page.locator('.song').count() == 10
    page.fill('#search', 'نداء العدين')
    assert page.locator('.song').count() == 1
    page.click('.song')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.evaluate('step(-1)')
    assert page.inner_text('#songTitle') == 'درس الطريق'
    page.evaluate('step(1)')
    page.click('summary')
    page.evaluate('document.querySelector("#brand").play()')
    page.wait_for_function('document.querySelector("#brand").currentTime > 0')
    assert not page.locator('#embed iframe').count()
    page.click('#retry')
    assert page.evaluate('document.querySelector("#brand").paused')
    page.evaluate('home()')
    context.set_offline(True)
    page.wait_for_function("!navigator.onLine")
    page.reload()
    page.click('.gold')
    page.locator('.song').first.click()
    assert page.is_visible('#retry')
    assert not page.is_visible("#pdfPage")
    assert not page.is_visible("#poem")
    assert not page.locator("#pageLink").get_attribute("href")
    assert not page.locator('#embed iframe').count()
    context.set_offline(False)
    page.wait_for_function("navigator.onLine")
    page.click('#retry')
    assert page.locator('#embed iframe').count() == 1
    page.evaluate("home()")
    page.set_viewport_size({"width": 320, "height": 640})
    page.add_init_script("Date.now = () => Date.parse('2026-12-31T20:59:59Z')")
    page.reload()
    assert page.is_visible('#timer')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.inner_text("#timer span:last-child b") == "٠١"
    page.evaluate("Date.now = () => Date.parse('2026-12-31T21:00:00Z')")
    page.wait_for_selector("#timer", state="hidden", timeout=4000)
    assert page.is_hidden('#timer')
    assert 'مرحباً' in page.inner_text('#opening')
    assert not errors, errors
    context.close()
    print('PASS')
