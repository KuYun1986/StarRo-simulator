'use strict';
const {entries}=require('../damage-point-buffs.js');
const {setTimeout:pause}=require('node:timers/promises');
async function check(){
  for(const {name,skillId} of entries){
    if(!skillId)continue;
    const url='https://static.divine-pride.net/images/skill/'+skillId+'.png';
    try{
      const result=await fetch(url,{signal:AbortSignal.timeout(8000)});
      const data=Buffer.from(await result.arrayBuffer());
      if(!result.ok || data.toString('hex',0,8)!=='89504e470d0a1a0a' ||
        Math.min(data.readUInt32BE(16),data.readUInt32BE(20))<16)throw Error('Invalid icon, HTTP '+result.status);
      console.log(name,skillId,data.length);
    }catch(error){
      console.error(name,skillId,error.message);
      process.exitCode=1;
    }
    await pause(350);
  }
}
check();
