const fs=require('fs'),path=require('path'),crypto=require('crypto');
const f=n=>path.join(__dirname,n);
if(fs.existsSync(f('private-key.pem'))){console.log('A key already exists here. Nothing was changed.');process.exit(0)}
const k=crypto.generateKeyPairSync('ed25519');
fs.writeFileSync(f('private-key.pem'),k.privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx'});
fs.writeFileSync(f('update-key.pem'),k.publicKey.export({type:'spki',format:'pem'}));
console.log('DONE.\n  private-key.pem = SECRET. Never send it.\n  update-key.pem  = public. Send only this one in the chat.');
