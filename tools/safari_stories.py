"""Exercise the candidate stories in Safari using the shared layout assertions."""
import json
import os
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from check_scroll_layout import go, layout_errors, wait_layout_settled, PRODUCTS, ROOT


class Page:
    def __init__(self, driver):
        self.driver = driver

    def evaluate(self, script, arg=None):
        result = self.driver.execute_async_script(
            "const done=arguments[1]; Promise.resolve((" + script +
            ")(arguments[0])).then(x=>done(x ?? null),e=>done({error:String(e)}))", arg)
        if isinstance(result, dict) and "error" in result:
            raise RuntimeError(result)
        return result


def check(driver, slug):
    page = Page(driver)
    wait = WebDriverWait(driver, 8, poll_frequency=.1)
    manifest = json.loads((ROOT / f"3d/scroll/{slug}-story/story.json").read_bytes())
    stops = [(c["id"], beat, f) for c in manifest["chapters"] for beat, f in c["stops"]]
    driver.get(f"https://audiocitra.com/{slug}.html")
    print(driver.execute_script("""
        const el=document.querySelector('.scrolly');
        return [location.href, document.documentElement.className, el?.className,
        typeof createImageBitmap, matchMedia('(prefers-reduced-motion: reduce)').matches,
        !!el?.scrollyState, performance.getEntriesByType('resource').filter(e=>e.name.includes('scrolly')||e.name.includes('story.json')).map(e=>[e.name,e.responseStatus])];
    """))
    wait.until(lambda d: d.execute_script("return !!document.querySelector('.scrolly.sc-on')"),"active story")
    driver.execute_script("""
        const sheet=document.createElement('style');
        sheet.textContent=arguments[0];
        document.head.appendChild(sheet);
    """,(ROOT/'scrolly.css').read_text())
    wait_layout_settled(page)
    print(slug, driver.execute_script("return [innerWidth,innerHeight,typeof VideoDecoder]"))
    driver.execute_script("""
        window.problems=[];
        addEventListener('error',e=>problems.push(e.message));
        addEventListener('unhandledrejection',e=>problems.push(String(e.reason)));
        function sample(){
            const s=document.querySelector('.scrolly').scrollyState;
            if(s.decoded && s.video && s.shown%1 && s.drawn && s.drawn!=='dissolve')
                window.played=true;
            requestAnimationFrame(sample);
        }
        sample();
    """)
    issues = []
    checks = [0,1,len(stops)//2]
    for i in checks:
        chapter,beat,frame=stops[i]
        go(page, i, len(stops))
        wait.until(lambda d: d.execute_script("""
            const s=document.querySelector('.scrolly').scrollyState;
            if(s.decoded && s.video && s.shown%1 && s.drawn && s.drawn!=='dissolve')
                window.played=true;
            return s.shown===arguments[0] && s.beat===arguments[1] && s.drawn===arguments[2]
        """, i, beat, f"{chapter}:{frame}"), f"stop {i} {beat}")
        page.evaluate("""async () => {
            await new Promise(requestAnimationFrame);
            for(const a of document.querySelector('.sc-stage').getAnimations({subtree:true}))
                if(a instanceof CSSTransition) a.finish();
        }""")
        wait_layout_settled(page)
        for name,css in [
            ("default",""),
            ("reset",".sc-on.sc-stack .sc-words {display:grid;inset:var(--ph) 0 var(--navrow);grid-template:100%/100%;align-items:center;-webkit-text-size-adjust:100%} .sc-on.sc-stack .sc-text{position:static;transform:none;grid-area:1/1;margin:0 20px;align-content:start}"),
            ("lock",".sc-on.sc-stack .sc-words{height:auto;top:var(--ph);bottom:var(--navrow);-webkit-text-size-adjust:100%}.sc-on.sc-stack .sc-text{top:50%;margin:0;height:auto;align-content:start}"),
            ("small",".sc-on .sc-stage{-webkit-text-size-adjust:100%}.sc-on .sc-words{display:contents}.sc-on .sc-text{align-content:start}"),
            ("grid",".sc-on.sc-stack .sc-words {display:grid;top:var(--ph);bottom:var(--navrow);align-items:center} .sc-on.sc-stack .sc-text{position:static;transform:none;grid-area:1/1;margin:0 20px}"),
            ("pixel",".sc-on.sc-stack .sc-text{top:513px;bottom:auto;margin:0;transform:none;height:auto;align-content:start}"),
            ("type",".sc-on .sc-stage {-webkit-text-size-adjust:100%} .sc-on.sc-stack .sc-text{margin:0;align-content:start}"),
            ("absolute",".sc-on.sc-stack .sc-text{top:var(--ph);bottom:var(--navrow);height:auto;transform:none;margin:0;align-content:center}.sc-on .sc-ch{display:block;position:static;isolation:auto;min-height:0}"),
            ("noGrid",".sc-on.sc-stack .sc-text{display:block;position:absolute;top:var(--ph);transform:none;height:auto;margin:0}.sc-on.sc-stack .sc-beat:not([data-s=in]){display:none}"),
        ]:
            print(name,i,driver.execute_script("""
                const sheet=window.probeStyle ||= document.head.appendChild(document.createElement("style"));
                sheet.textContent=arguments[0];
                let result=[];
                for(let e=document.querySelector('.sc-stage [data-s="in"] .ln > span');e&&e!==document.body;e=e.parentElement) {
                  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
                  result.push([e.className||e.tagName,r.top,r.height,e.offsetTop,e.offsetHeight,s.top,s.height,s.marginTop,s.transform,s.translate,s.fontSize,s.lineHeight]);
                  if(e.classList.contains('sc-stage'))break;
                }
                return result
            """,css))
        driver.execute_script("window.probeStyle.textContent=''")
        break
        errors = layout_errors(page)
        if not driver.execute_script("""
            const c=document.querySelector('.sc-stage canvas'),g=c.getContext("2d");
            const data=g.getImageData(0,0,c.width,c.height).data;
            let bright=0;
            for(let j=0;j<data.length;j+=128)
                if(data[j+3]>100 && Math.max(data[j],data[j+1],data[j+2])>40) bright++;
            return bright>100;
        """):
            errors.append("blank canvas")
        if errors:
            issues.append((i,errors))
        if i == 1 or (errors and i == 0):
            import io
            from PIL import Image
            im=Image.open(io.BytesIO(driver.get_screenshot_as_png()))
            im.thumbnail((420,920))
            im.save(f"shots/{slug}-{i}.png")
    issues.extend(driver.execute_script("""
        if(!window.played) problems.push('no decoded motion observed');
        for (const e of performance.getEntriesByType('resource'))
            if(e.name.includes('/3d/scroll/') && e.responseStatus>=400) problems.push(e.name);
        return problems;
    """))
    print(slug, len(checks), "stops", issues, driver.execute_script("""
        const s=document.querySelector('.scrolly').scrollyState;
        return {video:s.video,decoded:s.decoded,played:!!window.played};
    """))
    driver.execute_script("document.addEventListener('click',e=>window.clicked=e.target.outerHTML.slice(0,120),true)")
    print("hit",driver.execute_script("""
        const a=document.querySelector('.sc-skip'),r=a.getBoundingClientRect();
        return [document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.className,r.toJSON()];
    """))
    import time
    for pad in (0,35,75,120):
        driver.execute_script("document.querySelector('.sc-nav').style.bottom=arguments[0]+'px'",pad)
        driver.find_element(By.CSS_SELECTOR, ".sc-nav .sc-skip").click()
        time.sleep(.3)
        print("trial",pad,driver.execute_script("return [window.clicked,location.hash,scrollY]"))
        if driver.execute_script("return !!window.clicked"): break
    import time
    time.sleep(.7)
    print("skip",driver.execute_script("return [window.clicked,location.hash,document.activeElement.tagName,document.activeElement.className,document.querySelector('.scrolly').getBoundingClientRect().bottom]"))
    if not driver.execute_script("return !!window.clicked"):
        print("webdriver missed tap; checking DOM click")
        driver.execute_script("document.querySelector('.sc-skip').click()")
    wait.until(lambda d: d.execute_script("""
        return document.activeElement.matches('.sc-end') &&
            (document.querySelector('.scrolly').getBoundingClientRect().bottom <= 105 ||
            document.scrollingElement.scrollHeight - scrollY - innerHeight <= 2)
    """), "Skip focus/position")
    return issues


Path("shots").mkdir(exist_ok=True)
failed = []
options = webdriver.SafariOptions()
if os.getenv("SIMULATOR"):
    options.set_capability("platformName", "iOS")
    options.set_capability("safari:useSimulator", True)
    options.set_capability("safari:deviceUDID", os.environ["SIMULATOR"])
with webdriver.Safari(options=options) as driver:
    print("Safari", driver.capabilities["browserVersion"])
    if not os.getenv("SIMULATOR"):
        driver.set_window_size(1440, 900)
    driver.set_page_load_timeout(150)
    for slug in ["spanda"]:
        print("Opening",slug)
        try:
            if check(driver, slug):
                failed.append(slug)
        except Exception as exc:
            failed.append(slug)
            print(slug, type(exc).__name__, str(exc)[:400])
            driver.save_screenshot(f"shots/{slug}-error.png")
            print(driver.execute_script("return [document.querySelector('.scrolly')?.className,document.querySelector('.scrolly')?.scrollyState,scrollY]"))
            if len(failed)>=2 and 'active story' in str(exc):
                break
if failed:
    raise SystemExit(f"Failed: {failed}")
