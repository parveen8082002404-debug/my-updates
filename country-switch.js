/* MEHRA country switch: one list in Configuration. Each country is its own complete program; this only chooses which one opens. */
(function(){
const CC=window.MEHRA_COUNTRY||'AE';
const LIST=[['AE','United Arab Emirates'],['IN','India'],['SA','Saudi Arabia'],['OM','Oman'],['BH','Bahrain'],['KW','Kuwait'],['QA','Qatar']];
const PRE={AE:{cur:'AED',vat:5,fyM:1},IN:{cur:'INR',vat:18,fyM:4},SA:{cur:'SAR',vat:15,fyM:1},OM:{cur:'OMR',vat:5,fyM:1},BH:{cur:'BHD',vat:10,fyM:1},KW:{cur:'KWD',vat:0,fyM:1},QA:{cur:'QAR',vat:0,fyM:1}};
const nm=c=>(LIST.find(x=>x[0]==c)||[0,c])[1];
function panel(){return '<h3>Country</h3><p class="sub">Choose the country this company works in. The whole program switches to that country\'s own tax, vouchers, reports and printing. Your records stay; each country keeps its own tax rate, currency, tax number and financial year, so switching back restores them exactly.</p>'
 +'<div class="cfgs"><div class="fg"><label class="full">Country<select id="mcsSel">'+LIST.map(x=>'<option value="'+x[0]+'"'+(x[0]==CC?' selected':'')+'>'+x[1]+'</option>').join('')+'</select></label></div></div>'
 +'<p class="m">Now using: <b>'+nm(CC)+'</b>. Please confirm tax rules with your tax adviser.</p>'}
async function sw(to,el){
 if(to==CC)return;
 if(!confirm('Switch this company to '+nm(to)+'?\n\nThe whole program changes to '+nm(to)+' rules (tax, vouchers, reports, printing) and reloads. Your records are kept, and your '+nm(CC)+' settings come back exactly as they are now if you switch back.')){el.value=CC;return}
 try{
  const s=Object.assign({},DB.settings);
  s['cty_'+CC]={cur:s.cur,vat:s.vat,fyM:s.fyM,trn:s.trn,vatLocks:s.vatLocks||[]};
  const sn=s['cty_'+to]||Object.assign({},PRE[to],{trn:'',vatLocks:[]});
  s.cur=sn.cur;s.vat=sn.vat;s.fyM=sn.fyM||1;s.trn=sn.trn||'';s.vatLocks=sn.vatLocks||[];s.country=to;
  await op('settings','set',s);
  const j=await api('/api/country',{c:to});
  if(j&&j.err){alert(j.err);el.value=CC;return}
  location.reload()
 }catch(e){alert('Could not switch country: '+e.message);el.value=CC}}
function bind(){const e=document.getElementById('mcsSel');if(e)e.onchange=()=>sw(e.value,e)}
function inject(){try{if(!(window.ME&&ME.role=='admin'))return;const nav=document.getElementById('cfgnav');if(!nav||nav.querySelector('[data-mcs]'))return;
 const b=document.createElement('button');b.type='button';b.dataset.mcs='1';b.innerHTML='<span>🌍</span>Country';
 b.onclick=()=>{nav.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');const p=document.getElementById('cfgp');if(p){p.innerHTML=panel();bind()}};
 nav.insertBefore(b,nav.children[1]||null)}catch(e){}}
new MutationObserver(inject).observe(document.body,{childList:true,subtree:true});
})();
