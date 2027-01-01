"""Record Safari chapter changes and probe for transparent resize frames."""

import time
import subprocess
import signal
import os
from pathlib import Path

from selenium import webdriver
from urllib3.exceptions import ReadTimeoutError
from selenium.common.exceptions import WebDriverException

from selenium.webdriver.support.ui import WebDriverWait
from check_scroll_layout import go, wait_layout_settled


import threading
import json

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


def capture(driver, slug, kind):
    page = Page(driver)
    driver.get(f"http://127.0.0.1:8899/{slug}-{kind}.html")
    WebDriverWait(driver, 30).until(
        lambda d: d.execute_script("return !!document.querySelector('.scrolly.sc-on')")
    )
    wait_layout_settled(page)
    n = sum(
        len(c["stops"])
        for c in json.loads(
            Path(f"site/3d/scroll/{slug}-story/story.json").read_text()
        )["chapters"]
    )
    go(page, 0, n)
    time.sleep(2)
    wait_layout_settled(page)
    go(page, 0, n)
    time.sleep(2)
    name = f"shots/{slug}-{kind}"
    rec = subprocess.Popen(
        [
            "xcrun",
            "simctl",
            "io",
            os.environ["SIMULATOR"],
            "recordVideo",
            "--codec=h264",
            name + ".mp4",
        ]
    )
    try:
        time.sleep(2)
        page.evaluate("""()=>{
          const sec=document.querySelector('.scrolly'),stage=sec.querySelector('.sc-stage'),c=stage.querySelector('canvas'),s=sec.scrollyState;
          window.trace=[];window.mark='ready';window.failures=[];
          const stamp=(tag)=>trace.push([Math.round(performance.now()),mark,tag,scrollY,innerHeight,visualViewport.height,stage.getBoundingClientRect().top,c.width,c.height,s.stop,s.drawn]);
          const watch=new MutationObserver(records=>stamp('reset:'+records.map(x=>x.attributeName).join(',')));
          watch.observe(c,{attributes:true,attributeFilter:['width','height']});
          new ResizeObserver(()=>stamp('resize')).observe(stage);
          addEventListener('error',e=>failures.push(e.message));
          addEventListener('unhandledrejection',e=>failures.push(String(e.reason)));
          let prev='';
          function sample(){const sig=[mark,s.drawn,innerHeight,visualViewport.height,stage.getBoundingClientRect().top].join('|');if(sig!==prev)stamp('paint');prev=sig;requestAnimationFrame(sample)}sample();
        }""")
        for i in [1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 3, 4, 5]:
            driver.execute_script("window.mark='to'+arguments[0]", i)
            go(page, i, n)
            time.sleep(1.85)
        time.sleep(1)
        print(
            "NATURAL",
            slug,
            kind,
            page.evaluate(
                "()=>[trace.filter(x=>x[2]!=='paint'),failures,trace.length]"
            ),
        )
        # ResizeObserver runs before presentation; inspect the backing store in that same phase.
        result = page.evaluate("""async()=>{
          const s=document.querySelector('.scrolly'),stage=s.querySelector('.sc-stage'),c=s.querySelector('canvas'),el=s.querySelector('.sc-text');
          const probe=document.createElement('canvas');probe.width=32;probe.height=24;
          const ctx=probe.getContext('2d',{willReadFrequently:true});
          function light(){ctx.clearRect(0,0,32,24);ctx.drawImage(c,0,0,32,24);const a=ctx.getImageData(0,0,32,24).data;let sum=0;for(let i=3;i<a.length;i+=4)sum+=a[i];return Math.round(sum/768)}
          let rows=[];const ro=new ResizeObserver(()=>rows.push([mark,c.width,c.height,light()]));
          ro.observe(stage);ro.observe(el);
          const pause=ms=>new Promise(r=>setTimeout(r,ms));
          mark='probe';await pause(500);
          const h=stage.clientHeight, w=el.clientWidth;
          for(let i=0;i<4;i++){
            mark='caption'+i;el.style.width=(w-(i%2?0:2))+'px';await pause(550);
            mark='stage'+i;stage.style.height=(h-(i%2?0:10))+'px';await pause(650);
          }
          ro.disconnect();el.style.width='';stage.style.height='';return rows
        }""")
        print("PROBE", slug, kind, result)
        Path(name + ".json").write_text(json.dumps(page.evaluate("()=>trace")))
        if kind == "new" and (not result or any(not row[-1] for row in result)):
            failed.append([slug, kind, "blank"])
    finally:
        if rec.poll() is None:
            rec.send_signal(signal.SIGINT)
            rec.wait(timeout=45)
        print("VIDEO", name, rec.returncode)


products = os.environ["PRODUCTS"].split("-")
Path("site/candidate.js").write_bytes(Path("tools/candidate.js").read_bytes())
for slug in products:
    page = Path("site", slug + ".html").read_text()
    assert "scrolly.js?v=" in page
    for kind in ["base", "new"]:
        Path("site", slug + "-" + kind + ".html").write_text(
            page.replace("scrolly.js?v=", "candidate.js?v=") if kind == "new" else page
        )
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
    except (WebDriverException, ReadTimeoutError) as exc:
        print("Startup", str(exc)[:250])
        if attempt == 3:
            raise
        print("Waiting for Simulator Safari to register")
        time.sleep(20)
with safari as driver:
    print("Safari", driver.capabilities["browserVersion"])
    if not os.getenv("SIMULATOR"):
        driver.set_window_size(1440, 900)
    driver.set_page_load_timeout(130)

    assert driver.capabilities["browserVersion"].startswith("26.5")

    driver.set_script_timeout(70)
    for slug in products:
        for kind in ["base", "new"]:
            capture(driver, slug, kind)
if failed:
    raise SystemExit(str(failed))
