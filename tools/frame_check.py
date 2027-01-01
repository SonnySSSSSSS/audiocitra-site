"""Verify actual v6 live playback in Safari without changing the site or player."""

import time
import os
from pathlib import Path

from selenium import webdriver
from selenium.common.exceptions import WebDriverException

from selenium.webdriver.support.ui import WebDriverWait
from check_scroll_layout import go, layout_errors, wait_layout_settled


import threading
import json
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Page:
    def __init__(self, driver):
        self.driver = driver

    def evaluate(self, script, arg=None):
        result = self.driver.execute_async_script(
            "const done=arguments[1]; Promise.resolve(("
            + script
            + ")(arguments[0])).then(x=>done(x ?? null),e=>done({error:String(e)}))",
            arg,
        )
        if isinstance(result, dict) and "error" in result:
            raise RuntimeError(result)
        return result


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(driver, slug, variant, order):
    page = Page(driver)
    wait = WebDriverWait(driver, 25, poll_frequency=0.15)
    driver.get(f"http://127.0.0.1:8899/{slug}-{variant}.html")
    wait.until(
        lambda d: d.execute_script("return !!document.querySelector('.scrolly.sc-on')")
    )
    wait_layout_settled(page)
    print(
        "START",
        slug,
        variant,
        page.evaluate("()=>[innerWidth,innerHeight,navigator.userAgent]"),
    )
    page.evaluate("""()=>{
      window.errors=[]; addEventListener('error',e=>errors.push(e.message));
      addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
    }""")
    n, start, keys = (26, 16, [83, 167]) if slug == "tula" else (16, 6, [41, 124, 231])
    go(page, 0, n)
    time.sleep(1.5)
    wait_layout_settled(page)
    for attempt in range(3):
        go(page, start, n)
        time.sleep(1.6)
        if (
            page.evaluate("()=>document.querySelector('.scrolly').scrollyState.stop")
            == start
        ):
            break
    time.sleep(3)
    seq = [17, 16] * 2 if slug == "tula" else [7, 8, 7, 6]
    for i, end in enumerate(seq):
        result = driver.execute_async_script(
            """
          const [target,n,done]=arguments;
          const sec=document.querySelector('.scrolly'),stage=sec.querySelector('.sc-stage');
          const step=(sec.offsetHeight-stage.offsetHeight)/(n-1);
          const y=scrollY+sec.getBoundingClientRect().top-parseFloat(getComputedStyle(stage).top)+step*target;
          const start=performance.now(), s=sec.scrollyState, initial=s.shown, frames=[], times=[], decoded=[];
          let changes=0;
          const observer=new MutationObserver(list=>changes+=list.length);
          observer.observe(sec,{childList:true,subtree:true});
          function sample(){
            const ms=Math.round(performance.now()-start);
            times.push(ms);
            if(s.shown!==target && s.shown!==initial){
              frames.push(s.drawn);decoded.push(s.decoded);
            }
            if(ms>11000 || s.shown===target && s.drawn===s.chapter+':'+s.frame){
              observer.disconnect();
              done({ms,frames:[...new Set(frames)],times,changes,video:s.video,stop:s.stop,drawn:s.drawn,peak:Math.max(0,...decoded),errors});
            }else requestAnimationFrame(sample)
          }
          scrollTo({top:y,behavior:'instant'});requestAnimationFrame(sample);
        """,
            end,
            n,
        )
        print("RESULT", slug, variant, end, json.dumps(result))
        if result["stop"] != end or not result["video"] or result["errors"]:
            failed.append([slug, variant, end])
        time.sleep(0.45)
        if i == 0:
            driver.save_screenshot(f"shots/{slug}-{variant}-{order}.png")
    print("layout", slug, variant, layout_errors(page))


for slug in ["tula", "spanda"]:
    for variant in ["base", "counter", "native"]:
        page = Path("site", slug + ".html").read_text()
        Path("site", f"{slug}-{variant}.html").write_text(
            page.replace("scrolly.js?v=16", variant + ".js")
        )
for variant in ["native", "counter"]:
    shutil.copyfile("tools/" + variant + ".js", "site/" + variant + ".js")
shutil.copyfile("site/scrolly.js", "site/base.js")
server = ThreadingHTTPServer(("127.0.0.1", 8899), partial(Handler, directory="site"))
threading.Thread(target=server.serve_forever, daemon=True).start()
Path("shots").mkdir(exist_ok=True)
failed = []
options = webdriver.SafariOptions()
if os.getenv("SIMULATOR"):
    options.set_capability("platformName", "iOS")
    options.set_capability("safari:useSimulator", True)
    options.set_capability("safari:deviceUDID", os.environ["SIMULATOR"])
for attempt in range(4):
    try:
        safari = webdriver.Safari(options=options)
        break
    except WebDriverException as exc:
        print("Startup",str(exc)[:250])
        if attempt == 3:
            raise
        print("Waiting for Simulator Safari to register")
        time.sleep(20)
with safari as driver:
    print("Safari", driver.capabilities["browserVersion"])
    if not os.getenv("SIMULATOR"):
        driver.set_window_size(1440, 900)
    driver.set_page_load_timeout(130)

    for slug, variants in [
        ("tula", ["base", "native", "counter", "native", "base"]),
        ("spanda", ["native", "base"]),
    ]:
        for i, variant in enumerate(variants):
            try:
                check(driver, slug, variant, i)
            except Exception as e:
                print("ERROR", slug, variant, str(e)[:400])
                failed.append([slug, variant])
if failed:
    raise SystemExit(str(failed))
