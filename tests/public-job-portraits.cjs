// Read-only integration check for the public standing poses used by the damage page.
'use strict';
const {jobs,resolve}=require('../job-portraits.js');
const fs=require('node:fs');
const path=require('node:path');
const {setTimeout:pause}=require('node:timers/promises');

async function verify(){
  const checked=new Set();
  const failures=[];
  for(const name of Object.keys(jobs)){
    for(const preference of ['male','female']){
      const {job,gender,src,illustration}=resolve(name,preference);
      if(illustration){
        const bytes=fs.readFileSync(path.resolve(__dirname,'..',src));
        if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'){
          throw Error(name+' expected a WebP illustration');
        }
        console.log(name,job,gender,'local illustration');
        continue;
      }
      if(checked.has(src))continue;
      checked.add(src);
      try{
        const res=await fetch(src,{signal:AbortSignal.timeout(10000)});
        if(!res.ok)throw Error('HTTP '+res.status);
        const bytes=Buffer.from(await res.arrayBuffer());
        const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
        if(bytes.toString('hex',0,8)!=='89504e470d0a1a0a'||w<15||h<30||bytes.includes('acTL')){
          throw Error('expected a single full-body PNG');
        }
        console.log(name,job,gender,w,h);
      }catch(error){
        failures.push(name+' #'+job+' '+gender+' '+(error.cause?.code||error.message));
        if(failures.length===3 && checked.size===3)break;
      }
      await pause(350);
    }
    if(failures.length===3 && checked.size===3)break;
  }
  if(failures.length)throw Error(failures.join('\n'));
}

verify().catch(error=>{console.error(error.message);process.exitCode=1;});
