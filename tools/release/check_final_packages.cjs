// 在隔离上下文移除新 API，验证平台兼容垫片实际补齐，而非只检查源码字样。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2];
const parts=(process.argv[3]||'3,4,5').split(',');
(async()=>{
  const results=[];
  for(const name of fs.readdirSync(root).filter(n=>/^p[345]-(233|xhs)$/.test(n)&&parts.includes(n[1]))){
    const directory=path.join(root,name);
    let count=0;
    const visit=folder=>{for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
      const file=path.join(folder,entry.name);
      if(entry.isDirectory())visit(file);
      else if(entry.name.endsWith('.js')){new vm.Script(fs.readFileSync(file,'utf8'),{filename:file});count++;}
    }};
    visit(directory);
    const context=vm.createContext({});
    vm.runInContext('globalThis.window=globalThis;Array.prototype.at=undefined;Promise.allSettled=undefined;',context);
    vm.runInContext(fs.readFileSync(path.join(directory,'polyfill.js'),'utf8'),context);
    assert.equal(vm.runInContext('[3,8].at(-1)',context),8);
    assert.equal(vm.runInContext('[3,8].at(2)',context),undefined);
    const settled=await vm.runInContext('Promise.allSettled([4,Promise.reject("test")])',context);
    assert.deepEqual(JSON.parse(JSON.stringify(settled)),[{status:'fulfilled',value:4},{status:'rejected',reason:'test'}]);
    results.push({name,scripts:count,polyfill:true});
  }
  assert.equal(results.length,parts.length*2);
  fs.writeFileSync(path.join(root,'syntax-polyfill.json'),JSON.stringify({ok:true,results},null,2));
  console.log(JSON.stringify(results));
})().catch(error=>{console.error(error);process.exitCode=1;});
