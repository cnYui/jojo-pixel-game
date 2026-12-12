"""用四部实际入口检查图层、边界像素和相机折返。"""
import json
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path

from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, QuietHandler, open_game


PROBE = """async part=>{
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=180;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  const st={state:{}};
  function require(ok,scope){if(!ok)throw new Error(scope)}
  function draw(bg,x,depth){
    g.clearRect(0,0,320,180);
    if(depth){
      bg.draw(g,x,0,st);
      bg.drawFg(g,x,0,st);
    }else{
      for(const layer of [...bg.layers,...bg.fg])bg.layer(g,layer,x,0,st);
    }
    require(g.globalAlpha===1 && g.globalCompositeOperation==='source-over','画布状态泄漏');
    return g.getImageData(0,0,320,180).data;
  }
  const plots=[],skip=[],frames=new Set();
  for(const [k,spec] of Object.entries(G.D.bg)){
    if(part===6 && !k.startsWith('p6_bg_'))continue;
    const bg=new G.Background(spec),p=bg.depth;
    if(!p){skip.push(k);continue;}
    if(G.res.loadBg)await G.res.loadBg(k);
    else if(part!==6)await G.res.loadPack('bg_'+spec.pack);
    for(const [id] of [...p.mid,...p.near]){
      const src=G.depthFrames[id];
      require(src && G.ready(G.image('depth/'+src[0])),k+' 缺图 '+id);
      frames.add(id);
    }
    if(p.windows?.length)require(G.ready(G.image('depth/'+p.vista)),k+' 缺窗景');
    const offset=x=>G.stageDepth.offsets(p,x,st),a=offset(0),b=offset(p.end);
    const dx=Object.fromEntries(Object.keys(a).map(key=>[key,b[key]-a[key]]));
    if(p.end>0)require(dx.near>dx.floor && dx.floor===p.end && dx.floor>dx.mid && dx.mid>dx.far,k+' 视差速度');
    let start;
    for(const x of new Set([0,Math.round(p.end/2),p.end])){
      const nativePixels=draw(bg,x,false);
      const pixels=draw(bg,x,true);
      if(!x)start=pixels;
      for(let i=3;i<pixels.length;i+=4){
        if(nativePixels[i]===255 && pixels[i]===0)throw new Error(k+' 画面出现空洞 '+x+' '+((i-3)/4));
      }
    }
    // 有自带动画的旧场景仍按固定时间绘制，镜头返回时应精确复位。
    const again=draw(bg,0,true);
    require(start.every((v,i)=>v===again[i]),k+' 折返后像素漂移');
    plots.push({k,dx});
  }
  require(plots.length>0 && (part!==6||plots.length===16),'缺少分层场景');
  return {part,count:plots.length,skip,plots,frames:[...frames]};
}"""


def main():
    parser=ArgumentParser()
    parser.add_argument('--out',type=Path,default=ROOT/'tools/_playtest/depth-verify')
    out=parser.parse_args().out
    out.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    reports=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            for n,part in enumerate(('', '第四部','第五部','第六部'),3):
                page,errors=open_game(browser,'http://127.0.0.1:%d/'%server.server_port,part)
                report=page.evaluate(PROBE,n)
                print(n,report['count'],report['skip'],flush=True)
                reports.append(report)
                assert not errors,errors
                page.close()
            browser.close()
        (out/'stages.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2),encoding='utf8')
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    main()
