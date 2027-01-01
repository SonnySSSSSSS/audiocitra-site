"""Verify actual v6 live playback in Safari without changing the site or player."""

import base64
import time
from io import BytesIO
from PIL import Image
import os
from pathlib import Path

from selenium import webdriver
from selenium.common.exceptions import SessionNotCreatedException, TimeoutException

from selenium.webdriver.support.ui import WebDriverWait
from check_scroll_layout import go, layout_errors, wait_layout_settled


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


def check(driver, slug):
    page = Page(driver)
    wait = WebDriverWait(driver, 25, poll_frequency=0.15)
    try:
        driver.get(f"https://audiocitra.com/{slug}.html")
    except TimeoutException:
        if not driver.execute_script(
            "return !!document.querySelector('.scrolly.sc-on')"
        ):
            raise
    print(
        "startup",
        driver.execute_script("""
        const probe=(options)=>{try{const c=document.createElement("canvas").getContext("2d",options);c.fillRect(0,0,1,1);return c.getImageData(0,0,1,1).data[3]}catch(e){return e.name}};
        return [location.href,document.documentElement.className,document.querySelector(".scrolly")?.className,
        matchMedia("(prefers-reduced-motion: reduce)").matches,probe({}),probe({willReadFrequently:true}),
        performance.getEntriesByType("resource").filter(e=>e.name.includes("story.json")||e.name.includes("scrolly.js")).map(e=>[e.name,e.responseStatus])];
    """),
    )
    wait.until(
        lambda d: d.execute_script("return !!document.querySelector('.scrolly.sc-on')")
    )
    wait_layout_settled(page)
    print(
        slug,
        driver.execute_script("""
        window.problems=[];
        addEventListener('error',e=>problems.push(e.message));
        addEventListener('unhandledrejection',e=>problems.push(String(e.reason)));
        return [innerWidth, innerHeight,typeof VideoDecoder,navigator.userAgent]
    """),
    )
    n, chapter, keys = (
        (26, "more", {16: 83, 17: 167})
        if slug == "tula"
        else (16, "talk", {6: 41, 7: 124, 8: 231})
    )
    issues = []

    def settle(i):
        wait.until(
            lambda d: d.execute_script(
                """
            const s=document.querySelector('.scrolly').scrollyState;
            return s.shown===arguments[0] && s.drawn===arguments[1]
        """,
                i,
                f"{chapter}:{keys[i]}",
            ),
            f"stop {i}",
        )
        time.sleep(0.45)
        issues.extend(layout_errors(page))
        print("settled", slug, i)

    start = min(keys)
    # Let the mobile toolbar finish resizing before positioning within a chapter.
    go(page, 0, n)
    time.sleep(2)
    wait_layout_settled(page)
    for attempt in range(3):
        go(page, start, n)
        time.sleep(1.8)
        state = driver.execute_script(
            "return document.querySelector('.scrolly').scrollyState"
        )
        print("position", state)
        if state["stop"] == start:
            break
        wait_layout_settled(page)
    settle(start)
    time.sleep(5)
    sequence = [*list(keys)[1:], *list(keys)[-2::-1]]
    for end in sequence * (2 if os.getenv("PASSIVE") else 1):
        move = min(start, end)
        targets = {16: [136, 151], 6: [62], 7: [148, 211]}[move]
        if os.getenv("PASSIVE"):
            targets = []
        driver.execute_script(
            """
            const [ch,lo,hi,marks]=arguments;
            const sec=document.querySelector('.scrolly'),canvas=sec.querySelector('canvas');
            window.trace={frames:[],pics:[],done:false,times:[]};
            const run=trace;
            function sample(){
                if(run.done)return;
                const s=sec.scrollyState,[id,f]=s.drawn.split(':'),k=Number(f);
                run.times.push(performance.now());if(marks.length && s.drawn==='dissolve' && !run.fallback){
                    run.fallback=true;
                    const c=document.createElement('canvas');
                    c.width=canvas.width;c.height=canvas.height;
                    c.getContext('2d',{willReadFrequently:true}).drawImage(canvas,0,0);
                    run.still=c;
                }
                if(id===ch && k>lo && k<hi && s.video){
                    run.frames.push(k);
                    marks.forEach((mark,j)=>{
                        if(Math.abs(k-mark)>8)return;
                        if(run.pics[j] && Math.abs(run.pics[j].k-mark)<=Math.abs(k-mark))return;
                        const c=run.pics[j]?.c || document.createElement('canvas');
                        c.width=Math.min(560,canvas.width);c.height=Math.round(canvas.height*c.width/canvas.width);
                        c.getContext('2d',{willReadFrequently:true}).drawImage(canvas,0,0,c.width,c.height);
                        run.pics[j]={k,c};
                    });
                }
                requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
        """,
            chapter,
            keys[move],
            keys[move + 1],
            targets,
        )
        go(page, end, n)
        settle(end)
        result = driver.execute_script(
            """
            trace.done=true;
            return {samples:trace.times.length, worstGapMs:Math.round(Math.max(...trace.times.slice(1).map((v,i)=>v-trace.times[i]))),frames:[...new Set(trace.frames)],pics:trace.pics.map(p=>p?.k),
                    video:document.querySelector('.scrolly').scrollyState.video,
                    media:performance.getEntriesByType('resource').filter(e=>e.name.includes('m'+String(arguments[0]).padStart(2,'0')+'.bin?v=6')).map(e=>e.name)}
        """,
            move,
        )
        print(slug, start, end, result)
        if not result["video"] and driver.execute_script("return !!trace.fallback"):
            data = driver.execute_script("return trace.still.toDataURL().split(',')[1]")
            Path(f"shots/{slug}-{start}-{end}-fallback.png").write_bytes(
                base64.b64decode(data)
            )
            print("Only software dissolve available")

        if len(result["frames"]) < 4 or not result["video"]:
            issues.append(f"no motion {start}->{end}")
        for j, target in enumerate(targets):
            if j >= len(result["pics"]) or not result["pics"][j]:
                issues.append(f"no capture near {target}")
                continue
            raw = base64.b64decode(
                driver.execute_script(
                    "return trace.pics[arguments[0]].c.toDataURL('image/jpeg',0.9).split(',')[1]",
                    j,
                )
            )
            Path(f"shots/{slug}-{start}-{end}-{target}.jpg").write_bytes(raw)
            if Image.open(BytesIO(raw)).convert("L").getextrema()[1] < 80:
                issues.append("dark canvas")
        start = end
    issues.extend(driver.execute_script("return problems"))
    print(slug, "issues", issues)
    return issues


