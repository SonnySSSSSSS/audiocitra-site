"""Compare baseline and candidate playback on identical v6 assets in iPhone Safari."""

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
      window.directCount=0;
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(...args){
          if(args[0] instanceof VideoFrame)directCount++;
          return draw.apply(this,args);
      };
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
          window.directCount=0;const start=performance.now(), s=sec.scrollyState, initial=s.shown, frames=[], times=[], decoded=[];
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
              done({ms,directCount,frames:[...new Set(frames)],times,changes,video:s.video,stop:s.stop,drawn:s.drawn,peak:Math.max(0,...decoded),errors});
            }else requestAnimationFrame(sample)
          }
          scrollTo({top:y,behavior:'instant'});requestAnimationFrame(sample);
        """,
            end,
            n,
        )
        print("RESULT", slug, variant, end, json.dumps(result))
        if variant == "candidate" and (
            not result["directCount"] or result["drawn"].startswith("dissolve")
        ):
            failed.append([slug, variant, end, "no direct frames"])
        if result["stop"] != end or not result["video"] or result["errors"]:
            failed.append([slug, variant, end])
        time.sleep(0.45)
        if i == 0:
            driver.save_screenshot(f"shots/{slug}-{variant}-{order}.png")
    print("layout", slug, variant, layout_errors(page))


for slug in ["tula", "spanda"]:
    for variant in ["base", "candidate"]:
        page = Path("site", slug + ".html").read_text()
        if variant == "candidate":
            page = page.replace('data-scrolly="', 'data-direct-frames data-scrolly="')
        Path("site", f"{slug}-{variant}.html").write_text(
            page.replace("scrolly.js?v=16", variant + ".js")
        )
for variant in ["candidate"]:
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

    for slug, variants in [
        ("tula", ["base", "candidate", "candidate", "base"]),
        ("spanda", ["base", "candidate"]),
    ]:
        for i, variant in enumerate(variants):
            try:
                check(driver, slug, variant, i)
            except Exception as e:
                print("ERROR", slug, variant, str(e)[:400])
                failed.append([slug, variant])
    driver.set_script_timeout(90)
    for slug, move, targets in [
        ("tula", 16, [53, 68]),
        ("spanda", 6, [21]),
        ("spanda", 7, [24, 87]),
    ]:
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
                or any(r[1] < 100 or r[3] > 1 for r in result)
            ):
                failed.append([slug, track, "pixel comparison"])
if failed:
    raise SystemExit(str(failed))
