"""Exercise the live stories in Safari using the shared layout assertions."""
import json
import os
import subprocess
import time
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
    wait = WebDriverWait(driver, 15, poll_frequency=.1)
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
    for i, (chapter, beat, frame) in enumerate(stops):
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
        if i == 1:
            print("pixels",driver.execute_script("""
                const c=document.querySelector('.sc-stage canvas'),g=c.getContext('2d');
                const data=g.getImageData(0,0,c.width,c.height).data;
                let bright=0, opaque=0;
                for(let j=0;j<data.length;j+=64){
                    bright+=data[j]>40||data[j+1]>40||data[j+2]>40;
                    opaque+=data[j+3]>0;
                }
                return [c.width,c.height,bright,opaque,c.getBoundingClientRect().toJSON()];
            """))
            for mode,css in [('normal',''),('blend','mix-blend-mode:normal'),('mask','mask:none'),('front','z-index:10;mask:none;mix-blend-mode:normal'),('image','')]:
                driver.execute_script("""
                    const c=document.querySelector('.sc-stage canvas');
                    c.style.cssText=arguments[0];
                    if(arguments[1]==='image'){
                        const im=document.createElement('img');
                        im.src=c.toDataURL('image/jpeg');
                        im.style.cssText='position:fixed;top:100px;left:0;width:90vw;z-index:999999';
                        document.body.append(im);
                    }""",css,mode)
                time.sleep(.45)
                driver.save_screenshot(f"shots/{mode}.png")
                if mode=="normal":
                    subprocess.run(["screencapture","-x","shots/display.png"],check=False)
            return []
        errors = layout_errors(page)
        if errors:
            issues.append((i,errors))
        if errors or i in (1, len(stops)//2, len(stops)-2):
            driver.save_screenshot(f"shots/{slug}-{i}.png")
    issues.extend(driver.execute_script("""
        if(!window.played) problems.push('no decoded motion observed');
        for (const e of performance.getEntriesByType('resource'))
            if(e.name.includes('/3d/scroll/') && e.responseStatus>=400) problems.push(e.name);
        return problems;
    """))
    print(slug, len(stops), "stops", issues, driver.execute_script("""
        const s=document.querySelector('.scrolly').scrollyState;
        return {video:s.video,decoded:s.decoded,played:!!window.played};
    """))
    driver.find_element(By.CSS_SELECTOR, ".sc-nav .sc-skip").click()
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