Path("shots").mkdir(exist_ok=True)
failed = []
options = webdriver.SafariOptions()
if os.getenv("SIMULATOR"):
    options.set_capability("platformName", "iOS")
    options.set_capability("safari:useSimulator", True)
    options.set_capability("safari:deviceUDID", os.environ["SIMULATOR"])
for attempt in range(3):
    try:
        safari = webdriver.Safari(options=options)
        break
    except SessionNotCreatedException:
        if attempt == 2:
            raise
        print("Waiting for Simulator Safari to register")
        time.sleep(12)
with safari as driver:
    print("Safari", driver.capabilities["browserVersion"])
    if not os.getenv("SIMULATOR"):
        driver.set_window_size(1440, 900)
    driver.set_page_load_timeout(130)
    for slug in ("tula", "spanda"):
        print("Opening", slug)
        try:
            if check(driver, slug):
                failed.append(slug)
        except Exception as exc:
            failed.append(slug)
            print(slug, type(exc).__name__, str(exc)[:400])
            driver.save_screenshot(f"shots/{slug}-error.png")
            print(
                driver.execute_script(
                    "return [document.querySelector('.scrolly')?.className,document.querySelector('.scrolly')?.scrollyState,scrollY]"
                )
            )

if failed:
    raise SystemExit(f"Failed: {failed}")
