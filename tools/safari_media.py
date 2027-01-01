"""Safari media check independent of the hosted Mac's accelerated canvas."""

import base64
from pathlib import Path
from selenium import webdriver
from PIL import Image

Path("shots").mkdir(exist_ok=True)
with webdriver.Safari() as driver:
    print("Safari", driver.capabilities["browserVersion"])
    driver.set_script_timeout(80)
    driver.get("https://audiocitra.com/tula.html")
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
                const j=await (await fetch(base+'index.json?v=6')).json();
                const raw=await (await fetch(base+'m'+String(move).padStart(2,'0')+'.bin?v=6')).arrayBuffer();
                const errors=[], pictures={},copies=[],frames=[];
                async function save(f){
                  try{
                    frames.push(f.timestamp);
                    if(!targets.includes(f.timestamp))return;
                    const c=document.createElement('canvas');
                    c.width=j.w;c.height=j.h;
                    const ctx=c.getContext('2d',{willReadFrequently:true});
                    ctx.drawImage(f,0,0);
                    pictures[f.timestamp]=c.toDataURL('image/jpeg',0.94).split(',')[1];
                  }finally{f.close()}
                }
                const decoder=new VideoDecoder({output:f=>copies.push(save(f)),error:e=>errors.push(String(e))});
                decoder.configure({codec:j.codec,codedWidth:j.w,codedHeight:j.h,description:Uint8Array.from(atob(j.desc),c=>c.charCodeAt(0))});
                let pos=0;
                for(const [size,k,key] of j.moves[move]){
                  decoder.decode(new EncodedVideoChunk({type:key?'key':'delta',timestamp:k+1,data:new Uint8Array(raw,pos,size)}));pos+=size;
                }
                await decoder.flush();await Promise.all(copies);decoder.close();
                return {frames,pictures,errors,count:j.moves[move].length};
              })().then(done,e=>done({error:String(e)}))
            """,
                slug,
                move,
                track,
                targets,
            )
            pictures = result.pop("pictures", {})
            print(slug, move, track, result)
            assert not result.get("error") and not result["errors"]
            assert sorted(result["frames"]) == list(range(1, result["count"] + 1))
            for target in targets:
                path = Path(f"shots/{slug}-{track}-{move}-{target}.jpg")
                path.write_bytes(base64.b64decode(pictures[str(target)]))
                assert Image.open(path).convert("L").getextrema()[1] > 90
