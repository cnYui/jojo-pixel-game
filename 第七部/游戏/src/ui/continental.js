// 横贯大陆使用第五部菜单与战斗，电报板接管输入时隐藏战斗摇杆。
'use strict';
(() => {
  const R=window.SBRRoad,G=window.G,key='continental-v1';
  const ink='#151329',paper='#ffedbe',gold='#ffca57',blue='#7eedee',red='#ff977e',grey='#c5bcd4';
  const images={};
  for(const id of ['johnny','gyro','diego','hot','poco','sand','nori','lucy','valentine','props',...R.locations.map(a=>a.bg)]){
    const src='assets/'+(['johnny','gyro'].includes(id)?'':'continental/')+id+'.png';
    G.D.img['road/'+id]=window.SBR_DUEL_SCENES[id]||src;
    images[id]=G.image('road/'+id);
  }
  // 名牌与积分榜共用角色 ID，不依赖图片的加载顺序。
  const names=new Map(R.field.map(({id,name})=>[id,name]));
  names.set('lucy','露西');names.set('valentine','瓦伦泰');
  const fmt=n=>String(n).padStart(2,'0');
  const delta=n=>(n>0?'+':'')+n;
  const sound=ok=>G.audio.sfx(ok?'meter_full':'guard',{vol:.42});
  const journeyKey='continental-story-v1';
  const save=s=>G.store.set(s.story?journeyKey:key,s.log);
  R.storyLabel=()=>{
    const saved=R.restore(G.store.get(journeyKey,[]));
    return saved.phase==='end'?'正篇结局':saved.log.length?'继续正篇':'正篇赛季';
  };
  function screen(s){
    return new Promise(resolve=>{
      const root=document.getElementById('rot'),canvas=document.createElement('canvas'),g=canvas.getContext('2d'),run=G.runId;
      canvas.id='continental';canvas.width=640;canvas.height=360;g.imageSmoothingEnabled=false;
      canvas.style.cssText='position:absolute;z-index:53;left:50%;top:50%;transform:translate(-50%,-50%);touch-action:none;image-rendering:pixelated;cursor:pointer';
      root.classList.add('sbr-active');root.appendChild(canvas);G.input.clear();
      function resize(){canvas.style.width=G.screen.offsetWidth+'px';canvas.style.height=G.screen.offsetHeight+'px';}
      const observer=new ResizeObserver(resize);observer.observe(G.screen);resize();
      let buttons=[],focus=0,closed=false,raf,last=performance.now(),time=0,clock=0,toast='',until=0,tab='',paused=false;
      let l=R.legs[Math.min(8,s.stage)],answer=null;
      function close(reason){
        if(closed)return;
        closed=true;observer.disconnect();cancelAnimationFrame(raf);window.removeEventListener('keydown',onKey,true);
        canvas.remove();root.classList.remove('sbr-active');G.input.clear();resolve(reason);
      }
      function change(k,n=0){
        if(!R.apply(s,[k,n]))return;
        if(k==='next'&&s.story)G.progress.reach(s.stage);
        if(k==='home'&&s.story)G.progress.finish();
        save(s);focus=0;clock=0;toast='';tab='';buttons=[];answer=null;
        l=R.legs[Math.min(s.stage,8)];
      }
      function notice(msg){toast=msg;until=time+1800;}
      function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
      function text(str,x,y,size=14,c=paper,align='left',max=620,face='Microsoft YaHei'){
        g.font='bold '+size+'px "'+face+'",sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;
        g.fillText(String(str),Math.round(x),Math.round(y),max);
      }
      const mid=(str,y,size,c=paper,w=594)=>text(str,320,y,size,c,'center',w);
      const right=(str,x,y,size,c,w)=>text(str,x,y,size,c,'right',w);
      function paragraph(str,x,y,w,size=14,c=paper){
        const chars=Math.floor(w/size);
        for(let i=0;i<str.length;i+=chars)text(str.slice(i,i+chars),x,y+Math.floor(i/chars)*(size+6),size,c);
      }
      function shade(x,y,w,h,a,b,horiz=false){
        const f=g.createLinearGradient(x,y,horiz?x+w:x,horiz?y:y+h);f.addColorStop(0,a);f.addColorStop(1,b);rect(x,y,w,h,f);
      }
      function button(label,x,y,w,h,fn,disabled=false,size=15){
        const on=focus===buttons.length;
        buttons.push({x,y,w,h,fn,label});
        rect(x+2,y+3,w,h,'#09071d90');rect(x,y,w,h,on?gold:disabled?'#5c5572':'#84789a');
        rect(x+1,y+1,w-2,h-2,on?(disabled?'#483553':gold):'#221d36');
        const color=disabled?'#a7a0b6':on?ink:paper;
        if(label)text(label,x+w/2,y+h/2+1,size,color,'center',w-8);
        return color;
      }
      function sprite(id,x,y,scale=2,flip=false){
        const im=images[id];if(!im?.naturalWidth)return;
        g.save();g.translate(x,y);g.scale(flip?-scale:scale,scale);g.drawImage(im,-38,-59);g.restore();
      }
      let albumIndex=s.stage,pan=0,showActors=true;
      function scenery(){
        const album=tab==='album',index=album?albumIndex:s.stage;
        const loc=R.locations[index],im=images[loc.bg],wide=!album&&s.phase!=='intro'&&s.phase!=='ready';
        const scale=wide?1:2,range=720-640/scale;
        const x=album?pan:Math.round(range*(.5+.46*Math.sin(time/7500+index)));
        const y=wide?-Math.max(0,loc.floor-150):0;
        rect(0,0,640,360,ink);
        if(im?.naturalWidth)g.drawImage(im,x,0,640/scale,180,0,y,640,180*scale);
        if(album&&showActors){
          sprite('johnny',220,loc.floor*2,2);
          if(index!==9)sprite(loc.guest,416,loc.floor*2,2,true);
        }
        // 近景独立移动。雪、光壁的闪点不参与路线判定。
        if(loc.prop!==null&&images.props.naturalWidth&&(album||s.phase==='ready')){
          const p=loc.prop,dx=Math.round(x*2.3);
          for(const dest of [-76,1370])g.drawImage(images.props,p%3*96,Math.floor(p/3)*96,96,96,dest-dx,184,182,182);
        }
        if((index===5||index===7)&&!G.settings.reduceFlash){
          for(let i=0;i<36;i++){
            const py=(i*41+time*(index===5 ? .032 : -.048)%360+360)%360;
            rect((i*61+Math.sin(time/640+i)*8-x*1.4+800)%680,py,3,index===5?3:7,index===5?'#fffaffc0':'#fff0a7dc');
          }
        }
        if(album)return;
        shade(0,0,640,82,'#0b0922dc','#0b092200');
        shade(0,145,640,215,'#110f2500','#110d24ff');
      }
      function album(){
        const loc=R.locations[albumIndex];
        rect(0,0,640,43,'#100c22dd');
        text(fmt(albumIndex+1)+'   '+loc.name,16,22,18,gold);
        right('卷 / 页    '+loc.ref,622,22,13,grey);
        const turn=d=>{albumIndex=(albumIndex+d+10)%10;pan=200;};
        const shift=d=>{pan=Math.max(0,Math.min(400,pan+d));};
        ['上一景','下一景','向左看','向右看',showActors?'隐去人物':'显示人物','返回'].forEach((v,i)=>{
          const actions=[()=>turn(-1),()=>turn(1),()=>shift(-100),()=>shift(100),()=>showActors=!showActors,()=>overlay('')];
          button(v,9+i*104,48,100,31,actions[i],false,13);
        });
      }
      function rail(){
        rect(20,17,218,2,'#b3a5aa');
        for(let i=0;i<9;i++){
          const x=20+i*27;
          rect(x-3,14,8,8,i<s.stage?gold:i===s.stage?blue:ink);
          if(i===s.stage)rect(x-1,16,4,4,ink);
        }
        text('STAGE   '+fmt(l.id)+'  /  09',260,19,13,blue);
        right(l.from+'   →   '+l.to,620,19,14,paper);
      }
      function overlay(id){tab=id;focus=0;buttons=[];toast='';}
      function leave(x=511,y=311){button('存档退出',x,y,110,34,()=>close('quit'),false,14);}
      function intro(){
        shade(0,0,490,360,'#130f27ff','#130f2700',true);
        text('S T E E L   B A L L   R U N    /    1 8 9 0',29,37,13,gold);
        text(s.story?'正篇赛季':'横贯大陆',24,87,49,paper,'left',350,'SimSun');
        text('圣迭戈    ━━━━━    6,000 公里    ━━━━━    纽约港',29,135,13,blue);
        paragraph('我叫乔尼。那颗铁球碰到我的时候，我的腿动了。我要追上杰洛，弄明白那究竟是怎么回事。',30,169,330,15);
        sprite('johnny',427,247,3);sprite('gyro',550,247,3,true);
        rect(0,255,640,105,'#120f26ed');
        mid(s.story?'每站先过剧情战，再跑竞速。九站累计积分决胜，同分看总用时。':'自由赛季可跳过剧情战。九站累计积分决胜，同分看总用时。',275,14);
        button('马厩送行   水 ×2   饲料 ×1',20,299,238,43,()=>change('pack',0));
        button('带上盘缠   +$14',270,299,214,43,()=>change('pack',1));leave(508,304);
      }
      function camp(){
        rail();shade(0,36,507,119,'#130f27ed','#130f2730',true);
        text(l.title,18,62,27,gold);
        const guest=R.locations[s.stage].guest;
        sprite(guest,512,151,2,true);
        rect(550,126,84,23,'#161126d9');
        text(names.get(guest)??'',592,138,12,paper,'center',80);
        rect(14,79,433,50,'#140c26ac');
        paragraph(l.story,20,94,425,14);
        rect(0,155,640,205,'#161128f7');rect(0,155,640,2,gold);
        const stats=['$ '+s.money,'水  '+s.water,'饲料  '+s.feed,'马力  '+s.power,'马具  '+s.gear,'同行  '+s.bond];
        stats.forEach((v,i)=>text(v,[20,104,178,264,365,474][i],176,15,i===0?gold:i===5?blue:paper));
        right(s.stage?'总榜 #'+(R.rank(s).findIndex(a=>a.id==='johnny')+1):'待发',622,176,13,gold);
        for(let i=0;i<3;i++){
          const r=R.route(s,i),x=17+i*205,c=r.cost;
          const color=button('',x,195,195,79,()=>{
            if(!r.ok)return notice('物资不足，可去驿站补给或随车休整');
            change('go',i);
          },!r.ok);
          text(r.name,x+10,212,16,color,'left',118);right(r.seconds+' 秒',x+185,212,14,color);
          text(i===2?'水 +1   马力 +22   马具 +12':(i?'同行 +1   ':'$4   ')+(c.water?'水 −'+c.water+'   ':'')+(c.feed?'饲料 −'+c.feed:''),x+10,237,13,color);
          text(i===2?'免费搭车，放弃抢分优势':'马力 −'+c.power+'   马具 −'+c.gear+(r.ok?(r.delay?'  疲劳 +'+r.delay:''):'   不足'),x+10,258,12,color);
        }
        const desc=focus<3?R.route(s,focus).tip:'站内购买立即存档。赛段前两名分别拿 100 和 50 分。';
        text(desc,19,292,13,blue);
        if(s.training!==null)right('切磋 '+delta(s.training)+' 秒',620,292,13,gold);
        button('驿站补给',17,310,130,36,()=>overlay('shop'));
        button('总积分榜',156,310,127,36,()=>overlay('rank'));
        if(R.training(s))button('与杰洛切磋',292,310,111,36,()=>overlay('train'),false,14);
        button('看全景',412,310,88,36,()=>{albumIndex=s.stage;pan=200;overlay('album');},false,14);
        leave();
      }
      function shop(){
        rect(0,0,640,360,'#100c20c9');
        text('驿站补给',36,44,26,gold);right('旅费   $ '+s.money,599,44,22,blue);
        text('每站按当地价格结账。马力或马具太低，预计用时会增加。',37,82,14);
        R.shop.forEach(([name,k,q,cap],i)=>{
          const y=108+47*i,ok=R.canBuy(s,i),price=R.price(s,i);
          text(name,42,y+19,17);text(s[k]+' / '+cap,148,y+19,14,blue);
          rect(230,y+15,161,9,'#42354f');rect(230,y+15,161*s[k]/cap,9,gold);
          button(s[k]===cap?'已满':s.money<price?'旅费不足':'补 '+Math.min(q,cap-s[k])+'     $'+price,420,y,175,38,()=>{
            if(!ok)return notice(s[k]===cap?'已经补满':'旅费不足');
            R.apply(s,['buy',i]);save(s);sound(true);
          },!ok);
        });
        button('返回选路',37,307,560,38,()=>overlay(''));
      }
      function ranking(){
        rect(0,0,640,360,'#100c22ed');
        text('总积分榜',30,32,24,gold);right('积分相同，看累计用时。退赛者保留记录。',611,33,13,grey);
        rect(28,57,584,1,gold);
        ['名次','选手','上站','积分','总用时'].forEach((v,i)=>text(v,[38,110,302,414,519][i],74,13,blue));
        const h=s.history.at(-1);
        R.rank(s).forEach((a,i)=>{
          const y=98+i*25,c=a.id==='johnny'?gold:a.out?grey:paper;
          const j=h?.order.findIndex(x=>x.id===a.id)??-1;
          if(a.id==='johnny')rect(28,y-11,584,23,'#64433685');
          text(a.out?'退赛':s.history.length?fmt(i+1):'—',38,y,14,c);text(a.name,110,y,14,c,'left',176);
          text(j<0?'—':h.order[j].penalty?'罚至 21':'第 '+(j+1)+' 名',302,y,13,c);
          text(a.points,414,y,15,c);text(a.time+' 秒',519,y,14,c);
        });
        button('返回',28,302,584,39,()=>overlay(''));
      }
      function ready(){
        rail();
        text(s.run.name,20,59,25,gold);
        rect(0,173,640,187,'#130f27ee');rect(0,173,640,2,gold);
        if(s.story&&s.run.battle==null){
            mid('途中遭遇   /   '+G.CHAPTERS[s.stage].sub,201,22,gold);
            mid('保留体力，最多抢回 6 秒。每次重试增加 5 秒，最多落后 12 秒。',237,15);
            mid('已扣除路线补给。途中退出可以从本场继续。',267,14,blue);
            button('进入战斗   ▶',151,297,338,43,()=>close('story'));leave();return;
          }
          if(s.story)text('战斗用时修正  '+delta(s.run.battle)+' 秒',616,59,16,blue,'right');
          mid(l.game,201,23,gold);mid(l.hint,235,16);mid('预计 '+s.run.seconds+' 秒    ·    每次成功省 3 秒，失误加 4 秒    ·    共三次',267,14,blue);
        button('开始挑战   ▶',151,297,338,43,()=>change('start'));leave();
      }
      function hit(v){
        if(answer===null||s.phase!=='race'||paused)return;
        const ok=answer===v;
        sound(ok);change('hit',ok?1:0);notice(ok?'成功   −3 秒':'失误   +4 秒');
      }
      function sprint(){
        if(answer===null||paused)return;
        if(R.apply(s,['sprint',0])){save(s);sound(true);}
      }
      function race(){
        const r=s.run,i=r.answers.length,t=l.type,memorize=t==='reverse'||t==='freeze',pulse=t==='pulse'||t==='spin';
        const peek=memorize&&!i?2500:0,stop=t==='freeze'&&!i?1400:0;
        const duration=pulse?(t==='spin'?[1850,1450,2300][i]:2000):t==='trade'?8500:4400;
        const elapsed=clock-peek-stop-550,phase=Math.min(1,Math.max(0,elapsed/duration));
        const order=[{id:'johnny',seconds:r.seconds+4*i-7*r.hits},...R.split(s)].sort((a,b)=>a.seconds-b.seconds);
        const now=(i+phase)/3*98;
        rect(0,0,640,38,'#100d22da');
        text(l.game,19,19,18,gold);text('第 '+(i+1)+' / 3 次    命中 '+r.hits,145,20,13,blue);
        const runners=[order.find(a=>a.id==='johnny'),...order.filter(a=>a.id!=='johnny').slice(0,3)];
        runners.forEach((a,j)=>{
          const name=R.field.find(f=>f.id===a.id).name,y=61+31*j,col=j?paper:blue;
          rect(17,y-11,606,24,'#161027cb');text(name,26,y+1,13,col,'left',77);
          const w=437*Math.min(1,now/a.seconds);
          rect(114,y,437,2,'#847996');rect(114,y,w,2,col);rect(110+w,y-4,9,10,col);
          right(a.seconds+' 秒',614,y+1,13,col);
        });
        rect(0,181,640,179,'#130f27fa');
        mid(l.hint,204,14,grey);
        const seq=(s.stage+r.n+s.bond)%3;
        let expect=(seq+[2,0,1][i])%3,labels=['左','中','右'],prompt='',active=elapsed>=0;
        if(pulse){
          const target=[.52,.69,.44][i];
          rect(60,251,520,12,'#554662');rect(60+(target-.13)*520,247,.26*520,20,gold);
          rect(58+520*phase,240,4,34,'#fff');
          expect=Math.abs(phase-target)<=.13?0:-1;
          prompt=expect===0?'现在！':(active?'准备催马':'听蹄声');
        }else if(memorize){
          const path=[seq,(seq+2)%3,(seq+1)%3];
          expect=path[t==='reverse'?2-i:i];
          prompt=clock<peek?'记住   '+path.map(n=>labels[n]).join('   ›   '):clock<peek+stop?'时间停止了……':t==='freeze'?'按原顺序还原灯号':'倒回六秒，从最后一个开始';
        }else if(t==='gap'||t==='sound'){
          labels=labels.map((x,j)=>x+'   '+(j===expect?'···':t==='gap'?'▓▓▓':'♪  ♫'));
          prompt=t==='gap'?'穿过风沙的缺口':'选择没有声音的位置';
        }else if(t==='watch'){
          prompt=['它转过头去','它正盯着你','它低下了头'][expect];labels=['走','停','藏'];
        }else if(t==='pair'){
          labels=['▲ ◆','● ◆','▲ ●'];labels[expect]=['▲ ▲','● ●','◆ ◆'][i];prompt='寻找重合的图案';
        }else if(t==='trade'){
          const cost=[7,11,16][expect],paid=[3,8,5][i];
          labels=['$ 7','$ 11','$ 16'];prompt='树给了 $'+(cost+paid)+'，已经用去 $'+paid+'，还应付多少？';
        }
        answer=active?expect:null;
        if(!pulse)mid(prompt,247,22,blue);
        else mid(prompt,228,14,blue);
        if(!pulse)rect(24,276,592*(1-phase),3,gold);
        if(!active&&clock>=peek+stop&&i>0)mid(toast,313,20,gold);
        else if(pulse)button('J    /    催马',119,290,402,49,()=>hit(0),!active,19);
        else labels.forEach((v,j)=>button('JKL'[j]+'    '+v,24+201*j,290,189,49,()=>hit(j),!active,18));
        const canSprint=s.water>0&&s.power>=10&&!r.sprint;
        button(r.sprint?'已冲刺  −5 秒':canSprint?'I  冲刺 −5 秒  /  水 −1  马力 −10':'冲刺需要 1 水和 10 马力',295,4,248,30,sprint,!canSprint||!active,13);
        button('暂停',555,4,69,30,()=>{paused=true;focus=0;buttons=[];},false,12);
        if(phase===1)hit(4);
      }
      function result(){
        const h=s.history.at(-1),lead=R.rank(s)[0],me=s.racers[0];
        rail();
        shade(0,36,360,124,'#130f27dc','#130f2700',true);
        text('第 '+h.place+' 名',22,77,35,gold);text(h.name+'   /   '+h.seconds+' 秒',23,116,16);
        const top=h.order.find(x=>!x.penalty);
        const winner=R.field.find(f=>f.id===top.id);
        // 未登记或尚未加载的冠军图由 sprite 跳过，只保留真实姓名。
        sprite(winner.id,537,150,2,true);
        rect(0,166,640,194,'#140f26f7');rect(0,166,640,2,gold);
        text('+'+h.points+' 分     奖金 $'+h.reward+'     命中 '+h.hits+'/3'+(h.training!==null?'     切磋 '+delta(h.training)+' 秒':'')+(h.sprint?'   冲刺 −5 秒':''),20,193,16,gold,'left',374);
        right('本站冠军   '+winner.name,618,193,14,blue);
        paragraph(s.story && l.storyOutro || l.outro,20,226,597,15);
        text('总榜第 '+(R.rank(s).indexOf(me)+1)+'   /   '+me.points+' 分      领跑者  '+lead.name+'   '+lead.points+' 分',20,276,14,blue);
        button(s.stage===8?'去码头   ▶':'下一站   ▶',18,304,259,40,()=>change('next'));
        button('查看总榜',290,304,166,40,()=>overlay('rank'));leave();
      }
      function port(){
        shade(0,0,640,360,'#120c20d0','#120c2030');
        const e=R.ending(s),lead=R.rank(s)[0];
        text(e?e.title:'纽约港的号外',18,49,32,gold);
        text('冠军  '+lead.name+'   '+lead.points+' 分     乔尼  #'+(R.rank(s).indexOf(s.racers[0])+1)+'     同行 '+s.bond+'     旅费 $'+s.money,20,89,15);
        sprite('johnny',528,151,2);
        rect(0,177,640,183,'#130f27f2');
        if(!e){
          paragraph('九站都结束了。慢舞者在甲板上等我，杰洛的帽子还在老地方。我把剩下的旅费数了一遍。',22,209,592,16);
          button(s.money>=40?'买直航船票':'在货船上打工',20,286,223,44,()=>change('home',0));
          button('把旅费留给驿站',256,286,225,44,()=>change('home',1));leave(510,290);
        }else{
          paragraph(e.text,21,205,594,15);paragraph(e.after,21,254,594,14,blue);
          button('查看总榜',19,304,178,40,()=>overlay('rank'));
          button('重开赛季',211,304,176,40,()=>overlay('reset'));
          button('返回标题',402,304,217,40,()=>close('quit'));
        }
      }
      function dialog(){
        rect(0,0,640,360,'#130f27e8');
        const train=tab==='train';
        mid(paused?'比赛暂停':train?'杰洛的切磋邀请':'重新开始九站比赛？',100,27,gold);
        mid(paused?'当前赛段的消耗和已完成的操作已记录。':train?'胜后按剩余体力和重试次数调整赛时，最多省 9 秒，也可能多花 15 秒。':'确认后会清除本次大陆赛季的成绩。三站试玩保留。',157,15);
        mid(train?'J 爪弹    K 闪避    L 格挡    I 回转    U 必杀':'',192,14,blue);
        button(paused?'继续比赛':train?'进入对决':'保留成绩',76,231,230,44,()=>{
          if(paused){paused=false;focus=0;}else if(train)close('duel');else overlay('');
        });
        button(paused?'存档退出':train?'返回驿站':'确认重开',334,231,230,44,()=>{
          if(paused)close('quit');else if(train)overlay('');else close('reset');
        });
      }
      function draw(now){
        if(closed)return;
        if(run!==G.runId)return close('quit');
        const dt=document.hidden?0:Math.max(0,Math.min(80,now-last));last=now;time+=dt;if(!paused)clock+=dt;
        buttons=[];answer=null;canvas.dataset.view=paused?'pause':tab||s.phase;canvas.dataset.stage=s.stage;
        scenery();
        if(paused||tab==='train'||tab==='reset')dialog();
        else if(tab==='album')album();else if(tab==='rank')ranking();else if(tab==='shop')shop();
        else ({intro,camp,ready,race,result,port,end:port})[s.phase]();
        if(toast&&until>time&&s.phase!=='race'){rect(158,118,324,32,ink);mid(toast,134,15,gold);}
        raf=requestAnimationFrame(draw);
      }
      function onKey(e){
        if(e.metaKey||e.ctrlKey||e.altKey)return;
        e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
        const k=e.key.toLowerCase();
        if(k==='escape'){
          if(tab)overlay('');
          else if(s.phase==='race'){paused=!paused;focus=0;buttons=[];}
          else close('quit');
          return;
        }
        if(!paused&&s.phase==='race'&&k==='i'){sprint();return;}
        if(!paused&&s.phase==='race'&&'jkl'.includes(k)){hit('jkl'.indexOf(k));return;}
        if(!buttons.length)return;
        if(['enter',' ','j'].includes(k))buttons[focus]?.fn();
        if(['arrowleft','arrowup','a','w'].includes(k))focus=(focus+buttons.length-1)%buttons.length;
        if(['arrowright','arrowdown','s','d','tab'].includes(k))focus=(focus+1)%buttons.length;
      }
      canvas.addEventListener('pointerdown',e=>{
        e.preventDefault();e.stopPropagation();
        const r=canvas.getBoundingClientRect(),x=G.rot?(e.clientY-r.top)*640/r.height:(e.clientX-r.left)*640/r.width,
          y=G.rot?(r.right-e.clientX)*360/r.width:(e.clientY-r.top)*360/r.height;
        const i=buttons.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
        if(i>=0){focus=i;buttons[i].fn();}
      });
      window.addEventListener('keydown',onKey,true);draw(last);
    });
  }
  R.run=async(S,duel,story=false)=>{
    const run=G.runId;
    let s=R.restore(G.store.get(story?journeyKey:key,[]));s.story=story;
    while(run===G.runId){
      const action=await screen(s);
      if(run!==G.runId)return;
      if(action==='reset'){s=R.fresh();s.story=story;save(s);continue;}
      if(action==='story'&&story){
        G.curChapter=s.stage;G.uifx.tbcOff();G.post.clear();
        const result=await G.CHAPTERS[s.stage].run(S,true);
        if(run!==G.runId)return;
        const delta=Math.min(12,Math.round(12*(1-result.hp/result.maxHp))+result.retries*5-6);
        R.apply(s,['battle',Math.max(-6,delta)]);save(s);
        G.progress.reach(s.stage);continue;
      }
      if(action!=='duel')break;
      G.uifx.tbcOff();G.post.filter('sepia',null);
      const loc=R.locations[s.stage],stage='road_'+loc.bg;
      G.D.bg[stage]={w:480,h:180,ground:loc.floor,walk:[loc.floor-12,loc.floor+8],
        layers:[{type:'pano',image:'road/'+loc.bg,x:-120,k:1}],placeholder:false};
      G.STAGES[stage]=G.p5Stage.base(stage,stage,480,{x0:0,x1:480,yMin:loc.floor-12,yMax:loc.floor+8,ground:loc.floor,music:'battle'});
      const result=await duel(S,[1,3,6].indexOf(s.stage),{continental:stage,floor:loc.floor});
      if(run!==G.runId)return;
      const cost=Math.min(15,Math.round(12*(1-result.hp/result.maxHp))+result.retries*6-9);
      R.apply(s,['train',cost]);save(s);
    }
    if(run===G.runId)await G.goTitle();
  };
})();
