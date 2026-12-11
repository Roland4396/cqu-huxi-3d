"""Chrome/WebGL integration test. Run against an already-built Vite preview.
Requires Python Playwright (not an application dependency); see docs/style-verification.md.
"""
import json
import os
import sys
import subprocess
import re
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/cqu-huxi-3d/'
STYLES = 'maquette lego shanshui anime papercut holo autumn snow'.split()
BUDGET = {
    'color': dict(zip(STYLES, [25,11,48,40,55,26,58,62])),
    'clay': dict(zip(STYLES, [45,15,72,65,78,30,78,82])),
}
# Reference overview submissions, captured on the pre-optimization working tree.
COLOR_TRIANGLES = dict(zip(STYLES, [132340,460018,227650,201234,135578,108709,369438,513789]))
VENUES = """teaching information library first-lab second-lab student-center art humanities administration
science engineering-lab energy college-complex sports track courts song-track swim sw-track second-tennis
songyuan zhuyuan meiyuan lanyuan heyuan east-gate north-gate west-gate yun-lake jin-lake fountain garden""".split()
PROBE = """(() => {
 const proto=WebGL2RenderingContext.prototype, gpu=window.auditGPU={compile:0,link:0,deleted:0};
 const live={}, created={};
 for(const kind of ['Buffer','Texture','Program','Framebuffer','Renderbuffer','VertexArray']){
   const resources=live[kind]=new Set(); created[kind]=0;
   for(const op of ['create','delete']){
     const key=op+kind, original=proto[key];
     proto[key]=function(...args){
       const result=original.apply(this,args);
       if(op==='create' && result){resources.add(result);created[kind]++}
       if(op==='delete' && resources.delete(args[0]) && kind==='Program')gpu.deleted++;
       return result;
     }
   }
 }
 for(const [key,k] of [['compileShader','compile'],['linkProgram','link']]){
   const original=proto[key];
   proto[key]=function(...args){gpu[k]++;return original.apply(this,args)};
 }
 window.liveGL=()=>Object.fromEntries(Object.entries(live).map(([k,s])=>[k,s.size]));
 window.createdGL=created;
 // Never clear live sets on loss. Explicit deletes must already balance before loss.
 const get=proto.getExtension;
 proto.getExtension=function(name){
   const ext=get.call(this,name);
   if(name==='WEBGL_lose_context' && ext && !ext.__observed){
     ext.__observed=true;const lose=ext.loseContext.bind(ext);
     ext.loseContext=()=>{window.liveBeforeLoss=liveGL();lose()};
   }
   return ext;
 };
})()"""
LAYOUT = """() => {
 const rect = s => document.querySelector('.'+s)?.getBoundingClientRect(),
       dock = rect('huxi-style-dock');
 const hits = ['showcase-folio','scene-coordinate','campus-view-switch','scene-caption','folio-reopen-btn']
   .filter(s => {const b=rect(s); return b && Math.min(b.right,dock.right)>Math.max(b.left,dock.left)
                   && Math.min(b.bottom,dock.bottom)>Math.max(b.top,dock.top)});
 return {hits, overflow:document.documentElement.scrollWidth-innerWidth,
         offscreen:dock.left<0 || dock.right>innerWidth || dock.top<0 || dock.bottom>innerHeight};
}"""


FRAMES = '() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))'
PLATE_CSS = '''
.showcase-folio,.folio-reopen-btn,.huxi-style-dock,.campus-view-switch,.scene-caption,
.scene-coordinate,.campus-east-gate-pin,.huxi-ink-seal {display:none!important}
'''
ROOT = Path(__file__).resolve().parents[1]


def js_chunks(requests):
    return [s.rsplit('/',1)[-1].split('?')[0] for s in requests if '.js' in s.rsplit('/',1)[-1]]


