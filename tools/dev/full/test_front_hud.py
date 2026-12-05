"""在实际页面逐一绘制玩家和敌人血条，导出可人工检查的正面头像总览。"""
import argparse
import base64
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT/'tools'))
import playtest

DRAW = '''() => {
  const entries=Object.entries(G.D.hudFaces), approved=entries.filter(([,r])=>r.front);
  const cols=3, cw=420, ch=140, canvas=G.mkCanvas(cols*cw,48+Math.ceil(approved.length/cols)*ch),g=canvas.g;
  g.fillStyle='#e8e4ee';g.fillRect(0,0,canvas.width,canvas.height);
  g.font='20px Microsoft YaHei';g.fillStyle='#211827';g.fillText('玩家与敌人正面头像 / 实际血条组件',16,30);
  const results=[];
  approved.forEach(([cid,r],i)=>{
    const x=i%cols*cw,y=48+Math.floor(i/cols)*ch,im=G.hud.portrait(cid), seen=[];
    if(!G.ready(im))throw Error('正面头像未预载：'+cid);
    g.imageSmoothingEnabled=false;g.drawImage(im,0,0,32,32,x+8,y+24,96,96);
    g.fillStyle='#211827';g.font='15px Microsoft YaHei';g.fillText(cid+' '+(G.D.chars[cid]?.name||''),x+8,y+16);
    const draw=g.drawImage;
    g.drawImage=function(image,...args){if(image===im)seen.push(args);return draw.call(this,image,...args);};
    const actor={cid,hp:100,maxHp:100,energy:0,energyMax:100};
    g.save();g.translate(x+110,y+23);G.hud.drawLeader(g,actor,0);G.hud.drawEnemy(g,actor,68);g.restore();
    g.drawImage=draw;
    results.push({cid,source:r.source,front:r.front,player:seen.some(a=>a[6]===32&&a[7]===32),enemy:seen.some(a=>a[6]===21&&a[7]===21)});
  });
  // 缺图时仍应有框和血条，且不能从旧接口回退到侧脸。
  const missing=entries.filter(([,r])=>!r.front).map(([cid,r])=>({cid,name:G.D.chars[cid]?.name||cid,reason:r.reason,blank:G.hud.portrait(cid)===null}));
  const overlay=document.createElement('canvas');overlay.width=canvas.width;overlay.height=canvas.height;
  overlay.getContext('2d').drawImage(canvas,0,0);overlay.style.cssText='position:absolute;top:0;left:0;z-index:99999;background:#e8e4ee';
  document.body.appendChild(overlay);
  return {results,missing,width:canvas.width,height:canvas.height};
}'''


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,default=ROOT/'tools/_playtest/fix35/hud')
    args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    report={}
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for part,entry in [(3,'index.html'),(5,'第五部/游戏/index.html')]:
            errors=[]
            page=browser.new_page(viewport={'width':1260,'height':1800},device_scale_factor=1)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            page.goto(playtest.serve_pkg(str(ROOT))+entry+'?autotest=1&touch=0')
            page.wait_for_function('() => G.booted&&G.ui.menu?.t>.3')
            data=page.evaluate(DRAW)
            page.set_viewport_size({'width':data['width'],'height':data['height']})
            page.screenshot(path=str(args.out/f'p{part}-玩家敌人正面头像总览.png'))
            data['errors']=errors
            data['ok']=not errors and all(r['player'] and r['enemy'] for r in data['results']) and all(r['blank'] for r in data['missing'])
            report[f'p{part}']=data
            print(f'第{part}部：正面{len(data["results"])}，缺口{len(data["missing"])}，错误{len(errors)}，通过{data["ok"]}',flush=True)
            page.close()
        browser.close()
    (args.out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8')
    return int(not all(r['ok'] for r in report.values()))


if __name__=='__main__':
    raise SystemExit(main())
