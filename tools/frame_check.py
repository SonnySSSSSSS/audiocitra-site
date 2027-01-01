"""Compare baseline and candidate playback on identical production assets in iPhone Safari."""

import time
import os
from pathlib import Path

from selenium import webdriver
from urllib3.exceptions import ReadTimeoutError
from selenium.common.exceptions import WebDriverException

from selenium.webdriver.support.ui import WebDriverWait
from check_scroll_layout import go, layout_errors, wait_layout_settled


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
      window.directCount=0;
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(...args){
          if(args[0] instanceof VideoFrame)directCount++;
          return draw.apply(this,args);
      };
      const flush=VideoDecoder.prototype.flush;
      VideoDecoder.prototype.flush=function(){groups++;return flush.call(this)};
      const bitmap=window.createImageBitmap;
      window.createImageBitmap=function(...args){stills++;return bitmap.apply(this,args)};
      window.groups=0;window.stills=0;
      window.errors=[]; addEventListener('error',e=>errors.push(e.message));
      addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
    }""")
    n, start = len(keys[slug]), 0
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
    seq = list(range(1, n)) + list(range(n - 2, -1, -1))
    for m in sorted(hot[slug], reverse=True):
        seq[m + 1 : m + 1] = [m, m + 1]

    prev = start
    total = 0
    for i, end in enumerate(seq):
        result = driver.execute_async_script(
            """
          const [target,n,done]=arguments;
          const sec=document.querySelector('.scrolly'),stage=sec.querySelector('.sc-stage');
          const step=(sec.offsetHeight-stage.offsetHeight)/(n-1);
          const y=scrollY+sec.getBoundingClientRect().top-parseFloat(getComputedStyle(stage).top)+step*target;
          window.directCount=0;window.groups=0;window.stills=0;const start=performance.now(), s=sec.scrollyState, initial=s.shown, frames=[], times=[], decoded=[];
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
              done({ms,groups,stills,dissolves:frames.filter(f=>f==="dissolve").length,directCount,frames:[...new Set(frames)],times,changes,video:s.video,stop:s.stop,drawn:s.drawn,peak:Math.max(0,...decoded),errors});
            }else requestAnimationFrame(sample)
          }
          scrollTo({top:y,behavior:'instant'});requestAnimationFrame(sample);
        """,
            end,
            n,
        )
        total += result["directCount"]
        result["from"] = prev
        result["interior"] = len(
            set(result["frames"]) - {"", "dissolve", keys[slug][prev], keys[slug][end]}
        )
        result["gap"] = max(
            (b - a for a, b in zip([0] + result["times"], result["times"])), default=0
        )
        print("RESULT", slug, variant, end, json.dumps(result))
        if (
            result["stop"] != end
            or result["drawn"] != keys[slug][end]
            or not result["video"]
            or result["errors"]
        ):
            failed.append([slug, variant, prev, end, result["drawn"]])
        prev = end
        time.sleep(0.45)
        Path(f"shots/{slug}-{variant}-{order}-{i}.json").write_text(json.dumps(result))
    if not total:
        failed.append([slug, "no direct frames"])
    errors = layout_errors(page)
    print("layout", slug, variant, errors)
    if errors:
        failed.append([slug, variant, errors])


products = os.environ["PRODUCTS"].split("-")
hot = {"agni": [2, 7, 13], "galana": [11, 12, 13], "akasa": [4, 5]}
keys = {}
Path("site/candidate.js").write_bytes(Path("tools/candidate.js").read_bytes())
comparisons = []
for slug in products:
    folder = Path("site", "3d", "scroll", slug + "-story")
    keys[slug] = [
        c["id"] + ":" + str(f)
        for c in json.loads((folder / "story.json").read_text())["chapters"]
        for _, f in c["stops"]
    ]
    moves = json.loads((folder / "d/index.json").read_text())["moves"]
    for m in hot[slug]:
        n = len(moves[m])
        comparisons.append((slug, m, [n // 3, 2 * n // 3]))
    for variant in ["base", "candidate", "layer", "both"]:
        page = Path("site", slug + ".html").read_text()
        assert page.count("data-direct-frames") == 1 and "scrolly.js?v=17" in page
        if variant in ["candidate", "both"]:
            page = page.replace("scrolly.js?v=17", "candidate.js")
        if variant in ["layer", "both"]:
            page = page.replace(
                "</head>",
                "<style>.sc-on.sc-stack canvas{transform:translateZ(0)}</style></head>",
            )
        Path("site", f"{slug}-{variant}.html").write_text(page)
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
    for index, slug in enumerate(products):
        variants = {
            "agni": ["base", "candidate", "layer", "both", "base"],
            "galana": ["base", "layer", "both", "candidate", "base"],
            "akasa": ["base", "both", "candidate", "layer", "base"],
        }[slug]
        for i, variant in enumerate(variants):
            try:
                check(driver, slug, variant, i)
            except Exception as e:
                print("ERROR", slug, variant, str(e)[:400])
                failed.append([slug, variant])
    driver.set_script_timeout(90)
    for slug, move, targets in comparisons:
        for track in ["d", "m"]:
            result = driver.execute_async_script(
                """
              const [slug,move,track,targets,done]=arguments;
              (async()=>{
                const base='/3d/scroll/'+slug+'-story/'+track+'/';
                const j=await (await fetch(base+'index.json')).json();
                const raw=await (await fetch(base+'m'+String(move).padStart(2,'0')+'.bin')).arrayBuffer();
                const copies=[], stats=[];
                async function save(f){
                  try{
                    if(!targets.includes(f.timestamp))return;
                    const c=document.createElement('canvas');
                    c.width=j.w;c.height=j.h;
                    const ctx=c.getContext('2d',{willReadFrequently:true});
                    ctx.drawImage(f,0,0);
                    const a=ctx.getImageData(0,0,c.width,c.height).data;
                    const bm=await createImageBitmap(f);
                    ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(bm,0,0);bm.close();
                    const b=ctx.getImageData(0,0,c.width,c.height).data;
                    let max=0,total=0,peak=0;
                    for(let i=0;i<a.length;i++){if(i%4===3)continue;peak=Math.max(peak,a[i]);const d=Math.abs(a[i]-b[i]);max=Math.max(max,d);total+=d}
                    stats.push([f.timestamp,peak,max,total/(c.width*c.height*3)]);
                  }finally{f.close()}
                }
                const decoder=new VideoDecoder({output:f=>copies.push(save(f)),error:e=>done(String(e))});
                decoder.configure({codec:j.codec,codedWidth:j.w,codedHeight:j.h,description:Uint8Array.from(atob(j.desc),c=>c.charCodeAt(0))});
                let pos=0;
                for(const [size,k,key] of j.moves[move]){
                  decoder.decode(new EncodedVideoChunk({type:key?'key':'delta',timestamp:k+1,data:new Uint8Array(raw,pos,size)}));pos+=size;
                }
                await decoder.flush();await Promise.all(copies);decoder.close();return stats
              })().then(done,e=>done(String(e)))
            """,
                slug,
                move,
                track,
                targets,
            )
            print("PIXELS", slug, move, track, result)
            if (
                not isinstance(result, list)
                or len(result) != len(targets)
                or any(r[1] < 1 or r[2] != 0 for r in result)
            ):
                failed.append([slug, track, "pixel comparison"])
if failed:
    raise SystemExit(str(failed))
