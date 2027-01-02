"""Record Safari chapter changes and probe for transparent resize frames."""

import time
import subprocess
import signal
import av
from PIL import ImageStat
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
    log = open(name + ".log", "w")
    rec = subprocess.Popen(
        [
            "xcrun",
            "simctl",
            "io",
            os.environ["SIMULATOR"],
            "recordVideo",
            "--codec=h264",
            name + ".mp4",
        ],
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    try:
        for _ in range(190):
            if "Recording started" in Path(name + ".log").read_text():
                break
            if rec.poll() is not None:
                raise RuntimeError(Path(name + ".log").read_text())
            time.sleep(0.5)
        print("START", kind, Path(name + ".log").read_text()[-120:])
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
        expected = 0
        for i, d in enumerate([1] * (n - 1) + [-1] * (n - 1)):
            expected += d
            driver.execute_script(
                "window.mark='swipe'+arguments[0];scrollBy(0,arguments[1])", i, d * 140
            )
            time.sleep(1.5)
            deadline = time.monotonic() + 7
            while True:
                state = page.evaluate(
                    "()=>{const s=document.querySelector('.scrolly').scrollyState;return [s.stop,s.shown,s.u,s.drawn,s.chapter+':'+s.frame]}"
                )
                if (
                    state[0] == state[1] == expected
                    and abs(state[2] - expected) < 0.01
                    and state[3] == state[4]
                ):
                    break
                if time.monotonic() > deadline:
                    failed.append([slug, i, state])
                    go(page, expected, n)
                    time.sleep(1.2)
                    break
                time.sleep(0.2)
            print("STOP", slug, i, state)
            time.sleep(0.35)
        time.sleep(1)
        print(
            "NATURAL",
            slug,
            kind,
            page.evaluate(
                "()=>[trace.filter(x=>x[2]!=='paint'),failures,trace.length]"
            ),
        )
        print(
            "TRACE",
            slug,
            kind,
            page.evaluate(
                "()=>trace.filter((x,i,a)=>!i||x[3]!==a[i-1][3]).map(x=>[x[1],x[3],x[9]])"
            ),
        )
        Path(name + ".json").write_text(json.dumps(page.evaluate("()=>trace")))
    finally:
        if rec.poll() is None:
            rec.send_signal(signal.SIGINT)
            rec.wait(timeout=45)
        print("VIDEO", name, rec.returncode)

    print(
        "PIN",
        slug,
        page.evaluate(
            """()=>[getComputedStyle(document.querySelector('.sc-stage')).position,getComputedStyle(document.querySelector('body>nav')).position,failures]"""
        ),
    )
    driver.execute_script("document.querySelector('.sc-skip').click()")
    time.sleep(1)
    assert page.evaluate(
        """()=>!document.body.classList.contains('sc-header-fixed') && document.activeElement.matches('.sc-end')"""
    )
    groups = []
    stats = []
    blank = []
    j = -1
    with av.open(name + ".mp4") as video:
        for j, frame in enumerate(video.decode(video=0)):
            im = frame.reformat(width=150, height=325, format="rgb24").to_image()
            art = ImageStat.Stat(im.crop((8, 60, 142, 154))).mean
            header = im.crop((4, 24, 146, 39)).convert("L")
            hdr = ImageStat.Stat(header)
            gray = ImageStat.Stat(im.crop((8, 60, 142, 154)).convert("L"))
            stats.append(
                [
                    j,
                    round(frame.time, 3),
                    round(sum(art) / 3, 2),
                    round(gray.stddev[0], 2),
                    round(hdr.mean[0], 2),
                    round(hdr.stddev[0], 2),
                    header.getextrema()[1],
                ]
            )
            if j == 10 or j % 300 == 0:
                im.save(name + f"-check{j}.png")
            if sum(art) / 3 < 18:
                if not groups or groups[-1][-1] != j - 1:
                    groups.append([])
                    if len(groups) <= 8:
                        im.save(name + f"-dark{j}.png")
                groups[-1].append(j)
            if hdr.stddev[0] < 5 or gray.stddev[0] < 4:
                if not blank or blank[-1][-1] != j - 1:
                    blank.append([])
                    if len(blank) <= 16:
                        im.save(name + f"-suspect{j}.png")
                blank[-1].append(j)
    Path(name + "-stats.json").write_text(json.dumps(stats))
    print(
        "SUSPECT",
        slug,
        len(blank),
        [(x[0], len(x)) for x in blank[:15]],
        "duration",
        stats[-1][1],
    )
    if blank or j < 100 or rec.returncode or page.evaluate("()=>failures.length"):
        failed.append([slug, len(blank), j])
    print(
        "SCREEN",
        slug,
        kind,
        j + 1,
        len(groups),
        sum(map(len, groups)),
        [(g[0], len(g)) for g in groups][:20],
    )


products = os.environ["PRODUCTS"].split("-")
for slug in products:
    page = Path("site", slug + ".html").read_text()
    assert "scrolly.js?v=18" in page
    for kind in ["release"]:
        Path("site", slug + "-" + kind + ".html").write_text(page)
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
        for kind in ["release"]:
            try:
                capture(driver, slug, kind)
            except Exception as exc:
                print("ERROR", kind, repr(exc)[:300])
                failed.append(kind)
if failed:
    raise SystemExit(str(failed))
