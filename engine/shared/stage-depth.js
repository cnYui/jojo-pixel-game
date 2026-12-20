// 横版场景仍然使用原有的脚底坐标。远处的景物、中间的墙体和脚下的路面分层取景，
// 前景在人物之后绘制。剧情机关、可交互物和伤害标记一直沿用世界坐标。
'use strict';
(() => {
  const G=window.G, W=320, H=180;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const profiles={
    prison:['pier','cable','cart','grate'],
    wetland:['cypress','reed','palm','leaves'],
    garden:['orange','flowers','flowers','leaves'],
    water:['mooring','mooring','crate','cable'],
    street:['lamp','iron','scooter','flowers'],
    road:['pole','barrier','barrier','cable'],
    room:['plant','case','clock','chair'],
    ward:['files','cable','bed','plant'],
    stone:['column','stone','rubble','iron'],
    factory:['pipe','crate','pier','cable'],
    port:['palm','mooring','crate','rail'],
    school:['cherry','flowers','pole','leaves'],
    tower:['gantry','rail','pier','crate'],
    desert:['palm','rubble','rubble','rubble'],
    transit:['files','case','case','case'],
    cabin:['case','case','case','case'],
    dock:['crate','mooring','cart','rail'],
    alley:['lamp','flowers','market','crate'],
    home:['plant','leaves','clock','chair'],
    deck:['mooring','mooring','crate','rail'],
    lab:['files','case','plant','plant'],
    tunnel:['pipe','barrier','pier','cable'],
  };
  // 每张画的地面交界、构图、窗外远景单独标定。窗框和铁栅留在中景，不让天空盖住它们。
  // [场景类型, 地面起始行, 后墙系数, 远景, 洞口(x,y,w,h), 中景摆件(名,x,脚底,高)]
  const stoneOcean={
    '01':['prison',119,.59,'gold',[[132,2,20,31],[157,2,20,31],[210,2,19,31],[237,2,17,31],
      [294,2,17,31],[320,2,17,31],[373,2,19,31],[394,2,15,31],[453,2,20,31]],
      [['cart',105,119,22],['pipe',388,119,74]]],
    '02':['ward',122,.62,'day',[[97,26,89,37],[197,26,91,37],[300,26,89,37],[401,26,70,37]],
      [['plant',85,121,39],['files',406,121,36]]],
    '03':['wetland',107,.075,null,[],[['cypress',32,108,110],['reed',112,107,15],['reed',348,106,22],['palm',463,102,83]]],
    '04':['prison',115,.09,null,[],[['grate',79,114,32],['grate',377,114,33],['crate',437,115,14]]],
    '05':['garden',122,.08,null,[],[['palm',39,120,84],['flowers',113,119,16],['flowers',359,119,17],['palm',433,119,83]]],
    '06':['stone',115,.52,'night',[[170,28,46,53],[310,29,42,50],[425,32,39,48]],
      [['column',66,116,132],['column',396,116,131]]],
    '07':['factory',121,.61,'gold',[[152,0,146,13]], [['rubble',63,121,18],['pipe',387,121,84]]],
    '08':['wetland',116,.42,'day',[[197,40,41,43],[286,40,40,43]],
      [['leaves',98,115,21],['leaves',374,115,26]]],
    '09':['prison',119,.58,'gold',[[443,47,34,68]], [['files',72,119,33],['cart',376,118,19]]],
    '10':['road',110,.08,null,[],[['palm',55,110,80],['scooter',383,110,22]]],
    '11':['wetland',115,.07,null,[],[['reed',50,115,22],['reed',155,115,9],['reed',391,116,24]]],
    '12':['factory',112,.48,null,[],[['pipe',82,112,94],['rubble',343,112,22],['rubble',440,112,16]]],
    '13':['street',116,.12,null,[],[['lamp',76,116,66],['scooter',138,116,19],['orange',382,116,42]]],
    '14':['tower',121,.07,null,[],[['palm',98,119,56],['gantry',318,119,53],['crate',348,121,14]]],
    '15':['water',116,.055,null,[],[['rock',39,101,18],['rock',400,103,14],['mooring',453,118,17]]],
    '15b':['room',114,.59,'night',[[332,16,39,32]], [['case',100,114,16],['chair',372,115,27]]],
  };
  // 前景靠近画框，统一把基座压在镜头下方。叶簇从画框上沿伸入，留出人物和跳跃空间。
  const foreground={
    '01':[['rail',50,193,39],['cable',263,188,24],['grate',474,196,45]],
    '02':[['chair',19,205,48],['plant',205,216,55],['chair',416,201,43]],
    '03':[['vine',74,47,73],['leaves',14,188,45],['reed',191,185,28],['leaves',376,194,43],['vine',478,53,68]],
    '04':[['grate',14,201,51],['cable',184,186,24],['grate',403,205,52]],
    '05':[['flowers',29,188,34],['leaves',172,188,28],['flowers',374,190,37],['leaves',461,188,33]],
    '06':[['iron',18,193,41],['rubble',155,190,29],['iron',411,190,42]],
    '07':[['rubble',54,190,42],['cable',255,187,23],['crate',446,191,36]],
    '08':[['vine',33,56,87],['leaves',61,189,40],['leaves',235,187,25],['leaves',417,193,44],['vine',422,48,75]],
    '09':[['chair',7,211,54],['case',214,190,32],['files',472,228,80]],
    '10':[['barrier',12,192,42],['barrier',270,189,31],['leaves',424,190,33]],
    '11':[['reed',10,190,46],['mooring',147,190,36],['reed',322,192,33],['reed',447,193,48]],
    '12':[['cable',23,187,29],['rubble',183,190,35],['crate',408,197,46]],
    '13':[['flowers',22,189,33],['iron',249,191,32],['leaves',428,189,34]],
    '14':[['rail',65,192,41],['cable',247,188,27],['rail',388,192,40],['crate',489,194,44]],
    '15':[['mooring',20,191,39],['rail',213,195,35],['mooring',403,191,44]],
    '15b':[['chair',37,216,64],['case',186,190,31],['chair',425,213,63]],
  };
  const italy={
    airport_hall:['transit',128,.6,'italy',[[146,26,33,26],[183,26,39,26],[255,26,53,26],[311,26,40,26],[355,26,33,26]],
      [['case',135,128,20],['case',386,128,15]]],
    airport_out:['road',127,.09,null,[],[['pier',124,127,69],['cart',393,127,20]]],station_square:['street',134,.46],
    funicular_car:['cabin',128,.58,'italy',[[51,30,60,49],[124,28,72,52],[208,30,60,49]]],funicular_station:['street',134,.13],
    naples_cafe:['street',137,.58], naples_harbor:['port',130,.075,null,[],[['sail',205,125,42],['sail',454,124,30]]],naples_street:['street',135,.6],
    p5_canal_walk:['water',141,.08],p5_capri:['port',138,.06],p5_capri_road:['port',140,.1],
    p5_church_tower:['stone',134,.57],p5_colosseum:['stone',140,.16],p5_colosseum_inner:['stone',143,.56],
    p5_dorm_yard:['garden',140,.2],p5_frozen_road:['road',129,.075,null,[],[['pole',153,129,81],['barrier',417,129,20]]],p5_highway:['road',134,.08],
    p5_pompeii:['stone',141,.15],p5_pompeii_mirror:['stone',139,.54],p5_prison:['prison',138,.6],
    p5_prison_hall:['prison',138,.6,null,[],[['pipe',174,138,91],['cart',440,138,24]]],p5_rome:['street',140,.38],p5_rome_roofs:['stone',138,.1],
    p5_rome_street:['street',141,.2],p5_sardinia:['garden',136,.08],p5_sardinia_slope:['stone',136,.28],
    p5_train:['cabin',139,.6],p5_train_aisle:['cabin',139,.6,'gold',
      [93,193,292,391,490].map(x=>[x,18,64,18])],p5_venice:['water',135,.07],p5_yacht_deck:['deck',132,.18],
  };
  // 原有的多层场景保留各自的遮挡、窗景和剧情开关。地图、纸上世界、标题、桌面小游戏不加实体景物。
  function category(k) {
    if(/title|map|blocks|tatami|poker|crt_|brain|seabed|underwater|dream|paper_world|^sky_day|^sea_|cockpit|cable_view|cessna/.test(k))return null;
    if(/^(plane_cabin|cable_car|train_interior|plane_cabin_side)$/.test(k))return 'cabin';
    if(/hospital|infirmary/.test(k))return 'ward';
    if(/freighter_corridor|submarine|sewer|transmission_tower|rohan_house_scaffold/.test(k))return 'factory';
    if(/mansion_stairs|game_room|luxor_house|kujo|^inn$|enya_inn|st_gentleman/.test(k))return 'home';
    if(/freighter_deck|spw_ship|yacht_deck/.test(k))return 'deck';
    if(/harbor|hongkong/.test(k))return 'dock';
    if(/ghost_alley|india_alley|fog_town|cairo_day/.test(k))return 'alley';
    if(/budogaoka|bank|airport/.test(k))return 'lab';
    if(/tunnel|rooftop/.test(k))return 'tunnel';
    if(/desert|egypt|aswan|luxor_town|yaprin|ganges|nile|mountain/.test(k))return 'desert';
    if(/school_stairs|school_gate|budou_gate|middle_school|park|open_field|farm_out|hillside/.test(k))return 'school';
    if(/garden|yard|irrigation|cape_cliff|seaside_villa_out|pond/.test(k))return 'garden';
    if(/ship|deck|harbor|island|coast|freighter|submarine/.test(k))return 'port';
    if(/tower|mansion|illusion|alley|sewer/.test(k))return 'stone';
    if(/jail|cell/.test(k))return 'prison';
    if(/interior|bedroom|cafe|hotel|living|attic|parlor|studio|shop|tvnight|kitchen|library|salon|hall|nijimura_stairs|_room|trattoria|farmhouse|supermarket|empty_house|miyamoto|kawajiri_house|^kira_house$|^seaside_villa$/.test(k))return 'room';
    if(/road|crossing|highway|cairo_night|cairo_dawn|cairo_sunrise/.test(k))return 'road';
    if(/street|avenue|morioh|house|morning|angelo|rohan|corner|higashikata|town|station|gate|rail|singapore|hongkong/.test(k))return 'street';
    return null;
  }

  function plan(spec) {
    const key=Object.keys(G.D.bg).find(k=>G.D.bg[k]===spec);
    if(!key)return null;
    const chapter=key.startsWith('p6_bg_') ? key.slice(6) : null;
    const row=stoneOcean[chapter] || italy[key];
    const kind=row?.[0] || category(key);
    if(!kind)return null;
    const w=spec.w||W, end=Math.max(w-W,0);
    const floor=row?.[1] || (spec.walk?.[0] || 149)-6;
    const [left,front,right,extra]=profiles[kind];
    // 原画两端在视差下不会全部露出，按可见范围摆放，不将道具画在门或屏幕中心。
    const inset=Math.round(.18*end)+26;
    const mid=row?.[5] || [[left,inset,floor,smallHeight(left)],[right,w-inset,floor,smallHeight(right)]];
    if(!row?.[5] && end>=320)mid.push([right,Math.round(w*.43),floor,smallHeight(right)]);
    const near=[[front,12,186,24],[extra,w-13,186,26]];
    for(let x=213;x<w-110;x+=221)near.push([front,x,186,19]);
    if(kind==='cabin') {
      mid.length=0;
      if (key==='plane_cabin' || key==='cable_car') near.splice(1);
      else mid.push(['case',inset,floor,15]);
    }
    if(key==='hospital_corridor')mid.splice(0,mid.length,['files',102,135,45],['plant',536,135,39]);
    if(key==='mansion_stairs' || key==='school_stairs')mid.length=0;
    if(key==='p5_highway'||key==='p5_rome_roofs')mid.splice(0,mid.length,['rubble',24,floor,12]);
    if(key==='p5_canal_walk'||key==='p5_venice')mid.splice(0,mid.length,['mooring',inset,floor,13]);
    if(key==='redsea_island'||key==='egypt_coast'||key==='nile_bank')near[0][0]='reed';
    return {key,kind,end,floor,layerK:row?.[2],vista:row?.[3],windows:row?.[4],mid,near:foreground[chapter]||near};
  }
  function smallHeight(id) {
    if(['mooring','market','sail','scooter','cart','case','rock','bed','flowers','rubble','crate'].includes(id))return 17;
    if(['plant','chair','orange','files'].includes(id))return 35;
    return ['column','pole','palm','pier','cypress','cherry'].includes(id)?78:54;
  }
  function offsets(plan,camX,stage) {
    // 用同一个镜头原点算各层，而非逐帧累加。折返、暂停和读档后仍能精确复位。
    const half=plan.end*.5;
    let dx=camX-half;
    if (!plan.end && stage && stage===G.world?.stage && G.world.player)
      dx=clamp((G.world.player.x-160)*.11,-15,15);
    const shift=k=>Math.round(half+dx*k);
    return {far:Math.round(dx*.064),wall:plan.end?clamp(shift(plan.layerK??.07),0,plan.end):0,
      mid:shift(.64),near:shift(1.32),floor:Math.round(camX)};
  }

  function plate(g,im,p,o) {
    const back=p.floor;
    g.drawImage(im,o.wall,0,W,back,0,0,W,back);
    // 接缝选在墙脚或水岸的水平线，保留整块地面原有的透视线，行走带与判定同速。
    g.drawImage(im,o.floor,back,W,H-back,0,back,W,H-back);
    if(p.windows?.length)windowView(g,p.windows,p.vista,o.wall,o.far);
  }

  function windowView(g,windows,vista,wall,far) {
    const view=G.image('depth/'+vista);
    if(!G.ready(view))return;
    // 把窗洞作为遮罩，窗格前保留原画细线。窗外全景视角只受远景位移影响。
    g.save();
    g.beginPath();
    for(const [x,y,w,h] of windows)g.rect(x-wall,y,w,h);
    g.clip();
    g.globalAlpha*=.36;
    const top=windows[0][1]+windows[0][3]-96;
    g.drawImage(view,-80-far,top,480,102);
    g.restore();
  }

  function prop(g,entry,offset,foreground,camX) {
    const [id,x,y,h]=entry, src=G.depthFrames[id];
    if(!src)return;
    const [key,sx,sy,sw,sh]=src, im=G.image('depth/'+key);
    const w=Math.max(1,Math.round(sw*h/sh)), u=Math.round(x-offset-w/2), v=y-h;
    if(u+w<=0 || u>=W || !G.ready(im))return;
    g.save();
    if(foreground) {
      // 固定场地的前景也有轻微视差。人物靠近时淡出，不挡住脚和地面警示。
      let opacity=.94;
      for(const a of G.world?.stage?.actors||[]) {
        if(a.remove || !a.visible || a.dead || a.team==='npc')continue;
        const dx=Math.max(0,Math.abs(a.x-camX-u-w/2)-w/2);
        const dy=Math.max(0,v-(a.y-(a.z||0)),a.y-(a.z||0)-38-y);
        opacity=Math.min(opacity,.15+.79*clamp(Math.max((dx-6)/18,(dy-3)/9),0,1));
      }
      g.globalAlpha*=opacity;
    } else if (!['sail','rock','reed','gantry','grate'].includes(id)) {
      g.fillStyle='rgba(13,17,34,.24)';
      g.fillRect(u+Math.round(w*.13),y-1,Math.round(w*.75),2);
    }
    g.drawImage(im,sx,sy,sw,sh,u,v,w,h);
    g.restore();
  }

  function render(g,bg,camX,t,st,front) {
    const p=bg.depth;
    if(!p)return;
    const o=offsets(p,camX,st);
    g.save();
    g.imageSmoothingEnabled=false;
    if(front) {
      for(const item of p.near)prop(g,item,o.near,true,camX);
    } else {
      for(const item of p.mid)prop(g,item,o.mid,false,camX);
    }
    g.restore();
  }

  function draw(g,bg,camX,t,st) {
    const p=bg.depth;
    const l=bg.layers[0];
    const single=p.layerK!=null && bg.layers.length===1 && (l.type==='pano'||l.type==='wrap');
    const im=single && G.image(l.image);
    if(single && G.ready(im) && im.width===W+p.end && camX>=0 && camX<=p.end) {
      plate(g,im,p,offsets(p,camX,st));
    } else {
      for(const layer of bg.layers) {
        // 多层旧场景的近物和机关保留原始投影；只把已有的远山、天际线放到更远处。
        const far=layer.image && /\/(far\d*|sky\d*|cairo_far|outside_hills)$/.test(layer.image);
        const k=layer.k??1;
        if (far && k>.09 && !layer.key && (layer.type==='wrap'||layer.type==='pano')) {
          bg.layer(g,layer,Math.round(camX*.07/k),t,st);
        } else bg.layer(g,layer,camX,t,st);
        if(p.key==='hospital_corridor' && layer===l)
          windowView(g,[[200,28,26,26],[230,28,54,26]],'japan',camX,offsets(p,camX,st).far);
      }
    }
    render(g,bg,camX,t,st,false);
  }
  G.stageDepth={plan,offsets,draw,render,prop};
})();
