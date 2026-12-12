// 赛程使用同一套 640×360 坐标和横屏容器。覆盖层独占输入，避免买补给时误触战斗键。
'use strict';
(() => {
  const T=window.SBRTour,G=window.G, key='tour-v1';
  const read=()=>{const s=G.store.get(key,null);return T.valid(s)?s:T.create();};
  const save=s=>G.store.set(key,s);
  const gold='#ffcf65',cream='#fff1c9',sky='#7ce9ff',dim='#c3bcd2',ink='#140f25',muted='#332841';
  const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const scenery=['trial/scene','trial/dune','trial/bay'];
  const round=Math.round;
  function screen(s,view) {
    return new Promise(resolve=>{
      const canvas=document.createElement('canvas'),g=canvas.getContext('2d'),run=G.runId;
      canvas.width=640;canvas.height=360;canvas.id='sbr-tour';
      canvas.style.cssText='position:absolute;z-index:50;left:50%;top:50%;transform:translate(-50%,-50%);touch-action:none;image-rendering:pixelated;cursor:pointer';
      const resize=()=>{canvas.style.width=G.screen.offsetWidth+'px';canvas.style.height=G.screen.offsetHeight+'px';};
      const root=document.getElementById('rot');
      root.classList.add('sbr-active');root.append(canvas);resize();
      const observer=new ResizeObserver(resize);observer.observe(G.screen);
      const rivals=T.splits(s);
      let focus=0,route=0,notice='',until=0,buttons=[],raf,closed=false;
      const stage=T.stages[Math.min(s.stage,2)],pending=s.pending;
      let elapsed=0,last=performance.now(),beat=-1,perfect=0,raceDone=false;
      const accepted=Array(5).fill(null), period=1450;
      const centres=[.57,.67,.49,.62,.54];
      const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));};
      const text=(str,x,y,size=14,c=cream,align='left',max=620)=>{
        g.textBaseline='middle';g.textAlign=align;g.fillStyle=c;
        g.font='bold '+size+'px "Microsoft YaHei",sans-serif';g.fillText(str,x,y,max);
      };
      function control(id,x,y,w,h,fn,disabled=false){
        const selected=focus===buttons.length;
        buttons.push({id,x,y,w,h,fn,disabled});
        rect(x,y,w,h,selected?gold:disabled?'#4e435a':'#756081');
        rect(x+2,y+2,w-4,h-4,selected?'#493248':ink);
        if(selected)rect(x,y,5,h,gold);
        return disabled?'#95869a':selected?gold:cream;
      }
      function close(answer){
        if(closed)return;
        closed=true;cancelAnimationFrame(raf);observer.disconnect();
        window.removeEventListener('keydown',keys,true);canvas.remove();G.input.clear();
        root.classList.remove('sbr-active');
        resolve(answer);
      }
      function feedback(msg){
        notice=msg;until=performance.now()+1700;
      }
      function board(){
        const q=T.quote(s,route);
        rect(0,0,640,52,'#151028df');
        rect(0,52,640,32,'#140f25ba');
        rect(0,288,640,72,'#140f25bf');
        text('SBR   /   0'+(s.stage+1)+'  ·  03',19,15,12,sky);
        text(stage.from+'   →   '+stage.to,18,36,18);
        text('$ '+s.money,619,25,24,gold,'right');
        text('水袋 '+s.water+'     饲料 '+s.feed+'     马力 '+s.stamina+'     耐久 '+s.gear,264,27,14,cream);
        text('选择路线',18,73,15,gold);text('驿站补给',398,73,15,gold);
        text('总榜  '+(s.stage?'第 '+T.ranking(s).find(r=>r.player).rank+' 名':'待发车'),366,73,12,sky,'right');
        stage.routes.forEach((r,i)=>{
          const y=89+i*51,offer=T.quote(s,i);
          const c=control(r.id,18,y,352,46,()=>{route=i;focus=7;});
          text((route===i?'◆  ':'◇  ')+r.name,29,y+14,15,route===i?sky:c);
          text(clock(offer.estimate)+'    风险 '+r.risk+'    $'+r.money,357,y+14,13,gold,'right');
          text('水 '+r.water+'    饲料 '+r.feed+'    马力 '+r.stamina+'    耐久 '+r.gear,30,y+32,12,dim);
          text(offer.reason||'可出发',357,y+32,12,offer.ok?sky:'#ff9470','right');
        });
        T.shop.forEach((o,i)=>{
          const y=89+38*i,can=T.canBuy(s,i);
          const c=control(o.id,394,y,228,33,()=>{
            const result=T.buy(s,i);
            if(result.ok){save(s);feedback(o.name+'已补充，花费 $'+o.price);}
            else feedback(result.reason);
          },!can.ok);
          text(o.name+'  +'+o.amount,406,y+17,14,c);text(can.ok?'$'+o.price:can.reason,611,y+17,13,c,'right');
        });
        rect(18,246,604,38,'#171124ed');
        text(q.tip,29,265,14,cream);text('风险越高，受伤和重试加时越多',610,265,12,dim,'right');
        const c=control('go',394,293,228,40,()=>{
          const res=T.start(s,route);
          if(res.ok){save(s);close('race');}else feedback(res.reason);
        },!q.ok);
        text(q.ok?'出发   ▶   '+q.name:q.reason,508,313,16,c,'center');
        const back=control('leave',18,293,104,40,()=>close('leave'));
        text('存档退出',70,313,14,back,'center');
        text(performance.now()<until?notice:'累计  '+clock(s.time)+'   ·   赛段奖金按名次发放',136,312,13,sky,'left',245);
        text('方向键选择   ·   回车确认   ·   每段先竞速，再对战',320,348,12,dim,'center');
      }
      function pulse(){
        if(raceDone){close('fight');return;}
        if(beat<0||accepted[beat]!==null)return;
        const phase=(elapsed-950)/period-beat;
        accepted[beat]=Math.abs(phase-centres[beat])<=.125;
        if(accepted[beat])perfect++;
        G.audio.sfx(accepted[beat]?'meter_full':'guard',{vol:.45});
      }
      function race(){
        const t=Math.min(5,Math.max(0,(elapsed-950)/period));
        beat=elapsed<950?-1:Math.min(4,Math.floor(t));
        if(t>=5&&!raceDone){
          raceDone=true;pending.beats=perfect;save(s);
        }
        rect(0,0,640,57,'#100d21e5');
        text('第 '+(s.stage+1)+' 赛段   /   '+pending.name,20,19,18,gold);
        text(stage.from+'     →     '+stage.to,21,41,13,cream);
        text('节奏  '+perfect+' / 5',618,28,20,sky,'right');
        const labels=['乔尼',...s.rivals.map(a=>a.name)];
        // 每位选手用固定号码和颜色，同一赛段的计时与最终结算共用分段用时。
        const times=[pending.estimate+9-perfect*3,...rivals.map(r=>r.time)];
        const colors=[sky,'#bfe989','#ffab85','#dfa3ff'];
        const now=t/5*Math.max(pending.estimate+9,...times);
        for(let i=0;i<4;i++){
          const y=90+i*37, color=colors[i];
          rect(19,y-15,601,30,'#161128d9');text(labels[i],29,y,14,color);
          const x=113+Math.min(1,now/times[i])*402;
          rect(103,y+8,430,2,'#716078');rect(103,y+8,x-103,2,color);
          for(let j=0;j<6;j++)rect(534,y-12+j*4,4,4,j%2?ink:cream);
          rect(x-12,y-11,24,22,color);rect(x-12,y+9,24,2,'#251b32');
          text('0'+(i+1),x,y,13,ink,'center');
          text(clock(times[i]),604,y,14,color,'right');
        }
        rect(0,234,640,126,'#110e22f5');
        if(raceDone){
          const place=1+rivals.filter(r=>r.time<times[0]).length;
          text('竞速第 '+place+' 名   '+clock(times[0])+'    ·    战斗损耗另计',320,259,17,cream,'center');
          text(['追上杰洛，赢下海岸对决','沙丘防守，坚持 18 秒','终点争夺，提防连续回转'][s.stage],320,286,14,sky,'center');
          rect(193,305,254,39,gold);text('进入对决    ENTER',320,325,16,ink,'center');
        }else{
          const phase=t-Math.floor(t),pos=centres[Math.max(0,beat)];
          const ready=Math.abs(phase-pos)<=.125;
          text(beat<0?'准备起跑':accepted[beat]===null?(ready?'现在按 J':'第 '+(beat+1)+' 拍'):accepted[beat]?'踩准了！  −3 秒':'错过了',320,255,18,gold,'center');
          rect(49,279,542,13,'#473f60');rect(49+(pos-.125)*542,277,135,17,gold);
          rect(47+phase*542,269,5,32,'#fff');
          text('白线进入金色区时，按 J 或轻触屏幕催马。每拍只能按一次。',320,326,15,cream,'center');
        }
      }
      function results(){
        const history=s.history.at(-1),ending=T.ending(s);
        rect(0,0,640,360,'#100d22a8');
        text(ending?'SBR    /    FINAL':'SBR    /    0'+s.stage+'   赛段结算',22,25,14,sky);
        text(ending?ending.title:history.name+'    第 '+history.stageRank+' 名',21,62,26,gold);
        rect(21,93,598,150,'#120e24ec');
        text('总排名',39,113,14,sky);text('累计时间',269,113,13,sky,'right');
        T.ranking(s).forEach((r,i)=>{
          const color=r.player?gold:cream;
          text('0'+r.rank+'    '+r.name,40,141+i*26,15,color);
          text(clock(r.time),269,141+i*26,15,color,'right');
        });
        rect(291,110,1,117,muted);
        const stats=[['本段用时',clock(history.seconds)],['催马命中',history.beats+' / 5'],['战斗加时','+'+history.penalty+' 秒'],['赛段奖金','+$'+history.reward],['剩余现金','$'+s.money]];
        stats.forEach(([k,v],i)=>{text(k,320,116+i*25,14,dim);text(v,593,116+i*25,15,cream,'right');});
        text(ending?ending.text:'完成时间已保存。下一站可以用奖金补充物资。',320,269,14,cream,'center',592);
        const c=control('next',338,299,280,43,()=>close(ending?'reset':'next'));
        text(ending?'新赛季':'前往下一站   ▶',478,320,16,c,'center');
        const back=control('leave',21,299,235,43,()=>close('leave'));
        text('返回标题',139,320,15,back,'center');
      }
      function select(i){
        focus=i;
        if(view==='board'&&i<3)route=i;
      }
      function keys(e){
        if(e.metaKey||e.ctrlKey||e.altKey)return;
        e.preventDefault();e.stopImmediatePropagation();
        if(e.repeat)return;
        const k=e.key.toLowerCase();
        if(k==='escape'){close('leave');return;}
        const confirm=['enter',' ','j'].includes(k);
        if(view==='race'){if(confirm)pulse();return;}
        if(confirm){buttons[focus]?.fn();return;}
        if(['arrowup','w'].includes(k))select((focus+buttons.length-1)%buttons.length);
        if(['arrowdown','s','tab'].includes(k))select((focus+1)%buttons.length);
        if(['arrowleft','a','arrowright','d'].includes(k)){
          if(view!=='board')select(1-focus);
          else select(focus===7?8:focus===8?7:focus<3?focus+3:Math.min(2,focus-3));
        }
      }
      canvas.addEventListener('pointerdown',e=>{
        e.preventDefault();e.stopPropagation();
        if(view==='race'){pulse();return;}
        const r=canvas.getBoundingClientRect(),x=G.rot?(e.clientY-r.top)*640/r.height:(e.clientX-r.left)*640/r.width,
          y=G.rot?(r.right-e.clientX)*360/r.width:(e.clientY-r.top)*360/r.height;
        const i=buttons.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
        if(i>=0){select(i);buttons[i].fn();}
      });
      window.addEventListener('keydown',keys,true);
      G.input.clear();g.imageSmoothingEnabled=false;
      function draw(now){
        if(closed)return;
        if(G.runId!==run)return close('leave');
        if(!document.hidden)elapsed+=Math.min(now-last,75);
        last=now;buttons=[];
        canvas.dataset.view=view;
        const im=G.image(scenery[Math.min(2,view==='result'?s.stage-1:s.stage)]);
        g.drawImage(im,view==='race'?Math.min(160,round(elapsed*.019)):72,0,320,180,0,0,640,360);
        rect(0,0,640,360,view==='race'?'#140e2522':'#130e268c');
        if(view==='race')race();else if(view==='board')board();else results();
        canvas.dataset.beat=beat;
        raf=requestAnimationFrame(draw);
      }
      draw(last);
    });
  }
  window.SBRCampaign={
    label(){const s=read();return s.stage===3?'赛季结局':s.pending||s.stage?'继续赛马':'赛马赛季';},
    async run(S,duel){
      let s=read();
      const run=G.runId;
      while(run===G.runId){
        if(s.stage===3){
          if(await screen(s,'end')!=='reset')break;
          s=T.create();save(s);
        }
        if(!s.pending&&await screen(s,'board')!=='race')break;
        if(!Number.isInteger(s.pending.beats)&&await screen(s,'race')!=='fight')break;
        if(run!==G.runId)return;
        // 一季的三个赛段共用同一运行编号。上一段的定格、褐色滤镜和尾奏不能进入下一场对决。
        G.uifx.tbcOff();
        G.post.filter('sepia',null);
        const result=await duel(S,s.stage,s.pending);
        if(run!==G.runId)return;
        const finish=T.finish(s,{...result,beats:s.pending.beats});
        if(!finish.ok)throw Error(finish.reason);
        save(s);
        await S.tbc();
        if(s.stage<3&&await screen(s,'result')!=='next')break;
      }
      if(run===G.runId)await G.goTitle();
    }
  };
})();
