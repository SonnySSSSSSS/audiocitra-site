"""Exercise the live stories in Safari using the shared layout assertions."""
import json
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from check_scroll_layout import go, layout_errors, wait_layout_settled, PRODUCTS, ROOT


class Page:
    def __init__(self, driver):
        self.driver = driver

    def evaluate(self, script, arg=None):
        return self.driver.execute_async_script(
            "const done=arguments[1]; Promise.resolve((" + script +
            ")(arguments[0])).then(x=>done(x ?? null),e=>done({error:String(e)}))", arg)


def check(driver, slug):
    page = Page(driver)
    wait = WebDriverWait(driver, 15, poll_frequency=.1)
    manifest = json.loads((ROOT / f"3d/scroll/{slug}-story/story.json").read_bytes())
    stops = [(c["id"], beat, f) for c in manifest["chapters"] for beat, f in c["stops"]]
    driver.get(f"https://audiocitra.com/{slug}.html")
    wait.until(lambda d: d.find_elements(By.CSS_SELECTOR, ".scrolly.sc-on"))
    wait_layout_settled(page)
    print(slug, driver.execute_script("return [innerWidth,innerHeight,typeof VideoDecoder]"))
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
        errors = layout_errors(page)
        if errors:
            issues.append((i,errors))
        if errors or i in (1, len(stops)//2, len(stops)-2):
            driver.save_screenshot(f"shots/{slug}-{i}.png")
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
with webdriver.Safari() as driver:
    print("Safari", driver.capabilities["browserVersion"])
    driver.set_window_size(1440, 900)
    for slug in PRODUCTS:
        try:
            if check(driver, slug):
                failed.append(slug)
        except Exception as exc:
            failed.append(slug)
            print(slug, type(exc).__name__, str(exc)[:400])
            driver.save_screenshot(f"shots/{slug}-error.png")
if failed:
    raise SystemExit(f"Failed: {failed}")
