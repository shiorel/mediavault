// GitHub'a günlük yedek ve cihazlar arası eşitleme. Veri yalnızca GİZLİ bir depoya gider; token bu tarayıcıda saklanır.
(() => {
'use strict';
const KEY = 'mv-gh-backup';
const API = 'https://api.github.com';
const CHECK_EVERY = 30 * 60 * 1000;
const call = (fn, ...args) => window.MediaVault.call(fn, ...args);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let busy = false, warned = false, panel = null;

function load(){try{const c=JSON.parse(localStorage.getItem(KEY));return c&&c.token&&c.repo?c:null;}catch{return null;}}
function store(c){localStorage.setItem(KEY,JSON.stringify(c));}
function update(patch){const c=load();if(c)store({...c,...patch});}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function slug(name){return String(name||'').toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,30);}
const fileFor = device => 'yedek-' + device + '.json';
function toast(message,type=''){const region=document.querySelector('#toast-region');if(!region)return;const el=document.createElement('div');el.className='toast '+type;el.textContent=message;region.appendChild(el);setTimeout(()=>el.remove(),7000);}

async function api(cfg,path,{method='GET',body,raw=false,allow404=false}={}){
  let res;
  try{res=await fetch(API+'/repos/'+cfg.repo+path,{method,cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+cfg.token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json'},body:body?JSON.stringify(body):undefined});}
  catch{throw new Error('GitHub’a bağlanılamadı. İnternet bağlantını kontrol et.');}
  if(res.status===404&&allow404)return null;
  if(!res.ok){
    const error=new Error(res.status===401?'GitHub tokenı geçersiz ya da süresi dolmuş.':res.status===403?'GitHub izin vermedi. Tokenda bu depo için “Contents: Read and write” izni olmalı.':res.status===404?'Depo bulunamadı. Adını ve tokenın bu depoya erişimini kontrol et.':'GitHub hatası ('+res.status+').');
    error.status=res.status;throw error;
  }
  return raw?res.text():res.json();
}
async function requirePrivate(cfg){
  const repo=await api(cfg,'');
  if(repo.private!==true)throw new Error('Bu depo herkese açık. Notların görünmesin diye yedek yalnızca gizli (Private) depoya gönderilir.');
}
function toBase64(text){const bytes=new TextEncoder().encode(text);let bin='';for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(bin);}
const countOf = text => {try{const d=JSON.parse(text);return (Array.isArray(d)?d:d.items||[]).length;}catch{return 0;}};

// auto: kullanıcıya soru sormaz; riskli bir üzerine yazma varsa hiç yazmaz.
async function upload(cfg,auto){
  await requirePrivate(cfg);
  const content=(await call('createLocalBackup')).content, local=countOf(content), path='/contents/'+fileFor(cfg.device);
  const meta=await api(cfg,path,{allow404:true});
  const remote=meta?countOf(await api(cfg,path,{raw:true})):0;
  if(!local&&!remote)return {skipped:'Yedeklenecek kayıt henüz yok.'};
  if(!local||(remote>=5&&local<remote/2)){
    const text='Bu cihazda '+local+' kayıt var, GitHub’daki yedekte '+remote+'.';
    if(auto)throw new Error(text+' Yedeğin üzerine yazılmadı. İçe / Dışa Aktar’dan geri yükle ya da “Şimdi yedekle” ile onayla.');
    if(!confirm(text+' Yine de üzerine yazılsın mı?'))return {skipped:'Yedek değiştirilmedi.'};
  }
  const body={message:'Yedek '+today()+' · '+local+' kayıt ('+cfg.device+')',content:toBase64(content)};
  if(meta)body.sha=meta.sha;
  await api(cfg,path,{method:'PUT',body});
  return {count:local};
}

async function backup({auto=false}={}){
  const cfg=load();
  if(!cfg||busy||(auto&&cfg.lastDate===today()))return;
  busy=true;paint();
  const run=async()=>{
    // Başka bir sekme bu sırada yedeklemiş olabilir.
    const fresh=load();if(!fresh||(auto&&fresh.lastDate===today()))return;
    const out=await upload(fresh,auto);
    if(out.skipped){update({lastError:''});if(!auto)toast(out.skipped);return;}
    update({lastDate:today(),lastAt:new Date().toISOString(),lastCount:out.count,lastError:''});
    toast('GitHub’a yedek alındı · '+out.count+' kayıt','success');warned=false;
  };
  try{
    if(navigator.locks)await navigator.locks.request(KEY,run);else await run();
  }catch(e){
    update({lastError:e.message});
    if(!auto||!warned){toast('GitHub yedeği: '+e.message,'error');warned=true;}
  }finally{busy=false;paint();}
}

async function connect(repoInput,token,deviceInput){
  const repo=String(repoInput||'').trim().replace(/^https?:\/\/github\.com\//i,'').replace(/(\.git)?\/*$/,'');
  token=String(token||'').trim();const device=slug(deviceInput);
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw new Error('Depoyu “kullanıcı/depo” biçiminde yaz.');
  if(token.length<20)throw new Error('GitHub tokenının tamamını yapıştır.');
  if(!device)throw new Error('Cihaza bir ad ver (ör. bilgisayar, telefon).');
  const cfg={repo,token,device};
  await requirePrivate(cfg);
  await call('syncReset');
  store(cfg);warned=false;
  await backup({auto:true});
}

async function listDevices(cfg){
  const rows=await api(cfg,'/contents/',{allow404:true})||[];
  return rows.map(r=>(/^yedek-(.+)\.json$/.exec(r.name)||[])[1]).filter(Boolean);
}
async function listVersions(cfg,device){
  try{return (await api(cfg,'/commits?per_page=60&path='+encodeURIComponent(fileFor(device)))).map(c=>({sha:c.sha,date:c.commit.committer.date,message:c.commit.message}));}
  catch(e){if(e.status===409)return [];throw e;}
}
async function restore(device,sha){
  const cfg=load();if(!cfg)return;
  const text=await api(cfg,'/contents/'+fileFor(device)+'?ref='+encodeURIComponent(sha),{raw:true});
  if(!confirm('Yedekteki '+countOf(text)+' kayıt arşivine eklenecek. Aynı kayıtlar yedekteki haliyle değiştirilecek. Devam edilsin mi?'))return;
  const out=await call('restoreJsonBackup',text);
  if(window.mvRefresh)await window.mvRefresh();
  toast('Geri yüklendi · '+out.added+' yeni, '+out.updated+' güncellendi','success');
}

// ---- Cihazlar arası eşitleme ----
const SYNC_PATH='/contents/esitleme.json', SYNC_EVERY=2*60*1000;
let syncing=false, again=false, forceNext=false, syncWarned=false, timer=null;
// Kullanıcı bir şeyin ortasındaysa ekranı altından değiştirme.
function userBusy(){
  if(document.querySelector('#modal-root .modal, #recommend-result .media-card, .mv-check input:checked'))return true;
  const el=document.activeElement;return !!(el&&el.closest&&el.closest('#content')&&/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName));
}
function later(ms=5000){clearTimeout(timer);timer=setTimeout(()=>sync(),ms);}
async function syncOnce(force){
  for(let attempt=0;attempt<3;attempt++){
    const cfg=load();if(!cfg||!cfg.sync)return;
    await requirePrivate(cfg);
    const meta=await api(cfg,SYNC_PATH,{allow404:true});
    const needsPull=!meta||meta.sha!==cfg.syncSha;
    if(!needsPull&&!cfg.dirty&&!force){update({syncAt:new Date().toISOString(),syncError:''});return;}
    if(needsPull&&meta&&!force&&userBusy()){later(20000);return;}
    const text=meta?await api(cfg,SYNC_PATH,{raw:true}):null;
    update({dirty:false});
    try{
      const out=await call('syncMerge',text,cfg.repo,force);
      let sha=meta?meta.sha:'';
      if(out.remoteChanged){
        const body={message:'Eşitleme ('+cfg.device+')',content:toBase64(out.payload)};
        if(meta)body.sha=meta.sha;
        try{const saved=await api(cfg,SYNC_PATH,{method:'PUT',body});sha=(saved&&saved.content&&saved.content.sha)||'';}
        catch(e){if(out.localChanged&&window.mvRefresh)await window.mvRefresh();if(e.status===409||e.status===422){update({dirty:true});continue;}throw e;}
      }
      await call('syncCommit',out.payload,cfg.repo);
      update({syncSha:sha,syncAt:new Date().toISOString(),syncError:''});syncWarned=false;
      if(out.localChanged&&window.mvRefresh){await window.mvRefresh();toast('Eşitlendi · arşiv güncellendi','success');}
      return;
    }catch(e){update({dirty:true});throw e;}
  }
  throw new Error('Başka bir cihaz aynı anda yazıyor. Birazdan tekrar denenecek.');
}
async function sync({force=false,manual=false}={}){
  const cfg=load();if(!cfg||!cfg.sync)return;
  if(syncing){again=true;if(force)forceNext=true;return;}
  force=force||forceNext;forceNext=false;
  syncing=true;if(manual)paint();
  try{
    const run=()=>syncOnce(force);
    if(navigator.locks)await navigator.locks.request(KEY+'-sync',run);else await run();
  }catch(e){
    const guard=e.message.startsWith('SYNC_GUARD:'),message=e.message.replace('SYNC_GUARD:','');
    update({syncError:message,syncGuard:guard});
    if(manual||!syncWarned){toast('Eşitleme: '+message,'error');syncWarned=true;}
  }finally{
    syncing=false;
    const c=load();if(c&&!c.syncError)update({syncGuard:false});
    // Yazı yazılırken paneli yeniden çizme.
    const list=panel&&panel.querySelector('#gh-restore');
    if(manual||(!userBusy()&&(!list||list.hidden)))paint();
    if(again){again=false;later(1000);}
  }
}
async function enableSync(){
  if(!confirm('Bu cihazdaki kayıtlar, eşitlemeyi açtığın diğer cihazların kayıtlarıyla birleştirilecek. Sonrasında ekleme, düzenleme ve silmeler hepsine yansır. Açılsın mı?'))return;
  // Birleştirmeden önce bu cihazın yedeğini al.
  update({lastDate:''});await backup({auto:true});
  await call('syncReset');
  update({sync:true,syncSha:'',dirty:true,syncError:''});
  await sync({manual:true});
}
async function disableSync(){update({sync:false,syncSha:'',syncError:'',syncGuard:false});await call('syncReset');paint();}
function syncHtml(cfg){
  if(!cfg.sync)return `<div class="gh-sync"><h3>Cihazlar arası eşitleme</h3><p class="hint">Kapalı. Açarsan bu cihazdaki ekleme, düzenleme ve silmeler aynı depoya bağlı diğer cihazlara da yansır.</p><button class="btn btn-primary" id="gh-sync-on">Eşitlemeyi aç</button></div>`;
  return `<div class="gh-sync"><h3>Cihazlar arası eşitleme</h3><p class="hint">${syncing?'Eşitleniyor…':cfg.syncAt?'Açık · son eşitleme: '+esc(new Date(cfg.syncAt).toLocaleString('tr-TR')):'Açık · henüz eşitlenmedi.'}${cfg.syncError?'<br><span class="gh-error">'+esc(cfg.syncError)+'</span>':''}</p><div class="action-row"><button class="btn btn-primary" id="gh-sync-now">Şimdi eşitle</button>${cfg.syncGuard?'<button class="btn" id="gh-sync-force">Yine de eşitle</button>':''}<button class="btn btn-ghost" id="gh-sync-off">Eşitlemeyi kapat</button></div></div>`;
}
function bindSync(){
  const on=(id,fn)=>{const el=panel.querySelector(id);if(el)el.onclick=async()=>{el.disabled=true;try{await fn();}catch(e){toast(e.message,'error');}finally{el.disabled=false;}};};
  on('#gh-sync-on',enableSync);on('#gh-sync-off',disableSync);
  on('#gh-sync-now',()=>sync({manual:true}));
  on('#gh-sync-force',async()=>{if(confirm('Silmeler eşitlenecek. Emin misin? (Eski hal deponun geçmişinde kalır.)'))await sync({force:true,manual:true});});
}

function paint(){
  if(!panel||!panel.isConnected)return;
  const cfg=load();
  if(!cfg){
    panel.innerHTML=`<h2>GitHub’a günlük yedek</h2><p>Arşivin, senin <b>gizli</b> GitHub deponda her gün otomatik yedeklensin. Site kapalıyken yedek alınamaz; o gün siteyi ilk açtığında alınır.</p>
    <ol class="gh-steps"><li><a href="https://github.com/new" target="_blank" rel="noopener">Yeni depo oluştur</a>: adı <b>mediavault-yedek</b>, görünürlük <b>Private</b>.</li>
    <li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Fine-grained token oluştur</a>: “Only select repositories” → yalnızca bu depo; “Contents” izni → <b>Read and write</b>.</li>
    <li>Depo adını ve tokenı aşağıya yaz.</li></ol>
    <form id="gh-form" class="gh-form"><input class="field" name="repo" placeholder="kullanici/mediavault-yedek" autocapitalize="none" spellcheck="false" aria-label="Depo"><input class="field" name="token" type="password" placeholder="github_pat_…" autocomplete="off" aria-label="GitHub tokenı"><input class="field" name="device" value="${matchMedia('(pointer:coarse)').matches?'telefon':'bilgisayar'}" aria-label="Cihaz adı"><button class="btn btn-primary" type="submit">Bağla</button></form>`;
    panel.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target,btn=f.querySelector('button');btn.disabled=true;try{await connect(f.elements.repo.value,f.elements.token.value,f.elements.device.value);paint();}catch(err){toast(err.message,'error');btn.disabled=false;}};
    return;
  }
  panel.innerHTML=`<h2>GitHub’a günlük yedek</h2><p><b>${esc(cfg.repo)}</b> · ${esc(fileFor(cfg.device))}</p>
  <p class="hint" id="gh-status">${busy?'Yedekleniyor…':cfg.lastAt?'Son yedek: '+esc(new Date(cfg.lastAt).toLocaleString('tr-TR'))+' · '+Number(cfg.lastCount||0)+' kayıt':'Henüz yedek alınmadı.'}${cfg.lastError?'<br><span class="gh-error">'+esc(cfg.lastError)+'</span>':''}</p>
  <div class="action-row"><button class="btn btn-primary" id="gh-now"${busy?' disabled':''}>Şimdi yedekle</button><button class="btn" id="gh-list">GitHub’dan geri yükle</button><button class="btn btn-ghost" id="gh-off">Bağlantıyı kaldır</button></div><div id="gh-restore" class="gh-form" hidden></div>${syncHtml(cfg)}`;
  bindSync();
  panel.querySelector('#gh-now').onclick=()=>backup();
  panel.querySelector('#gh-off').onclick=()=>{if(confirm('Bu tarayıcıdaki GitHub bağlantısı ve token silinsin mi? Depodaki yedekler kalır.')){localStorage.removeItem(KEY);call('syncReset');paint();}};
  panel.querySelector('#gh-list').onclick=showRestore;
}

async function showRestore(){
  const cfg=load(),box=panel.querySelector('#gh-restore');
  box.hidden=false;box.innerHTML='<p class="hint">Yedekler getiriliyor…</p>';
  try{
    const devices=await listDevices(cfg);
    if(!devices.length){box.innerHTML='<p class="hint">Depoda henüz yedek yok.</p>';return;}
    box.innerHTML=`<select id="gh-device" aria-label="Hangi cihazın yedeği">${devices.map(d=>`<option value="${esc(d)}"${d===cfg.device?' selected':''}>${esc(d)}</option>`).join('')}</select><select id="gh-version" aria-label="Hangi günün yedeği"></select><button class="btn" id="gh-apply">Geri yükle</button>`;
    const device=box.querySelector('#gh-device'),version=box.querySelector('#gh-version'),apply=box.querySelector('#gh-apply');
    const fill=async()=>{apply.disabled=true;const chosen=device.value,rows=await listVersions(cfg,chosen);if(device.value!==chosen)return;version.innerHTML=rows.map(r=>`<option value="${esc(r.sha)}">${esc(new Date(r.date).toLocaleString('tr-TR'))} · ${esc((/· (\d+ kayıt)/.exec(r.message)||[])[1]||'')}</option>`).join('');apply.disabled=!rows.length;};
    device.onchange=()=>fill().catch(e=>toast(e.message,'error'));
    apply.onclick=async()=>{apply.disabled=true;try{await restore(device.value,version.value);}catch(e){toast(e.message,'error');}finally{apply.disabled=false;}};
    await fill();
  }catch(e){box.innerHTML='<p class="hint gh-error">'+esc(e.message)+'</p>';}
}

window.MVBackup=Object.freeze({mount(el){panel=el;paint();},backup,sync});
// Bir şey değişince birkaç saniye sonra gönder; açılışta, ekrana dönünce ve aralıklarla çek.
window.addEventListener('mv-changed',()=>{const c=load();if(c&&c.sync){update({dirty:true});later();}});
setTimeout(()=>sync(),1500);
setInterval(()=>{if(!document.hidden&&navigator.onLine!==false)sync();},SYNC_EVERY);
document.addEventListener('visibilitychange',()=>{const c=load();if(!document.hidden||(c&&c.dirty))sync();});
window.addEventListener('online',()=>sync());
const tick=()=>{if(!document.hidden&&navigator.onLine!==false)backup({auto:true});};
setTimeout(tick,3000);
setInterval(tick,CHECK_EVERY);
document.addEventListener('visibilitychange',tick);
window.addEventListener('online',tick);
})();
