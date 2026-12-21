// Online update: downloads signed program files only. Data files are never touched.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const DIR=__dirname,OK=/^[\w-]+\.(js|html|png|ico)$/;
const read=f=>{try{return fs.readFileSync(path.join(DIR,f),'utf8').trim()}catch(e){return ''}};
const newer=(a,b)=>a.localeCompare(b,undefined,{numeric:true})>0;
async function get(url){const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('Download failed ('+r.status+')');return Buffer.from(await r.arrayBuffer())}
async function update(app,install){
 const base=read('update-url.txt').replace(/\/*$/,'/'),key=read('update-key.pem');
 if(!/^(https:|http:\/\/localhost)/.test(base)||!key)throw Error('Update is not set up (update-url.txt / update-key.pem)');
 const raw=await get(base+'manifest.json'),sig=await get(base+'manifest.sig');
 if(!crypto.verify(null,raw,key,sig))throw Error('Update signature is not valid. Nothing was changed.');
 const m=JSON.parse(raw),cur=read('version.txt')||'1.0';
 if(m.app!==app)throw Error('This update is for a different program');
 if(!newer(m.version,cur))return{current:cur};
 if(!install)return{current:cur,latest:m.version,notes:m.notes||''};
 const got=[];
 for(const[n,h]of Object.entries(m.files)){
  if(!OK.test(n))throw Error('File not allowed: '+n);
  const d=await get(base+n);
  if(crypto.createHash('sha256').update(d).digest('hex')!==h)throw Error('Damaged download: '+n+'. Nothing was changed.');
  got.push([n,d])}
 const bak=path.join(DIR,'update-backup',cur);fs.mkdirSync(bak,{recursive:true});
 for(const[n]of got)if(fs.existsSync(path.join(DIR,n)))fs.copyFileSync(path.join(DIR,n),path.join(bak,n));
 for(const[n,d]of got)fs.writeFileSync(path.join(DIR,n),d);
 fs.writeFileSync(path.join(DIR,'version.txt'),m.version);
 return{current:m.version,done:true}}
module.exports={update};
