// 本地双击 HTML 时，战斗特效需要安全读取背景像素。为主线与切磋内嵌十张全景图。
import {readFileSync,writeFileSync} from 'node:fs';
const game=new URL('../../../第七部/游戏/',import.meta.url);
const maps={};
for(const id of ['beach','mesa','alpine','forest','river','snow','train','light','bridge','port']){
  maps[id]='data:image/png;base64,'+readFileSync(new URL('assets/continental/'+id+'.png',game)).toString('base64');
}
writeFileSync(new URL('data/continental-duels.js',game),'// 由 pack_continental.mjs 生成\nwindow.SBR_DUEL_SCENES='+JSON.stringify(maps)+';\n');
