"""跑四部的实际音频加载，验证各角色选曲、章节箭头的起音和离场。"""
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, QuietHandler, open_game


def verify(browser, url, part):
    game = ROOT / part / '游戏' if part else ROOT
    keys = sorted(p.stem for p in (game / 'data/themes').glob('*.js'))
    assert 'continued' in keys, '缺少章末曲'
    page,errors=open_game(browser,url,part)
    assert sorted(page.evaluate('Object.keys(G.battleScore.themes)')) == ['theme_'+k for k in keys]
    page.on("response",lambda r:errors.append(str(r.status)+" "+r.url) if r.status>=400 else None)
    page.keyboard.press('ArrowDown')
    page.evaluate("""async ()=>{
      const orig=Audio.prototype.play;
      window.played=[];
      Audio.prototype.play=function(){played.push(this);return orig.call(this)};
      await G.audio.unlock();
      window.actualSources=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if (this.buffer?.duration>10 && this.buffer?.duration<12)
          actualSources.push({seconds:this.buffer.duration,loop:this.loop});
        return start.apply(this,args);
      };
    }""")
    roster=page.evaluate("Object.keys(G.battleScore.themes).filter(k=>k!=='theme_continued')")
    for name in roster:
        page.evaluate("""async key=>{
          const self={cid:key.slice(6),team:'player',hp:80};
          if(G.battleScore.select(self,[self])!==key)throw Error('选曲 '+key);
          const n=played.length;
          await G.audio.music(key,{fade:.02});
          if(n===played.length)throw Error('未播放 '+key);
        }""",name)
        page.wait_for_function("played.at(-1).currentTime>.06 && !played.at(-1).paused",timeout=12000)
    main={"":"jotaro","第四部":"josuke","第五部":"giorno","第六部":"jolyne"}[part]
    page.evaluate("""key=>{
      const hero={cid:key,hp:40,team:'ally'}, other={cid:'jotaro',hp:30,team:'ally'};
      const p={cid:Object.keys(G.battleScore.themes).find(k=>!['theme_jotaro','theme_joseph','theme_'+key].includes(k)).slice(6),hp:30};
      const select=()=>G.battleScore.select(p,[p,other,hero]);
      if(select()!=='theme_'+key)throw Error('主角优先级');
      hero.visible=false;other.team='npc';
      if(select()!=='theme_'+p.cid)throw Error('隐藏角色抢曲');
      other.team='enemy';
      if(select()!=='theme_jotaro')throw Error('对手主角漏播');
      void G.uifx.tbc();
    }""",main)
    page.wait_for_function("G.audio.info('theme_continued')?.duration>10",timeout=10000)
    state=page.evaluate("""async ()=>{
      const m=G.uifx.misc.find(m=>m.kind==='tbc');
      G.uifx.updateMisc(m,m.hit-.01);
      const early=G.audio.name;
      G.uifx.updateMisc(m,.02);G.uifx.updateMisc(m,.5);
      await new Promise(resolve=>setTimeout(resolve,60));
      const live=G.audio.name;
      G.uifx.clear();
      return [early,live,G.audio.name,actualSources];
    }""")
    assert state[:3]==[None,'theme_continued',None] and len(state[3])==1 and not state[3][0]['loop'],state
    assert not errors,errors
    print(part or '第三部',len(roster),state,flush=True)
    page.close()


def main():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            for part in ('','第四部','第五部','第六部'):
                verify(browser,"http://127.0.0.1:%d/"%server.server_port,part)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    main()
