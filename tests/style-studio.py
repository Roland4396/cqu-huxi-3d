"""Chrome/WebGL integration test. Run against an already-built Vite preview.
Requires Python Playwright (not an application dependency); see docs/style-verification.md.
"""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/cqu-huxi-3d/'
STYLES = 'maquette lego shanshui anime papercut holo autumn snow'.split()
PROBE = """window.auditGPU = {compile:0, link:0, deleted:0};
for (const [method,k] of [['compileShader','compile'],['linkProgram','link'],['deleteProgram','deleted']]) {
  const proto = WebGL2RenderingContext.prototype, original = proto[method];
  proto[method] = function(...args) { auditGPU[k]++; return original.apply(this,args); };
}"""
LAYOUT = """() => {
 const rect = s => document.querySelector('.'+s)?.getBoundingClientRect(),
       dock = rect('huxi-style-dock');
 const hits = ['showcase-folio','scene-coordinate','campus-view-switch','scene-caption','folio-reopen-btn']
   .filter(s => {const b=rect(s); return b && Math.min(b.right,dock.right)>Math.max(b.left,dock.left)
                   && Math.min(b.bottom,dock.bottom)>Math.max(b.top,dock.top)});
 return {hits, overflow:document.documentElement.scrollWidth-innerWidth,
         offscreen:dock.left<0 || dock.right>innerWidth || dock.top<0 || dock.bottom>innerHeight};
}"""


def main():
    errors, report = [], {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH', '/usr/bin/google-chrome'),
            args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
        )
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
        ctx.add_init_script(PROBE)

        def boot(style=None):
            page = ctx.new_page()
            page.set_default_timeout(120000)
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(str(e)))
            if style:
                page.set_viewport_size({'width': 390, 'height': 844})
            page.goto(URL + '?audit' + ('&style=' + style if style else ''), wait_until='domcontentloaded')
            page.wait_for_function("window.__huxi && document.querySelector('.campus-scene.is-ready canvas')")
            return page

        p = boot()

        def click(selector, i=0):
            p.evaluate('([s,i]) => document.querySelectorAll(s)[i].click()', [selector,i])

        def sample():
            return p.evaluate('() => ({...auditGPU,...__huxi.metrics()})')

        def capture(name):
            if directory := os.environ.get('HUXI_QA_IMAGES'):
                path = Path(directory)
                path.mkdir(parents=True, exist_ok=True)
                p.screenshot(path=str(path / (name + '.png')))

        def layout():
            result = p.evaluate(LAYOUT)
            assert result == {'hits': [], 'overflow': 0, 'offscreen': False}, result

        assert p.locator('.campus-view-switch button').count() == 9
        assert p.locator('.venue-row').count() == 32
        p.evaluate("window.initialCanvas = document.querySelector('.scene-canvas canvas')")
        report['boot'] = sample()
        report['gpu'] = p.evaluate("""() => {
          const gl = initialCanvas.getContext('webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
          return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        }""")
        for mode in ['color', 'clay']:
            if mode == 'clay':
                click('.mode-switch button', 1)
                p.wait_for_selector('.sandbox-bar')
            draws = {}
            for i in [*range(8), 0]:
                click('.huxi-style-dock button', i)
                assert p.locator('.campus-scene').get_attribute('data-campus-style') == STYLES[i]
                layout()
                click('button.topbar-pill')
                click('button.topbar-pill')  # settled daylight frame, not the shadow-atlas refresh
                draws[STYLES[i]] = sample()['calls']
                print(f'{mode:5} {STYLES[i]:9} {draws[STYLES[i]]}', file=sys.stderr, flush=True)
            report[mode] = draws
        for selector, i in [('.venue-row__bulb', 0), ('.sandbox-bar__actions button', 0),
                            ('.sandbox-bar__actions button', 1), ('.mode-switch button', 0)]:
            click(selector, i)
        assert p.evaluate("document.querySelector('.scene-canvas canvas') === initialCanvas")

        # Reopen and close the folio on both viewports with the widest (LEGO) dock.
        click('.huxi-style-dock button', 1)
        layout()
        capture('desktop')
        p.locator('.folio-close-btn').click()
        layout()
        p.set_viewport_size({'width': 390, 'height': 844})
        p.wait_for_function("innerWidth === 390 && !document.querySelector('.huxi-style-dock.has-folio')")
        # Wait for the ResizeObserver and the responsive layout to paint,
        # rather than sampling an interpolated desktop position mid-resize.
        p.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
        for folio in ['closed', 'open']:
            if folio == 'open':
                p.locator('.folio-reopen-btn').click()
            for i in [0, 1]:  # regular and widest dock (replay button)
                click('.huxi-style-dock button', i)
                layout()

            capture('mobile-' + folio)

        # Test the actual tween, then interrupt a replay by changing edition.
        p.emulate_media(reduced_motion='no-preference')
        p.locator('.huxi-style-dock button').nth(1).click()
        p.wait_for_timeout(2600)
        p.locator('.huxi-style-dock__action').click()
        p.wait_for_timeout(220)
        click('.huxi-style-dock button', 5)
        click('button.topbar-pill')
        p.wait_for_timeout(1150)
        report['cycled'] = sample()
        report['disposed'] = p.evaluate("() => { __huxi.dispose(); return __huxi.metrics() }")
        report['explicitProgramDeletes'] = p.evaluate('auditGPU.deleted')
        p.close()

        for style in ('lego', 'shanshui', 'holo'):
            p = boot(style)
            assert p.locator('.campus-scene').get_attribute('data-campus-style') == style
            assert p.locator('.huxi-style-dock button').nth(STYLES.index(style)).get_attribute('aria-pressed') == 'true'
            print(f'deep link {style}: OK', file=sys.stderr)
            p.evaluate('__huxi.dispose()')
            p.close()
        browser.close()
    report['errors'] = errors
    print(json.dumps(report, indent=2))
    assert report['color']['maquette'] <= 88
    for mode in ['color', 'clay']:
        assert max(report[mode].values()) <= report[mode]['maquette'] + 6
    for counter in ['compile', 'link']:
        assert report['cycled'][counter] == report['boot'][counter]
    assert all(report['disposed'][k] == 0 for k in ['geometries', 'textures', 'programs'])
    assert report['explicitProgramDeletes'] == report['cycled']['link']
    assert not errors, errors


if __name__ == '__main__':
    main()