def main():
    subprocess.run(['node', 'tests/build-fixture.mjs'], cwd=ROOT, check=True)
    errors, report = [], {'frames': {}}
    gallery = os.getenv('HUXI_GALLERY')
    def checkpoint(phase):
        if dest:=os.getenv('HUXI_REPORT_PATH'):
            Path(dest).write_text(json.dumps({**report,'phase':phase,'errors':errors},indent=2))

    with tempfile.TemporaryDirectory(dir=ROOT/'tests') as tmp, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get(
            'PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH','/usr/bin/google-chrome'), args=[
            '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
            '--renderer-process-limit=1','--disable-features=OptimizationGuideOnDeviceModel',
            '--num-raster-threads=1','--js-flags=--expose-gc --max-old-space-size=256'])
        report['chrome'] = browser.version

        def boot(query='?audit', width=1440, height=900, embedded=False):
            # A fresh storage/cache partition, with only one live page/context at a time.
            ctx = browser.new_context(viewport={'width':width,'height':height}, reduced_motion='reduce')
            ctx.add_init_script(PROBE)
            # Without a saved choice the exhibit follows Beijing time; check_mood
            # expects every fresh page to open in daylight.
            ctx.add_init_script("localStorage.setItem('cqu-campus-mood','day')")
            if embedded:
                ctx.add_init_script("""localStorage.setItem('huxi-campus-style-v1','snow');
                  window.styleMutations=[];
                  new MutationObserver(ms=>styleMutations.push(...ms.filter(m=>m.target===document.documentElement).map(m=>m.attributeName)))
                    .observe(document,{subtree:true,attributes:true,attributeFilter:['data-campus-style']})""")
            p=ctx.new_page()
            requests=[]
            p.on('request',lambda r:requests.append(r.url))
            def browser_error(message):
                errors.append(message)
                print('Browser error:',message,file=sys.stderr,flush=True)
            p.on('requestfailed',lambda r:print('Failed request:',r.failure,r.url,file=sys.stderr))
            p.on('console',lambda m:browser_error(m.text) if m.type=='error' else None)
            p.on('pageerror',lambda e:browser_error(str(e)))
            p.set_default_timeout(150000)
            p.goto(URL.rstrip('/')+'/'+query,wait_until='domcontentloaded')
            p.wait_for_function("window.__huxi && document.querySelector('.campus-scene.is-ready canvas')")
            return p, requests

        def ready(style):
            p.wait_for_function("s=>__huxi.styleState().error || __huxi.styleState().ready===s",arg=style)
            state=p.evaluate('__huxi.styleState()')
            assert state['requested']==state['ready']==style and not state['error'], state
            assert state['visibleWorlds']==([] if style=='maquette' else [style]),state
            assert state['campusVisible']==(style not in ('lego','holo')),state
            return state

        def click(s,i=0):
            p.evaluate('([s,i])=>document.querySelectorAll(s)[i].click()',[s,i])

        def select(s):
            click('.huxi-style-dock button',STYLES.index(s))
            ready(s)
            assert p.locator('.campus-scene').get_attribute('data-campus-style')==s

        def sample():
            return p.evaluate('({...__huxi.metrics(), ...auditGPU})')

        def flush():
            p.evaluate('''()=>{const g=document.querySelector('.scene-canvas canvas').getContext('webgl2');
              g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4)); gc()}''')

        def layout(plaque=True):
            r=p.evaluate(LAYOUT)
            assert r=={'hits':[],'overflow':0,'offscreen':False},r
            if plaque:
                hit=p.evaluate("""() => {
                  const a=__huxi.plaqueBounds(); if(!a)return [];
                  return ['showcase-folio','campus-view-switch','huxi-style-dock'].flatMap(s=>{
                    const b=document.querySelector('.'+s)?.getBoundingClientRect();
                    return b && b.left<a.right && a.left<b.right && b.top<a.bottom && a.top<b.bottom
                      ? [{element:s,bounds:b.toJSON()}] : []
                  })
                }""")
                assert not hit,(p.viewport_size,hit,p.evaluate('__huxi.plaqueBounds()'))

        def retire():
            result=p.evaluate("""()=>{__huxi.dispose();__huxi.dispose();return {
              ...__huxi.metrics(),...auditGPU,liveGLAfterLoss:liveGL(),liveBeforeLoss}}""")
            assert all(result[k]==0 for k in ['geometries','textures','programs']),result
            result['explicitProgramDeletes']=result['deleted']
            result['linkedPrograms']=result['link']
            assert result['explicitProgramDeletes']==result['linkedPrograms'],result
            assert not any(result['liveBeforeLoss'].values()) and not any(result['liveGLAfterLoss'].values()),result
            return result

        p,requests=boot()
        ready('maquette')
        assert p.locator('.campus-view-switch button').count()==9
        assert p.locator('.venue-row').count()==32
        p.evaluate("window.initialCanvas=document.querySelector('.scene-canvas canvas')")
        report['boot']=sample()
        report['coldChunks']=js_chunks(requests)
        # Reject a stale preview (e.g. a cached HTML entry from a previous build).
        entry=re.search(r'/assets/(index-[^"/]+\.js)',(ROOT/'dist/index.html').read_text()).group(1)
        assert entry in report['coldChunks'],(entry,report['coldChunks'])
        assert not any(re.match(r'huxi-(world-|surface-sampler)',s) for s in report['coldChunks'])
        report['gpu']=p.evaluate("""()=>{const g=initialCanvas.getContext('webgl2');
          return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}""")
        east,historic=sorted(p.evaluate('__huxi.survey()'),key=lambda b:b['name'])
        actual=[east['minX'],historic['maxX'],east['minX']-historic['maxX'],east['maxZ']-east['minZ']]
        assert [round(x,4) for x in actual]==[4.8300,2.9545,1.8755,2.6140],actual

        def check_mood(mode,s,mood):
            click('button.topbar-pill')
            assert p.locator('.campus-scene').get_attribute('data-campus-mood')==mood
            row=sample()
            assert row['calls']<=BUDGET[mode][s],(mode,s,mood,row)
            assert row['triangles']==COLOR_TRIANGLES[s]+(1771 if mode=='clay' else 0),(s,mode,row)
            return row

        # Whole-collection residency, not an FPS benchmark. Keep the actual DPR
        # and 2048 shadow map. The independent native desktop captures below must
        # reproduce every draw and triangle count from this small integration host.
        p.add_style_tag(content='.scene-canvas{width:220px!important;height:150px!important}')
        p.evaluate(FRAMES)
        for cycle in range(2):
            for mode in ('color','clay'):
                click('.mode-switch button',int(mode=='clay'))
                if mode=='clay':
                    p.wait_for_selector('.sandbox-bar')
                for s in STYLES:
                    select(s)
                    for mood in ('twilight','day'):
                        row=check_mood(mode,s,mood)
                        report['frames'][f'{cycle}/{mode}/{s}/{mood}']=row
                    print(f'{cycle} {mode:5} {s:9} {row}',file=sys.stderr,flush=True)
                    flush()
                # Enter modes and the next cycle from the same starting view.
                select('maquette')
            if cycle==0:
                assert ready('maquette')['built']==7
                warm=p.evaluate('({...auditGPU, buffers:createdGL.Buffer, textures:createdGL.Texture})')
        click('.mode-switch button')
        assert warm==p.evaluate('({...auditGPU, buffers:createdGL.Buffer, textures:createdGL.Texture})')
        report['warmDelta']={'compile':sample()['compile']-warm['compile'],'link':sample()['link']-warm['link']}
        assert p.evaluate("document.querySelector('.scene-canvas canvas')===initialCanvas")
        report['cycled']=sample()
        checkpoint('whole collection warmed')
        flush()
        report['disposed']=retire()
        checkpoint('whole collection teardown verified')
        p.context.close()
        print('Full collection teardown:',report['disposed'],file=sys.stderr,flush=True)

        # Every edition, both finishes and both moods at the actual desktop size.
        # Each cold Clay visit also tests that sculptors receive natural surfaces.
        report['desktop']={}
        for s in STYLES:
            p,requests=boot()
            ready('maquette')
            click('.mode-switch button',1)
            p.wait_for_selector('.sandbox-bar')
            select(s)
            for mode in ('clay','color'):
                click('.mode-switch button',int(mode=='clay'))
                for mood in ('twilight','day'):
                    row=check_mood(mode,s,mood)
                    ref=report['frames'][f'0/{mode}/{s}/{mood}']
                    assert (row['calls'],row['triangles'])==(ref['calls'],ref['triangles']),(s,row,ref)
                    report['desktop'][f'{mode}/{s}/{mood}']=row
                flush()
            for width,height in [(1440,900),(390,844)]:
                p.set_viewport_size({'width':width,'height':height})
                p.evaluate(FRAMES)
                for opened in (False,True):
                    if bool(p.locator('.showcase-folio').count())!=opened:
                        click('.folio-reopen-btn' if opened else '.folio-close-btn')
                    p.evaluate(FRAMES)
                    layout()
                    if width==1440 and not opened and gallery:
                        data=p.locator('.showcase-stage').screenshot(style=PLATE_CSS,animations='disabled')
                        Path(tmp,s+'.png').write_bytes(data)
                    if s=='lego' and (directory:=os.getenv('HUXI_QA_IMAGES')):
                        Path(directory).mkdir(exist_ok=True,parents=True)
                        p.screenshot(path=str(Path(directory)/f'{width}-{opened}.png'))
            click('.mode-switch button',1)
            p.wait_for_selector('.sandbox-bar')
            click('.venue-row__bulb')
            click('.sandbox-bar__actions button')     # all attended
            attended=sample()
            click('.sandbox-bar__actions button',1)   # all unlit
            unlit=sample()
            assert attended['triangles']>unlit['triangles'],(s,attended,unlit)
            click('.mode-switch button')
            flush()
            retire()
            p.context.close()
            print('Native desktop GPU, Clay actions and four layouts:',s,file=sys.stderr,flush=True)
        if gallery:
            from gallery import make_sheet
            make_sheet(Path(tmp),Path(gallery))

        # Hold actual network responses. No builder gets to run until released.
        p,requests=boot('?audit',390,844)
        delayed=[]
        p.route(re.compile(r'/huxi-world-(lego|holo|shanshui)-[^/]+\.js$'),lambda route:delayed.append(route))
        p.evaluate("()=>{for(const s of ['lego','holo','shanshui','papercut'])__huxi.setStyle(s)}")
        ready('papercut')
        assert len(delayed)==3 and ready('papercut')['built']==1
        for route in delayed: route.continue_()
        p.evaluate("""async urls=>{await Promise.all(urls.map(u=>import(u)));await new Promise(requestAnimationFrame)}""",
                   [r.request.url for r in delayed])
        assert ready('papercut')['built']==1
        # Capture the sampler-independent first visit separately on a fresh deep link below.
        p.evaluate("__huxi.setStyle('holo')")
        ready('holo')
        held=[]
        p.route('**/huxi-world-snow-*.js',lambda r:held.append(r))
        with p.expect_request('**/huxi-world-snow-*.js'):
            p.evaluate("__huxi.setStyle('snow')")
        p.evaluate(FRAMES)
        assert held
        pending=p.evaluate('__huxi.styleState()')
        assert pending['ready']=='holo' and pending['requested']=='snow'
        assert pending['visibleWorlds']==['holo'] and not pending['campusVisible']
        retire()
        for r in held:r.continue_()
        p.evaluate("async u=>{await import(u);await new Promise(requestAnimationFrame)}",held[0].request.url)
        assert p.evaluate("__huxi.styleState().built===0 && !Object.values(liveGL()).some(Boolean)")
        p.context.close()

        for style in ('lego','shanshui','holo'):
            p,requests=boot('?audit&style='+style,390,844)
            ready(style)
            assert p.locator('.huxi-style-dock button').nth(STYLES.index(style)).get_attribute('aria-pressed')=='true'
            assert any('surface-sampler-' in u for u in requests)==(style=='lego'),js_chunks(requests)
            if style=='lego':
                # Use a small host for the real GSAP clock on a software GPU.
                p.add_style_tag(content='.scene-canvas{width:224px!important;height:144px!important}')
                p.evaluate(FRAMES)
                p.emulate_media(reduced_motion='no-preference')
                p.evaluate('__huxi.setActive(true)')
                click('.huxi-style-dock__action')
                p.wait_for_function('__huxi.metrics().buildProgress===1')
                click('.huxi-style-dock__action')
                p.wait_for_function('0.02<__huxi.metrics().buildProgress && __huxi.metrics().buildProgress<1')
                select('holo')
                assert sample()['buildProgress']==1
            retire()
            p.context.close()
        p,requests=boot('fixture/tests/embedded.html?audit&style=holo',390,844,embedded=True)
        assert ready('maquette')['built']==0
        assert p.evaluate('fixtureVenues')==['huxi-'+id for id in VENUES]
        assert p.locator('.campus-view-switch button').count()==9
        assert p.evaluate("!('campusStyle' in document.documentElement.dataset) && !styleMutations.length")
        assert not any(re.match(r'huxi-(world-|surface-sampler)',s) for s in js_chunks(requests))
        p.evaluate("""()=>{__huxi.setActive(false);__huxi.focusPoint('library',false);
            __huxi.focusLandmark('eastGate',false);__huxi.setCameraOffset(.1);
            __huxi.setActivityMarkers([{landmark:'library',element:document.createElement('span')}]);
            __huxi.setActivityMarkers([])}""")
        retire()
        p.context.close()
        browser.close()
    report['errors']=errors
    print(json.dumps(report,indent=2))
    assert not errors,errors
    checkpoint('complete')


if __name__=='__main__':
    main()
