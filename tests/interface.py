"""Run after node build.mjs with Playwright and Chromium installed."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
import base64
import hashlib
import ssl
import subprocess
from time import monotonic
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

def wait_until(page, expression, timeout=10000):
    # Poll from the test runner so strict CSP can prohibit in-page eval.
    deadline = monotonic() + timeout / 1000
    while not page.evaluate(expression):
        if monotonic() >= deadline:
            raise AssertionError(expression)
        page.wait_for_timeout(100)


root = Path(__file__).resolve().parents[1] / 'dist'
assert (root / 'index.html').exists()
class ReleaseHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        for line in (root / '_headers').read_text().splitlines():
            if line.startswith('/'):
                applies = line == '/*' or line == self.path
            elif applies:
                name, value = line.strip().split(': ', 1)
                self.send_header(name, value)
        super().end_headers()


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(ReleaseHandler, directory=root))
# An ephemeral certificate is trusted only by this loopback test browser.
with TemporaryDirectory() as tmp:
    key = Path(tmp) / 'key.pem'
    cert = Path(tmp) / 'cert.pem'
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                    '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost',
                    '-addext', 'subjectAltName=IP:127.0.0.1'], check=True, stderr=subprocess.PIPE)
    public_key = subprocess.check_output(['openssl','pkey','-in',key,'-pubout','-outform','DER'])
    fingerprint = base64.b64encode(hashlib.sha256(public_key).digest()).decode()
    flags = ['--ignore-certificate-errors-spki-list=' + fingerprint]
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(cert, key)
    server.socket = tls.wrap_socket(server.socket, server_side=True)
Thread(target=server.serve_forever, daemon=True).start()
url = f'https://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    import shutil
    context = p.chromium.launch_persistent_context('', args=flags, executable_path=shutil.which('chromium'))
    page = context.new_page()
    page.set_viewport_size({'width': 360, 'height': 800})
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    response = page.goto(url)
    assert response.headers['referrer-policy'] == 'no-referrer'
    assert response.headers['x-content-type-options'] == 'nosniff'
    assert "frame-ancestors 'none'" in response.headers['content-security-policy']
    assert page.evaluate('isSecureContext')
    page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    cdp = context.new_cdp_session(page)
    report = cdp.send('Page.getInstallabilityErrors')
    print('Chromium installability', report)
    assert not report['installabilityErrors']
    context.close()
    browser = p.chromium.launch(args=flags, executable_path=shutil.which("chromium"))
    context = browser.new_context(viewport={"width": 360, "height": 800})
    page = context.new_page()
    page.route("https://suno.com/**", lambda route: route.fulfill(
        status=200, content_type="text/html", body="<p>Player placeholder</p>"))
    page.add_init_script("""window.violations = [];
        document.addEventListener('securitypolicyviolation', e => violations.push(e.blockedURI))""")
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    page.click('#portal summary')
    assert page.locator('#portal nav a').count() == 15
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#portal summary')
    page.click('.gold')
    for width in [320, 360, 390, 650, 651, 768, 1280]:
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
    page.set_viewport_size({"width": 360, "height": 800})
    page.click('#cinema summary')
    page.evaluate('document.querySelector("#film").play()')
    wait_until(page, 'document.querySelector("#film").currentTime > 0', timeout=6000)
    page.click('#cinema summary')
    wait_until(page, 'document.querySelector("#film").paused')
    for album in range(5):
        page.locator('#albums button').nth(album).click()
        assert page.locator('.song').count() == 10
    # Check all destinations without playing or downloading remote recordings.
    assert page.evaluate("""() => tracks.every(track => {
        select(track.n);
        return document.querySelector('#source').href === track.url &&
            document.querySelector('#embed iframe').src === track.url.replace('/song/', '/embed/') &&
            document.querySelector('#songTitle').textContent === track.title;
    })""")
    assert page.evaluate("violations") == []
    page.fill('#search', 'نداء العدين')
    assert page.locator('.song').count() == 1
    page.click('.song')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.evaluate('step(-1)')
    assert page.inner_text('#songTitle') == 'درس الطريق'
    page.evaluate('step(1)')
    page.click('#library summary')
    page.evaluate('document.querySelector("#brand").play()')
    wait_until(page, 'document.querySelector("#brand").currentTime > 0')
    assert not page.locator('#embed iframe').count()
    page.click('#retry')
    assert page.evaluate('document.querySelector("#brand").paused')
    page.evaluate('home()')
    assert page.evaluate("violations") == []
    context.set_offline(True)
    wait_until(page, "!navigator.onLine")
    page.reload()
    page.goto(url + '/?utm_source=share')
    assert page.evaluate(r'''async () => {
        const names = (await caches.keys()).filter(n => n.startsWith('alnashar-shell-'));
        if (names.length !== 1) return false;
        const requests = await (await caches.open(names[0])).keys();
        return requests.length === 10 && requests.every(r =>
            new URL(r.url).origin === location.origin && !new URL(r.url).search &&
            !/\.mp[34]$/.test(r.url));
    }''')
    page.click('.gold')
    page.locator('.song').first.click()
    assert page.evaluate("getComputedStyle(document.body).margin === '0px'")
    assert page.is_visible('#retry')
    assert not page.is_visible("#pdfPage")
    assert not page.is_visible("#poem")
    assert not page.locator("#pageLink").get_attribute("href")
    assert not page.locator('#embed iframe').count()
    context.set_offline(False)
    wait_until(page, "navigator.onLine")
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
    # Serve the provided local audio as a fixture, never alter the catalog or dist.
    page.route(url + '/audio/1.mp3', lambda route: route.fulfill(
        path=root / 'audio.mp3', content_type='audio/mpeg'))
    page.route(url + '/audio/10*.mp3', lambda route: route.fulfill(status=404))
    page.click('.gold')
    page.evaluate('''() => {
        [1,101,102].forEach(n => files.add(local(n)));
        select(1);
        playPart(101);
    }''')
    wait_until(page, 'phase === 1 && player.currentTime > 0')
    page.evaluate('playPart(102)')
    wait_until(page, "document.querySelector('#stage').textContent.includes('تعذّر')")
    assert not page.locator('#embed iframe').count()
    assert not errors, errors
    context.close()
    print('PASS')
