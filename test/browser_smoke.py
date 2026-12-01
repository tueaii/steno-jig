"""Desktop end-to-end regression. Run with Python Playwright and Chromium installed."""
import functools
import json
import os
from pathlib import Path
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def play(page, codes):
    for code in codes:
        page.keyboard.down(code)
    for code in reversed(codes):
        page.keyboard.up(code)


def read_course():
    return json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import { targets, lessons } from './public/src/curriculum.js';"
        "import { codesFor } from './public/src/view.js';"
        "console.log(JSON.stringify({lessons, keys: Object.fromEntries("
        "[...targets.values()].map(t => [t.label, t.strokes.map(codesFor)]))}));"
    ], cwd=ROOT))


def finish_examples(page, keys):
    while page.get_by_text('Mastery check', exact=True).count() == 0:
        prompt = page.locator('.exercise-card h1').inner_text()
        card = page.locator('.exercise-card')
        step_text = card.locator('p').inner_text()
        step = int(step_text.split()[1]) - 1 if step_text.startswith('Stroke ') else 0
        play(page, keys[prompt][step])
        page.wait_for_function("!document.querySelector('.feedback.success')")


def run(url):
    course = read_course()
    with sync_playwright() as automation:
        browser = automation.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            args=['--no-sandbox', '--no-proxy-server'],
        )
        page = browser.new_page(viewport={'width': 1440, 'height': 900})
        failures = []
        page.on('pageerror', lambda error: failures.append(str(error)))
        page.goto(url)
        if os.environ.get('APP_SCREENSHOT'):
            page.screenshot(path=os.environ['APP_SCREENSHOT'])
        page.get_by_role('button', name='Start Learning').click()
        expect(page.get_by_role('heading', name='Your first key')).to_be_visible()
        expect(page.get_by_role('button', name='Meet short A')).to_be_disabled()
        page.get_by_role('button', name='See the keys').click()
        expect(page.locator('[data-key="KeyA"]')).to_have_class('key known target pulse')
        page.get_by_role('button', name='Try it now').click()
        page.keyboard.down('KeyA')
        expect(page.locator('[data-key="KeyA"]')).to_have_class('key known target held')
        page.keyboard.up('KeyA')
        expect(page.get_by_role('status')).to_contain_text('→ is')
        page.wait_for_function("!document.querySelector('.feedback.success')")
        page.keyboard.press('KeyW')
        expect(page.get_by_role('status')).to_contain_text('Different shape')
        finish_examples(page, course['keys'])
        expect(page.get_by_role('heading', name='Lesson mastered')).to_be_visible()
        expect(page.get_by_role('button', name='Meet short A')).to_be_enabled()
        page.reload()
        count = len(course['lessons'])
        expect(page.get_by_text(f'1 of {count} lessons mastered')).to_be_visible()

        page.get_by_role('button', name='Continue learning').click()
        page.get_by_role('button', name='See the keys').click()
        page.get_by_role('button', name='Try it now').click()
        page.get_by_role('button', name='Input settings').click()
        page.get_by_role('button', name='Arpeggiation').click()
        page.get_by_role('button', name='Dark', exact=True).click()
        page.get_by_role('button', name='Close settings').click()
        expect(page.locator('html')).to_have_attribute('data-theme', 'dark')
        page.keyboard.press('KeyC')
        expect(page.get_by_role('status')).to_contain_text('Listening')
        page.keyboard.press('Space')
        expect(page.get_by_role('status')).to_contain_text('Correct stroke')
        page.get_by_role('button', name='Settings', exact=True).click()
        page.get_by_role('button', name='Simultaneous').click()
        page.get_by_role('button', name='Light', exact=True).click()
        page.get_by_role('button', name='Close settings').click()
        page.wait_for_function("!document.querySelector('.feedback.success')")
        finish_examples(page, course['keys'])
        expect(page.get_by_role('heading', name='Lesson mastered')).to_be_visible()

        page.get_by_role('button', name='Keyboard test').click()
        page.keyboard.press('KeyC')
        page.keyboard.press('KeyP')
        play(page, ['KeyC', 'KeyP'])
        expect(page.get_by_role('heading', name='Combination registered')).to_be_visible()
        page.get_by_role('button', name='Next combination').click()
        for code in ['KeyA', 'KeyC', 'KeyP']:
            page.keyboard.press(code)
        for _ in range(3):
            play(page, ['KeyA', 'KeyC'])
        expect(page.get_by_role('heading', name='Possible keyboard limit')).to_be_visible()
        page.get_by_role('button', name='Progress', exact=True).click()
        expect(page.get_by_role('heading', name='Chord accuracy')).to_be_visible()
        expect(page.get_by_role('heading', name='Practice history')).to_be_visible()
        page.get_by_role('button', name='Practice', exact=True).click()
        page.get_by_role('button', name='Start daily practice').click()
        expect(page.locator('#time-left')).to_have_text('12:00')
        page.get_by_role('button', name='Finish session').click()
        expect(page.get_by_role('heading', name='Session complete')).to_be_visible()
        page.get_by_role('button', name='Continue learning').click()

        if os.environ.get('APP_QUICK') != '1':
            for index, lesson in enumerate(course['lessons'][2:], start=3):
                expect(page.get_by_role('heading', name=lesson['title'], exact=True)).to_be_visible()
                page.get_by_role('button', name='See the keys').click()
                while page.get_by_role('button', name='Show next shape').count():
                    page.get_by_role('button', name='Show next shape').click()
                page.get_by_role('button', name='Try it now').click()
                finish_examples(page, course['keys'])
                expect(page.get_by_role('heading', name='Lesson mastered')).to_be_visible()
                print('Mastered', index, lesson['title'], flush=True)
                if index < len(course['lessons']):
                    page.get_by_role('button', name='Next lesson').click()
            page.reload()
            expect(page.get_by_text(f'{count} of {count} lessons mastered')).to_be_visible()
        assert not failures, failures
        browser.close()


if __name__ == '__main__':
    if os.environ.get('APP_URL'):
        run(os.environ['APP_URL'])
    else:
        handler = functools.partial(QuietHandler, directory=ROOT / 'public')
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            run(f'http://127.0.0.1:{server.server_port}/')
