// 导入已确认的站姿和肖像，场景按三条等高全景导出。先准备主稿，再由 pose_sheets 绘制各关节。
import {execFileSync} from 'node:child_process';
import {mkdirSync, copyFileSync, writeFileSync, readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../../../',import.meta.url)));
const root='art/episodes/campaign/',mode=process.argv[2];
const groups={allies:['dio','will','speed','caesar','lisa'],sent:['knight','brute','stone','fire','wind','emperor'],
  west:['ringo','scarf','magnet','eleven'],road:['diego','sand','hot','valentine']};
const cmd=(...a)=>execFileSync('magick',a,{maxBuffer:20<<20});
const path=(file)=>root+file+'.png';
const size=f=>String(cmd('identify','-format','%w %h',f)).split(' ').map(Number);
// 以透明竖缝分割，天平偏差由实际列覆盖率修正。
function split(file,actors,front){
  const [w,h]=size(file),a=cmd(file,'-alpha','extract','-depth','8','gray:-');
  const count=actors.length,cut=[0];
  for(let i=1;i<count;i++){
    let best=Infinity,x=0;
    for(let k=Math.round((i-.37)*w/count);k<=(i+.37)*w/count;k++){
      let score=Math.abs(k-i*w/count);
      for(let y=0;y<h;y++)if(a[y*w+k]>=128)score+=w;
      if(score<best){best=score;x=k;}
    }
    cut.push(x);
    if(best>=w)console.warn(file,'第'+i+'处有交叠',x);
  }
  cut.push(w);
  actors.forEach((id,i)=>{
    const crop=[file,'-crop',(cut[i+1]-cut[i])+'x'+h+'+'+cut[i]+'+0','+repage','-channel','A','-threshold','50%','+channel','-trim','+repage'];
    if(front)cmd(...crop,'-filter','point','-resize','62x62','-gravity','center','-background','none','-extent','64x64','-strip',path('face/'+id));
    else cmd(...crop,'-strip',path('source/'+id));
  });
}
const road='第七部/游戏/assets/continental/';
if(mode==='cels'){
  mkdirSync(root+'face',{recursive:true});
  for(const [group,ids] of Object.entries(groups))for(const front of [false,true]){
    const file=path(group+(front?'Front':'Q'));
    if(existsSync(file))split(file,ids,front);
  }
  execFileSync('node',['tools/dev/full/export_episode_cels.mjs',root+'source',root+'idle'],{stdio:'inherit'});
  for(const id of groups.road)copyFileSync(road+id+'.png',path('idle/'+id));
}
for(const [part,prefix,ids] of [
  ['第一部','pb','dio will speed knight brute'],['第二部','bt','scarf stone caesar lisa wind fire emperor'],
  ['第七部','sbr','ringo magnet eleven diego sand hot valentine']]){
  const dir=part+'/游戏/',assets=dir+'assets/campaign/';
  if(mode==='scenes'&&prefix!=='sbr'){
    mkdirSync(assets,{recursive:true});
    for(let i=0;i<9;i++){
      const file=path(prefix+'ABC'[Math.floor(i/3)]),[w,h]=size(file);
      cmd(file,'-crop',w+'x'+(h/3-8)+'+0+'+(h/3*(i%3)+4),'+repage','-filter','Box','-resize','480x180!','-strip',assets+(i+2)+'.png');
    }
  }
  if(mode!=='pack')continue;
  const art={},add=(key,f)=>art[key]='data:image/png;base64,'+readFileSync(f).toString('base64');
  if(prefix!=='sbr')for(let i=2;i<=10;i++)add('bg'+i,assets+i+'.png');
  for(const id of ids.split(' ')){
    add(id,path('motion/'+id));add('face/'+id,path('face/'+id));
  }
  writeFileSync(dir+'data/campaign-art.js','// 由 build_campaign.mjs pack 生成\nwindow.EPISODE_ART='+JSON.stringify(art)+';\n');
}
