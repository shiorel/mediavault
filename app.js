
(() => {
'use strict';
const TYPES = {anime:'Anime',manga:'Manga',manhwa:'Manhwa / Webtoon',novel:'Light Novel',book:'Kitap',movie:'Film',series:'Dizi',kdrama:'K-Drama'};
const ICONS = {anime:'◉',manga:'◫',manhwa:'▮',novel:'◰',book:'▤',movie:'▶',series:'▣',kdrama:'◇'};
const TYPE_SVG = {anime:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z"/></svg>',manga:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C10 4.500 7 4 3 4.500V19c4-.5 7 0 9 1.500 2-1.5 5-2 9-1.500V4.500C17 4 14 4.500 12 6zM12 6v14.500"/></svg>',manhwa:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',novel:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h8M8 11h6"/></svg>',book:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4a2 2 0 0 1 2-2h12v16H7a2 2 0 0 0-2 2zM5 20a2 2 0 0 0 2 2h12v-4"/></svg>',movie:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9l-.6-3.200L19.800 2.600l.7 3.400zM8 4.800l3 3.200M13.500 3.800l3 3.200"/></svg>',series:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 3l4 4 4-4"/></svg>',kdrama:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.500 7.200L4 21l1.800-5.500A8 8 0 1 1 21 12z"/><path d="M13 15.500s-3.500-2-3.500-4.500a1.900 1.900 0 0 1 3.500-1 1.900 1.900 0 0 1 3.500 1c0 2.500-3.500 4.500-3.500 4.500z"/></svg>'};
const STATUSES = {planned:'Planlandı',in_progress:'Devam Ediyor',completed:'Tamamlandı',on_hold:'Beklemede',dropped:'Bırakıldı'};
const state = {items:[],stats:{},config:{},view:'dashboard',type:'',query:'',status:'',genre:'',tag:'',scoreFilter:'',year:'',favOnly:false,sort:'updated',layout:localStorage.getItem('mv-layout')||'grid',calendar:[],selected:new Set()};
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = value => String(value == null ? '' : value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const attr = esc;
const safeUrl = value => {try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}};

function server(fn, ...args) { return window.MediaVault.call(fn, ...args); }

// Arşivde "Dizi" altında kalan Çin dizilerini K-Drama'ya taşı.
let movingDramas=false;
async function moveChineseDramas(){
const pending=state.items.some(x=>{if(x.type!=='series')return false;const m=parseMeta(x);return !m.originChecked&&(m.language||m.originalLanguage||m.originCountry||(x.source==='tmdb'&&state.config.tmdbConfigured));});
if(!pending||movingDramas)return;
movingDramas=true;
try{
let moved=0;
for(let round=0;round<40;round++){const out=await server('moveChineseDramas');moved+=out.moved;if(!out.remaining)break;}
if(moved){await refresh();toast(moved+' Çin dizisi K-Drama’ya taşındı.','success');}
}catch(e){}finally{movingDramas=false;}
}
// Geri yükleme ya da eşitlemeyle gelen kayıtlar da taşınsın.
document.addEventListener('mv-items',()=>setTimeout(moveChineseDramas,0));
async function init() {
bindShell();
try {
const data = await server('getBootstrapData');
state.items = data.items || []; state.stats = data.stats || {}; state.config = data.config || {};
$('#user-email').textContent = state.config.userEmail || 'Bu tarayıcıda kayıtlı';
$('#user-avatar').textContent = (state.config.userEmail || 'S').charAt(0).toUpperCase();
updateCounts(); render();
moveChineseDramas();
} catch (err) { showFatal(err); }
}

function bindShell() {
$('#menu-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
$('#scrim').addEventListener('click', closeMenu);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const searchOverlay = $('.modal-backdrop[data-search-overlay]');
    if (searchOverlay) { searchOverlay.remove(); return; }
    if ($('#modal-root .modal-backdrop')) { closeModal(); return; }
    closeMenu();
  } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (!['INPUT','TEXTAREA','SELECT'].includes(tag) && !$('#modal-root .modal-backdrop')) {
      e.preventDefault();
      $('#global-search').focus();
    }
  }
});
$('#tabbar').addEventListener('click', handleTabClick);
$('#add-btn').addEventListener('click', () => openEditor());
$('#global-search').addEventListener('input', e => { state.query=e.target.value; if(state.view==='dashboard') {state.view='library';state.type='';} render(); });
$('#sidebar').addEventListener('click', e => {
const btn=e.target.closest('.nav-item'); if(!btn)return;
$$('#sidebar .nav-item').forEach(x=>x.classList.remove('active')); btn.classList.add('active');
state.type=btn.dataset.type||''; state.view=btn.dataset.view||(state.type?'library':'dashboard'); state.status=''; state.genre=''; state.tag=''; state.scoreFilter=''; state.year=''; state.favOnly=false; state.selected.clear();
closeMenu(); syncNav(); window.scrollTo(0,0); if(state.view==='calendar'){server('getCalendarData',120).then(x=>{state.calendar=x||[];render()}).catch(err=>toast(err.message,'error'));} else render();
});
$('#content').addEventListener('click', handleContentClick);
$('#content').addEventListener('error', e => {
  const img = e.target;
  if (img.tagName !== 'IMG') return;
  if (img.dataset.fallbackIcon) {
    const d = document.createElement('div');
    d.className = 'poster-fallback';
    d.textContent = img.dataset.fallbackIcon;
    img.replaceWith(d);
  } else if (img.dataset.removeOnError) {
    img.remove();
  }
}, true);
}

function handleContentClick(e) {
const inc=e.target.closest('[data-inc-id]');
if(inc){e.stopPropagation();quickIncrement(inc.dataset.incId,inc);return;}
const check=e.target.closest('.mv-check');
if(check){e.stopPropagation();return;}
const action=e.target.closest('[data-action]');
if(action){
const a=action.dataset.action;
if(a==='recommend'){$('#sidebar [data-view="recommend"]').click();}
if(a==='open-type'){state.view='library';state.type=action.dataset.type;state.status='';state.genre='';state.tag='';state.scoreFilter='';state.year='';state.favOnly=false;state.selected.clear();activateTypeNav(state.type);render();}
if(a==='add')openEditor(null,action.dataset.type);
if(a==='layout'){state.layout=action.dataset.layout;localStorage.setItem('mv-layout',state.layout);renderLibrary();}
if(a==='export')doExport(action.dataset.format);
if(a==='backup')doBackup();
if(a==='calendar'){state.view='calendar';render();}
if(a==='refresh-schedule')refreshSchedule();
if(a==='reminder')toggleReminder(action.dataset.id,action.dataset.kind,action.dataset.enabled!=='true');
if(a==='import-mal')pickFile('mal');
if(a==='enrich-covers')enrichCovers();
if(a==='restore-json')pickFile('json');
if(a==='save-token')saveToken();
if(a==='remove-token')removeToken();
if(a==='reload')location.reload();
return;
}
const card=e.target.closest('[data-item-id]'); if(card) openDetail(card.dataset.itemId);
}

async function quickIncrement(id, btn){
const item=state.items.find(x=>x.id===id); if(!item)return;
btn.disabled=true;
const next=(Number(item.progress)||0)+1;
const total=Number(item.totalProgress)||0;
const patch={...item,progress:total?Math.min(total,next):next};
if(total&&next>=total&&item.status==='in_progress')patch.status='completed';
try{
await server('saveItem',patch);
await refresh();
toast(patch.status==='completed'?'Tamamlandı olarak işaretlendi!':`${item.title}: ${patch.progress}${total?'/'+total:''}`,'success');
}catch(err){btn.disabled=false;toast(err.message,'error');}
}

function closeMenu(){$('#sidebar').classList.remove('open');}
function handleTabClick(e){
const btn=e.target.closest('[data-tab]'); if(!btn)return; const tab=btn.dataset.tab;
if(tab==='menu'){$('#sidebar').classList.toggle('open');return;}
closeMenu();
if(tab==='add'){openEditor();return;}
if(tab==='library'){state.view='library';state.type='';state.status='';state.genre='';state.tag='';state.scoreFilter='';state.year='';state.favOnly=false;state.selected.clear();render();window.scrollTo(0,0);return;}
$('#sidebar [data-view="'+tab+'"]').click();
}
// Kenar menüsü ve alt çubuk her zaman açık olan ekranı göstersin.
function syncNav(){
$$('#sidebar .nav-item').forEach(x=>x.classList.toggle('active',state.view==='library'?!!state.type&&x.dataset.type===state.type:x.dataset.view===state.view));
const tab=['dashboard','library','recommend'].includes(state.view)?state.view:'menu';
$$('#tabbar [data-tab]').forEach(x=>{const on=x.dataset.tab===tab;x.classList.toggle('active',on);if(on&&tab!=='menu')x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
}
function activateTypeNav(type){$$('#sidebar .nav-item').forEach(x=>x.classList.toggle('active',x.dataset.type===type));}
function render(){
syncNav();
if(state.view==='dashboard')renderDashboard();
else if(state.view==='library'||state.view==='favorites')renderLibrary();
else if(state.view==='calendar')renderCalendar();
else if(state.view==='import')renderImport();
else if(state.view==='settings')renderSettings();
else if(state.view==='statistics')renderStatistics();
else if(state.view==='year')renderYear();
else if(state.view==='activity')renderActivity();
else if(state.view==='recommend')renderRecommend();
}

function renderDashboard(){
const s=state.stats, max=Math.max(1,...Object.values(s.byType||{}));
const recent=[...state.items].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0,6);
const active=[...state.items].filter(x=>x.status==='in_progress').sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0,6);
$('#content').innerHTML=`
<section class="hero"><div><span class="eyebrow">KİŞİSEL MEDYA ARŞİVİ</span><h1>Tekrar hoş geldin.</h1><p>İzlediğin, okuduğun ve keşfetmek istediğin her şey tek bir özel koleksiyonda.</p><div class="action-row hero-actions"><button class="btn btn-primary" data-action="recommend">Ne izlesem?</button><button class="btn" data-action="add">İçerik ekle</button></div></div>${heroArt()}</section>
<div class="stats-grid">
${statCard('Toplam içerik',s.total||0,'Tüm koleksiyon')}${statCard('Tamamlanan',s.completed||0,'Bitirilen içerik')}${statCard('Ortalama puan',s.averageScore||'—','10 üzerinden')}${statCard('Favoriler',s.favorites||0,'Özel seçimlerin')}
</div>
${active.length?`<div class="section-head"><h2>Kaldığın yerden devam et</h2></div><div class="continue-grid">${active.map(x=>{const pct=x.totalProgress?Math.min(100,(Number(x.progress)||0)/Number(x.totalProgress)*100):0;return `<article class="continue-card" data-item-id="${attr(x.id)}">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-icon="${ICONS[x.type]||'◆'}">`:`<div class="mini-poster poster-fallback">${ICONS[x.type]||'◆'}</div>`}<div class="continue-info"><strong>${esc(x.title)}</strong><small>${TYPES[x.type]} · ${Number(x.progress)||0}${x.totalProgress?' / '+x.totalProgress:''}</small>${x.totalProgress?`<div class="progress-bar"><i style="width:${pct}%"></i></div>`:''}</div>${x.type!=='movie'?`<button type="button" class="quick-inc-btn" data-inc-id="${attr(x.id)}" aria-label="${attr(x.title)} ilerlemesini +1 artır">+1</button>`:''}</article>`;}).join('')}</div>`:''}
<div class="section-head"><h2>Kategoriler</h2></div>
<div class="quick-types">${Object.keys(TYPES).map(t=>`<button class="quick-type" data-action="open-type" data-type="${t}"><i>${TYPE_SVG[t]}</i><strong>${TYPES[t]}</strong><small>${(s.byType||{})[t]||0} kayıt</small></button>`).join('')}</div>
<div class="settings-grid" style="margin-top:30px">
<section><div class="section-head"><h2>Son güncellenenler</h2><a data-action="open-type" data-type="">Tümünü gör</a></div>${recent.length?`<div class="media-grid">${recent.map(cardHtml).join('')}</div>`:emptyHtml('Henüz kayıt yok','İlk içeriğini ekleyerek arşivini oluşturmaya başla.')}</section>
<section class="panel"><h2>Kategori dağılımı</h2><p>Koleksiyonunun türlere göre görünümü.</p><div class="type-bars">${Object.keys(TYPES).map(t=>{const n=(s.byType||{})[t]||0;return `<div class="bar-col"><b>${n}</b><i style="height:${Math.max(3,n/max*100)}px"></i><span>${TYPES[t].split(' / ')[0]}</span></div>`}).join('')}</div></section>
</div>`;
}

function heroArt(){const covers=[...state.items].sort((x,y)=>new Date(y.updatedAt)-new Date(x.updatedAt)).map(x=>safeUrl(x.imageUrl)).filter(Boolean).slice(0,3);return covers.length?`<div class="hero-art" aria-hidden="true">${covers.map(u=>`<img src="${attr(u)}" alt="" referrerpolicy="no-referrer" data-remove-on-error="1">`).join('')}</div>`:'';}
function statCard(label,value,hint){return `<div class="stat-card"><span>${label}</span><strong>${value}</strong><em>${hint}</em></div>`;}

function allTags(){return [...new Set(state.items.flatMap(x=>String(x.tags||'').split(',').map(v=>v.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,'tr'));}
function allYears(){return [...new Set(state.items.map(x=>Number(x.year||0)).filter(Boolean))].sort((a,b)=>b-a);}
function matchesYearFilter(x,yf){
  if(!yf)return true;
  const y=Number(x.year||0);
  if(yf==='unknown')return !y;
  if(yf==='2020s')return y>=2020;
  if(yf==='2010s')return y>=2010&&y<=2019;
  if(yf==='2000s')return y>=2000&&y<=2009;
  if(yf==='pre2000')return y>0&&y<2000;
  return String(y)===yf;
}
function filteredItems(){
let arr=state.items.filter(x=>{
  if(state.type&&x.type!==state.type)return false;
  if(state.view==='favorites'&&!x.favorite)return false;
  if(state.favOnly&&!x.favorite)return false;
  if(state.status&&x.status!==state.status)return false;
  if(state.genre&&!genresForItem(x).includes(state.genre))return false;
  if(state.tag){const t=state.tag.toLocaleLowerCase('tr');if(!String(x.tags||'').split(',').map(v=>v.trim().toLocaleLowerCase('tr')).includes(t))return false;}
  if(state.scoreFilter==='unrated'&&Number(x.score||0)>0)return false;
  if(state.scoreFilter&&state.scoreFilter!=='unrated'&&Number(x.score||0)<Number(state.scoreFilter))return false;
  if(!matchesYearFilter(x,state.year))return false;
  return true;
});
if(state.query){const q=state.query.toLocaleLowerCase('tr');arr=arr.filter(x=>[x.title,x.originalTitle,x.tags,x.notes].join(' ').toLocaleLowerCase('tr').includes(q));}
const sorters={
  updated:(a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt),
  title:(a,b)=>a.title.localeCompare(b.title,'tr'),
  score:(a,b)=>Number(b.score)-Number(a.score),
  score_asc:(a,b)=>(Number(a.score)||99)-(Number(b.score)||99),
  year:(a,b)=>Number(b.year)-Number(a.year),
  year_asc:(a,b)=>(Number(a.year)||9999)-(Number(b.year)||9999),
  progress:(a,b)=>{const pa=a.totalProgress?a.progress/a.totalProgress:0,pb=b.totalProgress?b.progress/b.totalProgress:0;return pb-pa;}
};
return [...arr].sort(sorters[state.sort]||sorters.updated);
}

function renderLibrary(){
syncNav();
const items=filteredItems(); const title=state.view==='favorites'?'Favoriler':(state.type?TYPES[state.type]:'Tüm Kütüphane');
const hasFilter=!!(state.status||state.genre||state.tag||state.scoreFilter||state.year||state.favOnly||state.query);
const totalInScope=state.items.filter(x=>(!state.type||x.type===state.type)&&(state.view!=='favorites'||x.favorite)).length;
const tags=allTags(), years=allYears();
const bulkBar=state.selected.size?`<div id="mv-bulk-bar" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;margin:-6px 0 18px"><strong>${state.selected.size} seçili</strong><select id="mv-bulk-status" aria-label="Toplu durum"><option value="">Durum</option>${Object.entries(STATUSES).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select><input id="mv-bulk-score" type="number" min="0" max="10" step="0.5" placeholder="Puan" aria-label="Toplu puan"><input id="mv-bulk-tags" placeholder="Etiket" aria-label="Toplu etiket"><button type="button" class="btn btn-primary btn-small" id="mv-bulk-apply">Uygula</button><button type="button" class="btn btn-small" id="mv-bulk-all">Tümünü seç</button><button type="button" class="btn btn-small" id="mv-bulk-clear">Temizle</button></div>`:'';
$('#content').innerHTML=`
<div class="page-head"><div><span class="eyebrow">KÜTÜPHANE</span><h1>${title}</h1><p>${hasFilter?items.length+' / '+totalInScope:items.length} içerik gösteriliyor</p></div><button class="btn btn-primary" data-action="add" data-type="${state.type||''}">＋ İçerik Ekle</button></div>
${state.view==='library'?typeChips():''}
<div class="toolbar">
<select id="status-filter" aria-label="Durum filtresi"><option value="">Tüm durumlar</option>${Object.entries(STATUSES).map(([v,l])=>`<option value="${v}" ${state.status===v?'selected':''}>${l}</option>`).join('')}</select>
<select id="genre-filter" aria-label="Tür filtresi"><option value="">Tüm türler</option>${allGenres().map(g=>`<option value="${esc(g)}" ${state.genre===g?'selected':''}>${esc(g)}</option>`).join('')}</select>
${tags.length?`<select id="mv-tag-filter" aria-label="Etiket filtresi"><option value="">Tüm etiketler</option>${tags.map(t=>`<option value="${attr(t)}" ${state.tag===t?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}
<select id="mv-score-filter" aria-label="Puan filtresi"><option value="">Tüm puanlar</option><option value="unrated"${state.scoreFilter==='unrated'?' selected':''}>Puansızlar</option>${[9,8,7,6,5].map(n=>`<option value="${n}"${state.scoreFilter===String(n)?' selected':''}>${n}+ puan</option>`).join('')}</select>
<select id="mv-year-filter" aria-label="Yıl filtresi"><option value="">Tüm yıllar</option><option value="2020s"${state.year==='2020s'?' selected':''}>2020 ve sonrası</option><option value="2010s"${state.year==='2010s'?' selected':''}>2010–2019</option><option value="2000s"${state.year==='2000s'?' selected':''}>2000–2009</option><option value="pre2000"${state.year==='pre2000'?' selected':''}>2000 öncesi</option><option value="unknown"${state.year==='unknown'?' selected':''}>Yıl bilinmiyor</option>${years.map(y=>`<option value="${y}"${state.year===String(y)?' selected':''}>${y}</option>`).join('')}</select>
${state.view==='library'?`<button type="button" class="toolbar-fav${state.favOnly?' active':''}" id="fav-filter" aria-pressed="${state.favOnly}">♥ Favori</button>`:''}
<select id="sort-select" aria-label="Sıralama"><option value="updated">Son güncellenen</option><option value="title">Ada göre</option><option value="score">Puana göre (yüksek)</option><option value="score_asc">Puana göre (düşük)</option><option value="year">Yıla göre (yeni)</option><option value="year_asc">Yıla göre (eski)</option><option value="progress">İlerlemeye göre</option></select>
${hasFilter?'<button type="button" class="toolbar-reset" id="filter-reset">Sıfırla</button>':''}
<span class="spacer"></span>
<div class="view-toggle" role="group" aria-label="Görünüm"><button data-action="layout" data-layout="grid" class="${state.layout==='grid'?'active':''}" aria-label="Kart görünümü" aria-pressed="${state.layout==='grid'}">▦</button><button data-action="layout" data-layout="list" class="${state.layout==='list'?'active':''}" aria-label="Liste görünümü" aria-pressed="${state.layout==='list'}">☷</button></div>
</div>
${bulkBar}
<div id="library-results">${items.length?(state.layout==='grid'?`<div class="media-grid">${items.map(cardHtmlWithCheck).join('')}</div>`:`<div class="media-list">${items.map(listHtmlWithCheck).join('')}</div>`):emptyHtml('Burada henüz içerik yok','Yeni bir kayıt ekleyebilir veya filtreleri değiştirebilirsin.')}</div>`;
$('#status-filter').addEventListener('change',e=>{state.status=e.target.value;renderLibrary();});
$('#genre-filter').addEventListener('change',e=>{state.genre=e.target.value;renderLibrary();});
if($('#mv-tag-filter'))$('#mv-tag-filter').addEventListener('change',e=>{state.tag=e.target.value;renderLibrary();});
$('#mv-score-filter').addEventListener('change',e=>{state.scoreFilter=e.target.value;renderLibrary();});
$('#mv-year-filter').addEventListener('change',e=>{state.year=e.target.value;renderLibrary();});
if($('#fav-filter'))$('#fav-filter').addEventListener('click',()=>{state.favOnly=!state.favOnly;renderLibrary();});
$('#sort-select').value=state.sort; $('#sort-select').addEventListener('change',e=>{state.sort=e.target.value;renderLibrary();});
if($('#filter-reset'))$('#filter-reset').addEventListener('click',()=>{state.status='';state.genre='';state.tag='';state.scoreFilter='';state.year='';state.favOnly=false;state.query='';$('#global-search').value='';renderLibrary();});
$$('#library-results .mv-check input').forEach(inp=>inp.addEventListener('change',e=>{const id=e.target.dataset.selId;if(e.target.checked)state.selected.add(id);else state.selected.delete(id);renderLibrary();}));
if($('#mv-bulk-clear'))$('#mv-bulk-clear').onclick=()=>{state.selected.clear();renderLibrary();};
if($('#mv-bulk-all'))$('#mv-bulk-all').onclick=()=>{items.forEach(x=>state.selected.add(String(x.id)));renderLibrary();};
if($('#mv-bulk-apply'))$('#mv-bulk-apply').onclick=async()=>{const patch={};const s=$('#mv-bulk-status').value,sc=$('#mv-bulk-score').value,t=$('#mv-bulk-tags').value.trim();if(s)patch.status=s;if(sc!=='')patch.score=Number(sc);if(t)patch.tags=t;if(!Object.keys(patch).length)return;if(window.__mvBusy)return;window.__mvBusy=true;try{await server('bulkUpdateItems',Array.from(state.selected),patch);state.selected.clear();await refresh();toast('Toplu güncelleme tamamlandı.','success');}catch(e){toast(e.message,'error');}finally{window.__mvBusy=false;}};
}

function typeChips(){return `<div class="type-chips">${[['','Tümü'],...Object.entries(TYPES)].map(([t,l])=>`<button type="button" data-action="open-type" data-type="${t}"${state.type===t?' class="active" aria-current="true"':''}>${l}</button>`).join('')}</div>`;}
function checkHtml(id){const checked=state.selected.has(String(id))?' checked':'';return `<label class="mv-check" style="position:absolute;left:8px;top:8px;z-index:4"><input type="checkbox" data-sel-id="${attr(id)}" aria-label="Kaydı seç" style="width:18px;height:18px;accent-color:#7c5cc9"${checked}><span></span></label>`;}
function cardHtml(x){const pct=x.totalProgress?Math.min(100,Number(x.progress)/Number(x.totalProgress)*100):0;return `<article class="media-card" data-item-id="${attr(x.id)}"><div class="poster">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-icon="${ICONS[x.type]||'◆'}">`:`<div class="poster-fallback">${ICONS[x.type]||'◆'}</div>`}<span class="badge">${TYPES[x.type]||x.type}</span>${x.favorite?'<span class="heart" aria-label="Favori">♥</span>':''}</div><div class="card-body"><h3 title="${attr(x.title)}">${esc(x.title)}</h3><div class="meta">${x.score?`<span class="score">★ ${x.score}</span><span>•</span>`:''}<span>${x.year||STATUSES[x.status]||''}</span></div>${x.totalProgress?`<div class="progress-bar" title="${x.progress}/${x.totalProgress}"><i style="width:${pct}%"></i></div>`:''}</div></article>`;}
function cardHtmlWithCheck(x){return cardHtml(x).replace('</article>',checkHtml(x.id)+'</article>');}
function listHtml(x){return `<article class="list-row" data-item-id="${attr(x.id)}">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-icon="${ICONS[x.type]||'◆'}">`:'<div class="mini-poster"></div>'}<div class="list-title"><strong>${esc(x.title)}</strong><small>${x.year||'Yıl yok'} · ${TYPES[x.type]}</small></div><span class="pill">${STATUSES[x.status]||x.status}</span><span>${x.progress||0}${x.totalProgress?' / '+x.totalProgress:''}</span><span class="score">${x.score?'★ '+x.score:'—'}</span><span>${x.favorite?'♥':''}</span></article>`;}
function listHtmlWithCheck(x){return listHtml(x).replace('</article>',checkHtml(x.id)+'</article>');}
function emptyHtml(title,text){return `<div class="empty"><span class="big">◇</span><h3>${title}</h3><p>${text}</p></div>`;}

function renderImport(){
$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">VERİ YÖNETİMİ</span><h1>İçe / Dışa Aktar</h1><p>Arşivini taşı ve dosya olarak yedekle.</p></div></div>
<div class="settings-grid">
<section class="panel gh-panel" id="gh-backup"></section>
<section class="panel"><h2>MyAnimeList içe aktar</h2><p>MAL'den indirdiğin anime veya manga XML dosyasını yükle. <b>.xml.gz</b> dosyası da tarayıcıda açılır.</p><div class="dropzone" id="mal-drop"><div style="font-size:32px">⇧</div><strong>XML veya XML.GZ dosyanı seç</strong><p>Mevcut kayıtlar MAL kimliğine göre güncellenir.</p><div class="action-row" style="justify-content:center"><button class="btn btn-primary" data-action="import-mal">Dosya Seç</button><button class="btn" data-action="enrich-covers">Eksik kapakları getir</button></div></div></section>
<section class="panel"><h2>Dışa aktar</h2><p>Kütüphanenin tamamını taşınabilir JSON veya tablo uyumlu CSV olarak indir.</p><div class="action-row"><button class="btn" data-action="export" data-format="json">JSON indir</button><button class="btn" data-action="export" data-format="csv">CSV indir</button></div></section>
<section class="panel"><h2>Tam yedek</h2><p>Kütüphaneni ve aktivite günlüğünü JSON dosyası olarak indir. Tarayıcı verilerini temizlemeden önce yedek al.</p><div class="action-row"><button class="btn btn-primary" data-action="backup">Şimdi Yedekle</button></div></section>
<section class="panel"><h2>JSON yedeğini geri yükle</h2><p>Daha önce dışa aktardığın JSON dosyasını birleştirir. Aynı kaynak kimliğine sahip kayıtlar güncellenir.</p><button class="btn" data-action="restore-json">JSON Seç</button></section>
</div>`;
window.MVBackup?.mount($('#gh-backup'));
const drop=$('#mal-drop'); ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('drag')})); ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('drag')})); drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)readImportFile(f,'mal')});
}

function renderSettings(){
$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">YAPILANDIRMA</span><h1>Ayarlar</h1><p>Dış servis bağlantıları ve uygulama bilgileri.</p></div></div><div class="settings-grid">
<section class="panel"><h2>TMDB bağlantısı</h2><p>Film, dizi ve K-Drama araması için ücretsiz TMDB Read Access Token kullanılır. Token bu tarayıcının site verilerinde saklanır; Edge’i kapatıp açınca tekrar girmen gerekmez. Tarayıcı site verilerini temizlersen silinir. Kaynak dosyalarına veya GitHub’a gönderilmez.</p><div class="setting-field"><input class="field" id="tmdb-token" type="password" placeholder="eyJhbGciOiJIUzI1NiJ9…"><button class="btn btn-primary" data-action="save-token">Kaydet</button>${state.config.tmdbConfigured?'<button class="btn" data-action="remove-token">Tokenı kaldır</button>':''}</div><p class="hint">Durum: ${state.config.tmdbConfigured?'<span style="color:var(--green)">Bağlı</span>':'<span style="color:#fbbf24">Token bekleniyor</span>'}</p></section>
<section class="panel"><h2>Gizlilik</h2><p>Site bağlantısı herkese açıktır. Kütüphane yalnızca bu tarayıcının yerel veritabanında saklanır; yalnızca İçe / Dışa Aktar’dan bağlarsan gizli GitHub depona yedeklenir. Cihazlar arası eşitlemeyi de aynı yerden açabilirsin.</p><p class="hint">Depolama: Bu cihaz · Bu tarayıcı</p></section></div>`;
}

function openEditor(item, preferredType, template){
const x=item||template||{type:preferredType||state.type||'anime',status:'planned',score:0,progress:0,totalProgress:0,favorite:false};
modal(`<div class="modal wide"><div class="modal-head"><h2>${item?'Kaydı Düzenle':'Yeni İçerik'}</h2><button class="close" data-close>×</button></div><div class="modal-body"><form id="item-form" class="form-grid">
<input type="hidden" name="id" value="${attr(x.id||'')}"><input type="hidden" name="source" value="${attr(x.source||'manual')}"><input type="hidden" name="sourceId" value="${attr(x.sourceId||'')}"><input type="hidden" name="externalUrl" value="${attr(x.externalUrl||'')}"><input type="hidden" name="metadataJson" value="${attr(x.metadataJson||'{}')}">
<div class="form-group"><label>Tür</label><select name="type">${Object.entries(TYPES).map(([v,l])=>`<option value="${v}" ${x.type===v?'selected':''}>${l}</option>`).join('')}</select></div>
<div class="form-group"><label for="metadata-provider">Arama kaynağı</label><select id="metadata-provider"><option value="auto">Otomatik · ücretsiz yedekli</option><option value="backup">Ücretsiz yedek kaynak</option></select><small class="hint">Servis çalışmasa da başlığı girip manuel kaydedebilirsiniz.</small><button type="button" class="btn" id="metadata-btn">⌕ Metadata ve kapak ara</button></div>
<div class="form-group full" id="selected-source" style="display:${x.imageUrl?'block':'none'}">${x.imageUrl?selectedSourceHtml(x):''}</div>
<div class="form-group full"><label>Başlık *</label><input name="title" required value="${attr(x.title||'')}"></div>
<div class="form-group"><label>Orijinal başlık</label><input name="originalTitle" value="${attr(x.originalTitle||'')}"></div><div class="form-group"><label>Yıl</label><input name="year" type="number" min="0" max="2200" value="${x.year||''}"></div>
<div class="form-group"><label>Durum</label><select name="status">${Object.entries(STATUSES).map(([v,l])=>`<option value="${v}" ${x.status===v?'selected':''}>${l}</option>`).join('')}</select></div>
<div class="form-group"><label>Puan (0–10)</label><input name="score" type="number" min="0" max="10" step="0.5" value="${x.score||0}"></div>
<div class="form-group"><label>İlerleme</label><input name="progress" type="number" min="0" value="${x.progress||0}"></div><div class="form-group"><label>Toplam bölüm / sayfa</label><input name="totalProgress" type="number" min="0" value="${x.totalProgress||0}"></div>
<div class="form-group"><label>Bitirme tarihi</label><input name="completedAt" type="date" value="${attr(parseMeta(x).completedAt||'')}"><small class="hint">Tamamlanan içeriklerde kullanılır.</small></div><div class="form-group"><label>Süre (dakika)</label><input name="durationMinutes" type="number" min="0" step="1" value="${Number(parseMeta(x).durationMinutes)||''}"><small class="hint">Film toplamı; anime / dizi bölüm başına. Kitap / manga için boş bırak.</small></div><div class="form-group full"><label>Etiketler (virgülle)</label><input name="tags" value="${attr(x.tags||'')}"></div><div class="form-group full"><label>Notlar</label><textarea name="notes">${esc(x.notes||'')}</textarea></div>
<div class="form-group"><label>Kapak URL</label><input name="imageUrl" value="${attr(x.imageUrl||'')}"></div><label class="check"><input name="favorite" type="checkbox" ${x.favorite?'checked':''}> Favorilere ekle</label>
<div class="modal-actions">${item?'<button type="button" class="btn btn-danger" id="delete-btn">Sil</button>':''}<span style="flex:1"></span><button type="button" class="btn btn-ghost" data-close>Vazgeç</button><button type="submit" class="btn btn-primary">Kaydet</button></div>
</form></div></div>`);
const form=$('#item-form'); $('#metadata-btn').addEventListener('click',()=>openMetadataSearch(form)); form.addEventListener('submit',e=>saveForm(e,form));
if(item)$('#delete-btn').addEventListener('click',()=>removeItem(item.id));
}

function selectedSourceHtml(x){return `<div class="selected-source">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" alt="">`:''}<div><strong>${esc(x.title||'Kapak seçildi')}</strong><p>${esc(x.source||'manual')} ${x.sourceId?'#'+esc(x.sourceId):''}</p></div></div>`;}

function openMetadataSearch(form){
const title=form.elements.title.value; const type=form.elements.type.value;
const overlay=document.createElement('div');overlay.className='modal-backdrop';overlay.dataset.searchOverlay='1';overlay.style.zIndex='60';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.innerHTML=`<div class="modal"><div class="modal-head"><h2>İnternetten ara · ${TYPES[type]}</h2><button class="close" data-search-close aria-label="Kapat">×</button></div><div class="modal-body"><div class="metadata-search"><input class="field" id="metadata-query" value="${attr(title)}" placeholder="Başlık yaz…"><button class="btn btn-primary" id="metadata-go">Ara</button></div><div id="search-results">${title?'<div class="loading-card" style="min-height:180px"><span class="spinner"></span></div>':emptyHtml('Aramaya başla','En az iki karakter yaz.')}</div></div></div>`;document.body.appendChild(overlay);
const close=()=>overlay.remove();$('[data-search-close]',overlay).onclick=close;overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
const run=async()=>{const q=$('#metadata-query',overlay).value.trim();if(q.length<2)return;$('#search-results',overlay).innerHTML='<div class="loading-card" style="min-height:180px"><span class="spinner"></span></div>';try{const response=await server('searchMetadataWithStatus',q,type,$('#metadata-provider',form).value,form.elements.id.value);const results=response.items||[];if(!overlay.isConnected)return;$('#search-results',overlay).innerHTML=results.length?`<div class="search-results">${results.map((x,i)=>`<button class="search-result" data-result="${i}">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" alt="">`:'<div class="poster-fallback" style="aspect-ratio:2/3">◇</div>'}<div><strong>${esc(x.title)}</strong><small>${x.year||''}</small></div></button>`).join('')}</div>`:emptyHtml('Sonuç bulunamadı','Başka bir adla tekrar deneyebilirsin.');if(response.notice)$('#search-results',overlay).insertAdjacentHTML('afterbegin','<p class="hint">'+esc(response.notice)+'</p>');$$('[data-result]',overlay).forEach(btn=>btn.onclick=()=>{applyMetadata(form,results[Number(btn.dataset.result)]);close()});}catch(err){$('#search-results',overlay).innerHTML=emptyHtml('Arama yapılamadı',esc(err.message));}};
$('#metadata-go',overlay).onclick=run;$('#metadata-query',overlay).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run()}});if(title)run();
}

function applyMetadata(form,x){['title','originalTitle','year','totalProgress','imageUrl','source','sourceId','externalUrl'].forEach(k=>{if(form.elements[k]&&x[k]!==undefined)form.elements[k].value=x[k]||''});form.elements.metadataJson.value=JSON.stringify(x.metadataJson||{});const box=$('#selected-source');box.style.display='block';box.innerHTML=selectedSourceHtml(x);toast('Kapak ve bilgiler forma eklendi.','success');}

async function saveForm(e,form){e.preventDefault();const btn=form.querySelector('[type=submit]');btn.disabled=true;btn.textContent='Kaydediliyor…';const fd=new FormData(form),x=Object.fromEntries(fd.entries());const tracking=parseMeta(x);tracking.completedAt=x.completedAt;tracking.durationMinutes=Number(x.durationMinutes||0);x.metadataJson=JSON.stringify(tracking);delete x.completedAt;delete x.durationMinutes;x.favorite=form.elements.favorite.checked;x.year=Number(x.year||0);x.score=Number(x.score||0);x.progress=Number(x.progress||0);x.totalProgress=Number(x.totalProgress||0);try{const saved=await server('saveItem',x);closeModal();await refresh();toast(x.type==='series'&&saved&&saved.type==='kdrama'?'Çin dizisi olduğu için K-Drama’ya kaydedildi.':'Kayıt kaydedildi.','success');}catch(err){toast(err.message,'error');btn.disabled=false;btn.textContent='Kaydet';}}

function openDetail(id){const x=state.items.find(i=>i.id===id);if(!x)return;let meta={};try{meta=JSON.parse(x.metadataJson||'{}')}catch(e){}modal(`<div class="modal"><div class="modal-head"><h2>İçerik Detayı</h2><button class="close" data-close>×</button></div><div class="modal-body"><div class="detail-layout">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" class="detail-cover" alt="" referrerpolicy="no-referrer">`:`<div class="poster-fallback detail-cover">${ICONS[x.type]}</div>`}<div><span class="eyebrow">${TYPES[x.type]}</span><h1 class="detail-title">${esc(x.title)}</h1><p class="hint">${esc(x.originalTitle||'')}${x.year?' · '+x.year:''}</p><div class="action-row" style="margin:16px 0"><span class="pill">${STATUSES[x.status]}</span>${x.score?`<span class="score">★ ${x.score}/10</span>`:''}${x.favorite?'<span style="color:#ff7790">♥ Favori</span>':''}</div><p class="hint">İlerleme: <b style="color:#fff">${x.progress||0}${x.totalProgress?' / '+x.totalProgress:''}</b></p>${meta.synopsis?`<p style="line-height:1.6;color:#b6bdcc;font-size:13px">${esc(meta.synopsis)}</p>`:''}${x.tags?`<p class="hint">Etiketler: ${esc(x.tags)}</p>`:''}${x.notes?`<div class="panel" style="padding:13px;margin-top:12px"><small class="hint">NOTLAR</small><p style="white-space:pre-wrap;margin:7px 0">${esc(x.notes)}</p></div>`:''}</div></div><div class="action-row" style="justify-content:flex-end;margin-top:22px">${x.externalUrl?`<a class="btn" href="${attr(safeUrl(x.externalUrl))}" target="_blank" rel="noopener">Kaynağı aç ↗</a>`:''}<button class="btn btn-primary" id="edit-detail">Düzenle</button></div></div></div>`);$('#edit-detail').onclick=()=>{closeModal();openEditor(x)};}

async function removeItem(id){if(!confirm('Bu kaydı kalıcı olarak silmek istediğine emin misin?'))return;try{await server('deleteItem',id);closeModal();await refresh();toast('Kayıt silindi.','success')}catch(err){toast(err.message,'error')}}
function modal(html){$('#modal-root').innerHTML=`<div class="modal-backdrop">${html}</div>`;const root=$('#modal-root');const m=$('.modal',root);if(m){m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');const h=m.querySelector('h2');if(h){h.id=h.id||'mv-modal-title';m.setAttribute('aria-labelledby',h.id);}}const closeBtn=$('.close',root);if(closeBtn&&!closeBtn.getAttribute('aria-label'))closeBtn.setAttribute('aria-label','Kapat');$$('[data-close]',root).forEach(x=>x.onclick=closeModal);$('.modal-backdrop',root).addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal()});const focusable=m&&m.querySelector('input:not([type=hidden]),select,textarea,button.btn-primary');if(focusable)focusable.focus({preventScroll:true});}
function closeModal(){$('#modal-root').innerHTML='';}

function pickFile(mode){const input=$('#file-input');input.accept=mode==='mal'?'.xml,.gz,.xml.gz,application/xml,application/gzip':'.json,application/json';input.value='';input.onchange=()=>{if(input.files[0])readImportFile(input.files[0],mode)};input.click();}
async function readImportFile(file,mode){try{toast('Dosya okunuyor…');let text;if(mode==='mal'&&(file.name.toLowerCase().endsWith('.gz')||file.type.includes('gzip'))){if(typeof DecompressionStream==='undefined')throw new Error('Bu tarayıcı GZIP açamıyor. Dosyayı çıkarıp XML olarak seçin.');const stream=file.stream().pipeThrough(new DecompressionStream('gzip'));text=await new Response(stream).text();}else text=await file.text();const result=await server(mode==='mal'?'importMalXml':'restoreJsonBackup',text);await refresh();toast(`${result.total} kayıt işlendi: ${result.added} yeni, ${result.updated} güncellendi${result.skipped?' · '+result.skipped+' tekrar atlandı':''}.`,'success');}catch(err){toast(err.message,'error');}}
async function doExport(format){try{const out=await server('exportLibrary',format);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out.content],{type:out.mimeType}));a.download=out.filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Dosya indirildi.','success')}catch(err){toast(err.message,'error')}}
async function doBackup(){try{const out=await server('createLocalBackup');downloadFile(out);toast('Tam yedek indirildi.','success')}catch(err){toast(err.message,'error')}}
async function enrichCovers(){try{toast('Eksik kapaklar AniList üzerinden getiriliyor…');const out=await server('enrichMissingCovers');await refresh();toast(`${out.updated} kapak güncellendi${out.remaining?' · '+out.remaining+' kayıt kaldı':''}.`,'success')}catch(err){toast(err.message,'error')}}
function parseMeta(x){try{return JSON.parse(x.metadataJson||'{}')||{}}catch(e){return {}}}
function genresForItem(x){const m=parseMeta(x);const values=[...(m.genres||[]),...(m.categories||[]),...(String(x.tags||'').split(',').map(v=>v.trim()).filter(Boolean))];return values.filter((v,i,a)=>v&&a.indexOf(v)===i)}
function allGenres(){return [...new Set(state.items.flatMap(genresForItem))].sort((a,b)=>a.localeCompare(b,'tr'))}
function recommendationGenreKey(value){const key=String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();return REC_GENRE_ALIASES[key]||key}
const REC_GENRE_ALIASES={romantik:'romance',romantic:'romance',dram:'drama',komedi:'comedy',aksiyon:'action',macera:'adventure',fantastik:'fantasy',korku:'horror',gizem:'mystery',gerilim:'thriller','bilim kurgu':'sci fi',fantazi:'fantasy',suc:'crime',animasyon:'animation',aile:'family',belgesel:'documentary',savas:'war',tarih:'history',gerceklik:'reality',cocuklar:'kids',bati:'western',politik:'politics',haber:'news',spor:'sports',muzik:'music',psikolojik:'psychological','dogaustu':'supernatural',cocuk:'kids','vahsi bati':'western','pembe dizi':'soap'};
const REC_ANIME_GENRES=['Action','Adventure','Comedy','Drama','Ecchi','Fantasy','Horror','Mahou Shoujo','Mecha','Music','Mystery','Psychological','Romance','Sci-Fi','Slice of Life','Sports','Supernatural','Thriller'];
const REC_DEFAULT_GENRES={anime:REC_ANIME_GENRES,manga:REC_ANIME_GENRES,manhwa:REC_ANIME_GENRES,novel:REC_ANIME_GENRES,movie:['Aksiyon','Animasyon','Komedi','Dram','Korku','Gerilim','Romantik','Suç','Gizem'],series:['Animasyon','Komedi','Dram','Suç','Gizem'],kdrama:['Komedi','Dram','Suç','Gizem'],book:[]};
// Tür listesi seçili kategoriye (ve liste modunda yalnızca o kapsama) göre oluşur.
function recommendationGenreOptions(type,scope){
const isLibrary=scope==='library'||scope==='planned',plannedOnly=scope==='planned';
const items=state.items.filter(x=>x.type===type&&(!isLibrary||(plannedOnly?['planned']:['planned','in_progress','on_hold']).includes(x.status)));
const animeLike=['anime','manga','manhwa','novel'].includes(type),screenLike=['movie','series','kdrama'].includes(type),catalog=window.MVGenres;
const own=items.flatMap(genresForItem).flatMap(v=>String(v).split(/\s*&\s*/));
// Listendekiler modunda kayıtların etiketleri de seçilebilsin.
if(isLibrary||animeLike)items.forEach(x=>(parseMeta(x).anilistTags||[]).forEach(t=>{if(Array.isArray(t)&&Number(t[1])>=40)own.push(String(t[0]));}));
const ownKeys=new Set(own.map(recommendationGenreKey)),used=new Set(),groups=[];
const add=(title,rows)=>{const list=[];rows.forEach(([value,label])=>{const key=recommendationGenreKey(value);if(key&&!used.has(key)&&(!isLibrary||ownKeys.has(key))){used.add(key);list.push({value,label});}});if(list.length)groups.push({title,list});};
const byLabel=rows=>rows.sort((a,b)=>a[1].localeCompare(b[1],'tr'));
if(animeLike){
add('Türler',byLabel(REC_ANIME_GENRES.map(g=>g==='Romance'?['Romantik','Romantik']:[g,g])));
const live=new Set(catalog.allTags);
add('Popüler etiketler',byLabel(catalog.animeTags.filter(([name])=>!live.size||live.has(name))));
}else if(screenLike){
add('Türler',byLabel(catalog.screen.filter(g=>type==='movie'?g[0]!=='Talk'&&g[0]!=='Haber'&&g[0]!=='Pembe Dizi':g[0]!=='TV Filmi').map(g=>[g[0],g[0]])));
add('Temalar',byLabel(catalog.themes.map(row=>[row[0],row[1]])));
}else add('Türler',byLabel(catalog.books.map(row=>[row[0],row[1]])));
add('Arşivindekiler',byLabel(own.filter(Boolean).map(v=>[v,v])));
if(animeLike)add('Tüm AniList etiketleri',catalog.allTags.map(name=>[name,name]));
return groups;
}
function renderCalendar(){
const rows=state.calendar||[];
$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">YAYIN TAKVİMİ</span><h1>Bölüm ve sezon takvimi</h1><p>Takip ettiğin içeriklerin yaklaşan yayınlarını ve hatırlatmalarını yönet.</p></div><div class="action-row"><button class="btn" data-action="refresh-schedule">Yayın bilgilerini yenile</button></div></div><div class="panel"><p class="hint">Takvim verisi AniList ve TMDB'den alınır. Bir kaydın yayın tarihi varsa ICS dosyası indirip Google Takvim, Apple Takvim veya Outlook’a aktarabilirsin. İşaretini kapatmak dış takvimdeki etkinliği silmez.</p>${rows.length?`<div class="schedule-list">${rows.map(r=>{const d=new Date(r.date);const date=d.toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'});return `<div class="schedule-row"><div class="schedule-date"><strong>${d.toLocaleDateString('tr-TR',{day:'2-digit'})}</strong><span>${d.toLocaleDateString('tr-TR',{month:'short'})}</span></div><div class="schedule-info"><strong>${esc(r.title)}</strong><small>${TYPES[r.type]||r.type}${r.episode?' · Bölüm '+r.episode:''}${r.season?' · Sezon '+r.season:''} · ${date}</small><small>${(r.genres||[]).map(esc).join(' · ')}</small></div><div class="schedule-actions">${r.episode?`<button class="btn btn-small" data-action="reminder" data-id="${attr(r.id)}" data-kind="episode" data-enabled="${r.reminderEpisode}">${r.reminderEpisode?'✓ Bölüm hatırlatması':'Bölüm hatırlat'}</button>`:''}${r.season?`<button class="btn btn-small" data-action="reminder" data-id="${attr(r.id)}" data-kind="season" data-enabled="${r.reminderSeason}">${r.reminderSeason?'✓ Sezon hatırlatması':'Sezon hatırlat'}</button>`:''}</div></div>`}).join('')}</div>`:emptyHtml('Yaklaşan yayın bulunamadı','Yayın bilgilerini yenile düğmesine basarak kayıtlarını kontrol edebilirsin.')}</div>`;
}
async function refreshSchedule(){try{toast('Yayın bilgileri güncelleniyor…');const out=await server('refreshReleaseData',50);state.calendar=await server('getCalendarData',120);await refresh();toast(`${out.updated} kayıt güncellendi.`,'success');renderCalendar()}catch(err){toast(err.message,'error')}}
async function toggleReminder(id,kind,enabled){try{const out=await server('saveReminder',id,kind,enabled);if(out.file)downloadFile(out.file);state.calendar=await server('getCalendarData',120);renderCalendar();toast(enabled?'Takvim dosyası indirildi; takvim uygulamana aktar.':'Hatırlatma kapatıldı.','success')}catch(err){toast(err.message,'error')}}

async function saveToken(){const input=$('#tmdb-token');const token=input.value.trim();if(!token){toast('Token alanı boş.','error');return}try{await server('setTmdbToken',token);state.config.tmdbConfigured=true;input.value='';renderSettings();toast('TMDB bağlantısı kaydedildi.','success')}catch(err){toast(err.message,'error')}}
async function removeToken(){try{await server('removeTmdbToken');state.config.tmdbConfigured=false;renderSettings();toast('TMDB tokenı bu tarayıcıdan kaldırıldı.','success')}catch(err){toast(err.message,'error')}}
async function refresh(soft=false){const data=await server('getBootstrapData');state.items=data.items||[];state.stats=data.stats||{};state.config=data.config||state.config;document.dispatchEvent(new CustomEvent('mv-items',{detail:state.items}));if(state.view==='calendar')state.calendar=await server('getCalendarData',120);updateCounts();if(soft&&state.view==='recommend')paintRecommendations();else render();}
function updateCounts(){Object.keys(TYPES).forEach(t=>{const el=$('#count-'+t);if(el)el.textContent=state.items.filter(x=>x.type===t).length})}
function toast(message,type=''){const el=document.createElement('div');el.className='toast '+type;el.textContent=message;$('#toast-region').appendChild(el);setTimeout(()=>el.remove(),4200)}
function showFatal(err){$('#content').innerHTML=`<div class="empty"><span class="big">!</span><h3>Uygulama başlatılamadı</h3><p>${esc(err.message)}</p><button class="btn" data-action="reload">Tekrar dene</button></div>`;}
let insightYear=new Date().getFullYear(), activityRequest=0, lastRecommendation='';
const videoTypes=['anime','series','kdrama','movie'];
function completionDate(x){const value=parseMeta(x).completedAt||'';return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!isNaN(new Date(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value?value:'';}
function consumedUnits(x){return Number(x.progress)|| (x.status==='completed'?Number(x.totalProgress)||(x.type==='movie'?1:0):0);}
function durationOf(x){return Math.max(0,Number(parseMeta(x).durationMinutes)||0);}
function totalMinutes(x){return x.type==='movie'?(x.status==='completed'||x.progress>0?durationOf(x):0):durationOf(x)*consumedUnits(x);}
function yearOptions(){const years=[...new Set([new Date().getFullYear(),insightYear,...state.items.map(completionDate).filter(Boolean).map(d=>Number(d.slice(0,4)))])].sort((a,b)=>b-a);return `<label>Yıl <select id="insight-year">${years.map(y=>`<option ${y===insightYear?'selected':''}>${y}</option>`).join('')}</select></label>`;}
function bindYear(fn){$('#insight-year').onchange=e=>{insightYear=Number(e.target.value);fn();};}
function annualItems(){return state.items.filter(x=>x.status==='completed'&&completionDate(x).slice(0,4)===String(insightYear));}
function chartHtml(labels,counts){const max=Math.max(1,...counts);return `<div class="insights-chart">${labels.map((l,i)=>`<div class="insights-col"><b>${counts[i]}</b><i style="height:${Math.max(2,counts[i]/max*130)}px"></i><span>${esc(l)}</span></div>`).join('')}</div>`;}
function renderStatistics(){
const done=annualItems(), monthly=Array(12).fill(0), scores=Array(20).fill(0);done.forEach(x=>monthly[Number(completionDate(x).slice(5,7))-1]++);state.items.filter(x=>x.score>0).forEach(x=>scores[Math.round(x.score*2)-1]++);
const videos=state.items.filter(x=>videoTypes.includes(x.type)), episodes=videos.filter(x=>x.type!=='movie').reduce((n,x)=>n+consumedUnits(x),0), hours=videos.reduce((n,x)=>n+totalMinutes(x),0)/60;
const missing=videos.filter(x=>consumedUnits(x)>0&&!durationOf(x)).length, unknown=state.items.filter(x=>x.status==='completed'&&!completionDate(x)).length;
const genres={};videos.filter(x=>consumedUnits(x)>0).forEach(x=>genresForItem(x).forEach(g=>genres[g]=(genres[g]||0)+1));const ranked=Object.entries(genres).sort((a,b)=>b[1]-a[1]).slice(0,10), max=Math.max(1,...ranked.map(x=>x[1]));
$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">ARŞİVİN SAYILARLA</span><h1>İstatistikler</h1><p>Bölüm ve saat toplamları tüm zamanları kapsar. Saatler kayıtlı sürelerden hesaplanır.</p></div>${yearOptions()}</div><div class="stats-grid">${statCard('Toplam bölüm',episodes,'Anime, dizi ve K-Drama')}${statCard('İzleme saati',hours.toFixed(1),'Süre bilgisi olan içerikler')}${statCard('Bu yıl tamamlanan',done.length,String(insightYear))}${statCard('Puanlanmış içerik',state.items.filter(x=>x.score>0).length,'Tüm zamanlar')}</div><p class="hint">${missing} izlenen içerikte süre bilgisi eksik. ${unknown} tamamlanmış içerikte bitirme tarihi yok; aylık ve yıllık sayımlara katılmaz.</p><div class="settings-grid"><section class="panel"><h2>Aylık tamamlananlar · ${insightYear}</h2>${chartHtml(['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'],monthly)}</section><section class="panel"><h2>Puan dağılımı · Tüm zamanlar</h2><p class="hint">0 puan / puanlanmamış kayıtlar dahil değildir.</p>${chartHtml(scores.map((_,i)=>(i+1)/2),scores)}</section><section class="panel"><h2>En çok izlenen türler</h2><p class="hint">İzlemeye başladığın içerik sayısı; bir içerik birden fazla türde sayılabilir. Etiketler de dahildir.</p>${ranked.length?ranked.map(([g,n])=>`<div class="genre-row"><span>${esc(g)}</span><i style="width:${n/max*100}%"></i><b>${n}</b></div>`).join(''):emptyHtml('Tür verisi yok','Kayıtlarına tür veya etiket ekle.')}</section></div>`;bindYear(renderStatistics);
}
function annualSummary(){const items=annualItems(),scored=items.filter(x=>x.score>0),hours=items.filter(x=>videoTypes.includes(x.type)).reduce((n,x)=>n+totalMinutes(x),0)/60;return {items,average:scored.length?(scored.reduce((n,x)=>n+x.score,0)/scored.length).toFixed(1):'—',hours:hours.toFixed(1)};}
function renderYear(){const s=annualSummary();$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">SENİN YILIN</span><h1>Yıllık Özet</h1><p>Bitirme tarihi kayıtlı içeriklerden oluşturulur.</p></div>${yearOptions()}</div><section class="annual-card"><span class="eyebrow">MEDIA VAULT · ${insightYear}</span><h2>${insightYear}'da ${s.items.length} içerik bitirdin.</h2><p>İzlediğin hikâyeler, okuduğun dünyalar.</p><div class="stats-grid">${statCard('Ortalama puanın',s.average,'10 üzerinden')}${statCard('İzleme saati',s.hours,'Kayıtlı sürelerden')}${statCard('Favorilerin',s.items.filter(x=>x.favorite).length,'Bu yıl bitirilenler')}</div><p>${Object.keys(TYPES).map(t=>`${TYPES[t]}: ${s.items.filter(x=>x.type===t).length}`).join(' · ')}</p></section><button class="btn btn-primary" id="share-year">Paylaşılabilir görsel indir</button><p class="hint">Görsel hesap bilgilerini içermez. Saatler yalnızca süre bilgisi bulunan içeriklerin toplamıdır.</p><div class="media-grid">${s.items.slice().sort((a,b)=>b.score-a.score).slice(0,6).map(cardHtml).join('')}</div>`;bindYear(renderYear);$('#share-year').onclick=downloadYear;}
async function downloadYear(){try{await document.fonts.ready;const s=annualSummary(),canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,1200,800);g.addColorStop(0,'#2d2046');g.addColorStop(1,'#101823');c.fillStyle=g;c.fillRect(0,0,1200,800);c.fillStyle='#c4b5fd';c.font='bold 24px sans-serif';c.fillText('MEDIA VAULT  /  '+insightYear,70,90);c.fillStyle='#fff';c.font='bold 58px sans-serif';c.fillText(insightYear+"’da "+s.items.length+' içerik bitirdin.',70,225);c.font='28px sans-serif';c.fillStyle='#cbd5e1';c.fillText('İzlediğin hikâyeler, okuduğun dünyalar.',70,285);c.font='bold 38px sans-serif';c.fillText('★ '+s.average+' / 10',70,405);c.fillText(s.hours+' saat',440,405);c.fillText(s.items.filter(x=>x.favorite).length+' favori',810,405);c.font='22px sans-serif';const tKeys=Object.keys(TYPES),cols=4;tKeys.forEach((t,i)=>c.fillText(TYPES[t].split(' / ')[0]+': '+s.items.filter(x=>x.type===t).length,70+(i%cols)*270,510+Math.floor(i/cols)*60));c.font='18px sans-serif';c.fillText('Bitirme tarihi kayıtlı içerikler · Saatler kayıtlı sürelerden hesaplanır',70,725);canvas.toBlob(blob=>{if(!blob){toast('Görsel oluşturulamadı.','error');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='media-vault-'+insightYear+'-ozet.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');}catch(e){toast(e.message,'error');}}
async function renderActivity(){const request=++activityRequest;$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">ZAMAN ÇİZELGESİ</span><h1>Aktivite Günlüğü</h1><p>Bu sürümden sonraki eklemeler, düzenlemeler ve silmeler burada tutulur.</p></div></div><div id="activity-list" class="panel"><p>Yükleniyor…</p></div><button class="btn" id="activity-more" hidden>Daha eski aktiviteler</button>`;let offset=0;const load=async()=>{const button=$('#activity-more');button.disabled=true;try{const page=await server('getActivityPage',offset,50);if(request!==activityRequest||state.view!=='activity')return;const list=$('#activity-list');if(!offset)list.innerHTML='';list.insertAdjacentHTML('beforeend',page.entries.map(activityHtml).join(''));if(!page.total)list.innerHTML=emptyHtml('Henüz aktivite yok','İçerik eklediğinde veya güncellediğinde burada görünecek.');offset=page.nextOffset;button.hidden=offset>=page.total;}catch(e){if(request===activityRequest&&state.view==='activity')toast(e.message,'error');}finally{button.disabled=false;}};$('#activity-more').onclick=load;await load();}
function activityHtml(r){let changes={};try{changes=JSON.parse(r.changesJson||'{}')}catch(e){}const labels={title:'Başlık',type:'Kategori',status:'Durum',score:'Puan',progress:'İlerleme',totalProgress:'Toplam',favorite:'Favori',tags:'Etiketler',notes:'Notlar',imageUrl:'Kapak',completedAt:'Bitirme tarihi',durationMinutes:'Süre'};const value=(k,v)=>k==='status'?STATUSES[v]||v:k==='type'?TYPES[v]||v:k==='favorite'?(v===true?'Evet':'Hayır'):v;return `<article class="activity-entry"><small class="hint">${esc(new Date(r.at).toLocaleString('tr-TR'))}</small><p><strong>${esc(r.title)}</strong> · ${({added:'Eklendi',deleted:'Silindi',updated:'Güncellendi'})[r.action]||esc(r.action)}</p>${Object.entries(changes).map(([k,v])=>`<p class="hint">${labels[k]||esc(k)}: ${k==='imageUrl'?'Kapak değiştirildi':esc(value(k,v.from))+' → '+esc(value(k,v.to))}</p>`).join('')}</article>`;}
let recommendationResults=[], recommendationRequest=0;
let recMaintToken=0;
function paintRecState(st,busy){const el=$('#rec-status');if(!el)return;el.innerHTML=(busy?`<span>Etiketler tamamlanıyor… kalan: ${st.tagsPending}</span>`:'')+(st.dismissed?`<span>Gizlenen öneri: ${st.dismissed}</span><button class="btn btn-small" type="button" id="rec-undismiss">Geri getir</button>`:'')+`<button class="btn btn-small" type="button" id="rec-clear-cache">Öneri önbelleğini temizle</button>`;const u=$('#rec-undismiss');if(u)u.onclick=async()=>{try{await server('clearDismissed');toast('Gizlenen öneriler geri getirildi.');paintRecState({...st,dismissed:0},busy);}catch(e){toast(e.message,'error');}};$('#rec-clear-cache').onclick=async()=>{try{await server('clearRecommendationCache');toast('Öneri önbelleği temizlendi.');}catch(e){toast(e.message,'error');}};}
async function recommendMaintenance(){const token=++recMaintToken,alive=()=>token===recMaintToken&&state.view==='recommend'&&$('#rec-status');try{let st=await server('getRecommendationState');if(!alive())return;paintRecState(st,false);let guard=0;while(st.tagsPending>0&&guard<60&&alive()){guard++;paintRecState(st,true);const out=await server('backfillAnilistTags',12);if(!out||out.error||(!out.updated&&!out.checked))break;st=await server('getRecommendationState');}if(guard>0){try{const data=await server('getBootstrapData');state.items=data.items||state.items;}catch(e){}}if(alive())paintRecState(st,false);}catch(e){}}
let lastRecommendationRun=null;
const REC_SCREEN_GENRES=['Aksiyon','Macera','Animasyon','Komedi','Suç','Belgesel','Dram','Aile','Fantastik','Bilim Kurgu','Korku','Gizem','Romantik','Gerilim','Tarih','Müzik','Savaş','Vahşi Batı','Çocuk','Reality','Pembe Dizi','Talk'];
// Hariç tutulacaklar: kategori fark etmeksizin tüm tanıdık türler + kütüphanendekiler + zaten işaretli olanlar.
function recommendationExcludeOptions(type,excluded){const animeLike=['anime','manga','manhwa','novel'].includes(type);const base=animeLike?REC_ANIME_GENRES:type==='book'?window.MVGenres.books.map(b=>b[0]):REC_SCREEN_GENRES;const values=base.concat(state.items.filter(x=>x.type===type).flatMap(genresForItem).flatMap(v=>String(v).split(/\s*&\s*/)));const unique=new Map();values.forEach(value=>{const key=recommendationGenreKey(value);if(key&&!unique.has(key))unique.set(key,key==='romance'?'Romantik':value)});excluded.forEach((label,key)=>{if(!unique.has(key))unique.set(key,label)});return [...unique].sort((a,b)=>a[1].localeCompare(b[1],'tr'))}
function loadRecommendationForm(){try{return JSON.parse(localStorage.getItem('mv-rec-form'))||{};}catch(e){return {};}}
function saveRecommendationForm(form,exclude){try{const values=Object.fromEntries(new FormData(form));delete values.useGemini;delete values.like;values.hiddenGems=form.elements.hiddenGems.checked;values.exclude=exclude;localStorage.setItem('mv-rec-form',JSON.stringify(values));}catch(e){}}
function paintRecommendations(){
const box=$('#recommend-result');if(!box||!lastRecommendationRun)return;
const {out,params,shown}=lastRecommendationRun,isLibrary=params.scope==='library'||params.scope==='planned';
const archived=x=>state.items.find(item=>isLibrary?item.id===x.id:item.source===x.source&&item.sourceId===x.sourceId&&item.type===x.type);
// Kütüphane modunda bitirilen/silinen kayıtlar listeden düşer.
recommendationResults=(out.recommendations||[]).filter(r=>{if(!isLibrary)return true;const item=archived(r.item);const ok=params.scope==='planned'?['planned']:['planned','in_progress','on_hold'];return item&&ok.includes(item.status);});
const scoreText=r=>{const score=Number(r.sourceScore);if(!(score>0))return 'Puan yok';const own=isLibrary&&Number(r.item.score)>0;return (own?'Puanın ':'')+'★ '+score.toFixed(1);};
const cards=recommendationResults.slice(0,shown).map((r,i)=>{const x=r.item,inArchive=!isLibrary&&archived(x),info=recommendationInfo(x),seenLabel=['manga','manhwa','novel','book'].includes(x.type)?'Okudum':'İzledim';return `<article class="media-card${out.aiUsed?' gemini-recommendation':''}" data-rec-card="${i}"><div class="poster">${x.imageUrl?`<img src="${attr(safeUrl(x.imageUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-icon="${ICONS[x.type]||'◆'}">`:`<div class="poster-fallback">${ICONS[x.type]||'◆'}</div>`}<span class="badge">${TYPES[x.type]||x.type}</span></div><div class="card-body"><h3>${esc(x.title)}</h3><div class="meta">${[esc(x.year||''),scoreText(r)].filter(Boolean).join(' · ')}</div>${info.details?`<div class="rec-info">${esc(info.details)}</div>`:''}${r.aiReason?`<span class="ai-reason-tag">Gemini uyumu</span>`:''}<p class="hint">${esc(r.reason)}</p>${info.synopsis?`<details class="rec-synopsis"><summary>Konu</summary><p class="hint">${esc(info.synopsis)}</p></details>`:''}<div class="action-row"><button class="btn btn-small" data-rec-add="${i}">${isLibrary?'Kaydı aç':inArchive?'Arşivde · Aç':'Planlananlara ekle'}</button>${isLibrary||inArchive?'':`<span><button class="btn btn-small" type="button" data-rec-seen="${i}">${seenLabel}</button></span>`}<button class="btn btn-small" type="button" data-rec-like="${i}">Buna benzer</button>${x.externalUrl?`<a class="btn btn-small" href="${attr(safeUrl(x.externalUrl))}" target="_blank" rel="noopener">Kaynak ↗</a>`:''}${isLibrary||inArchive?'':`<button class="btn btn-small" type="button" data-rec-skip="${i}">İlgilenmiyorum</button>`}</div><div class="dismiss-menu" data-dismiss-menu="${i}" hidden><button class="btn btn-small" type="button" data-skip-reason="dislike" data-skip-i="${i}">Beğenmedim</button><button class="btn btn-small" type="button" data-skip-reason="genre" data-skip-i="${i}">Tür uymuyor</button><button class="btn btn-small" type="button" data-skip-reason="long" data-skip-i="${i}">Çok uzun</button><button class="btn btn-small" type="button" data-skip-reason="known" data-skip-i="${i}">Zaten biliyorum</button></div></div></article>`;}).join('');
const remaining=recommendationResults.length-shown;
const heading=out.basis?'“'+out.basis+'” benzeri öneriler':out.aiUsed?'Gemini + benzerlik sıralaması':'Sana özel benzerlik önerileri';
box.innerHTML=`<section class="panel"><h2>${esc(heading)}</h2><p class="hint">${esc(((out.profile.genres||[]).length?(out.basis?'Eşleştirilen türler: ':'Öne çıkan zevklerin: ')+out.profile.genres.join(' · '):'Tercih profilin henüz oluşuyor.')+((out.profile.tags||[]).length?' | Öne çıkan etiketler: '+out.profile.tags.join(' · '):''))}</p>${out.notice?`<p class="hint">${esc(out.notice)}</p>`:''}${out.basis?'<button class="btn btn-small" type="button" id="rec-general">Genel önerilere dön</button>':''}</section>${recommendationResults.length?`<div class="media-grid">${cards}</div>`:emptyHtml('Uygun yeni içerik bulunamadı','Filtreleri genişlet; süre, yıl veya puan bilgisi bulunmayan adaylar elenmiş olabilir.')}<div class="rec-more">${remaining>0?`<button class="btn" type="button" id="rec-more">Daha fazla göster (${remaining})</button>`:''}${recommendationResults.length?'<button class="btn" type="button" id="rec-again">Farklı öneriler getir</button>':''}</div>`;
const more=$('#rec-more');if(more)more.onclick=()=>{lastRecommendationRun.shown+=12;paintRecommendations();};
const again=$('#rec-again');if(again)again.onclick=()=>runRecommendations({...params,round:(params.round||0)+1,skip:[...(params.skip||[]),...(out.recommendations||[]).map(r=>r.key)]});
const general=$('#rec-general');if(general)general.onclick=()=>{const input=$('#recommend-form [name=like]');if(input)input.value='';runRecommendations({...params,likeId:'',likeItem:null,round:0,skip:[]});};
$$('[data-rec-add]').forEach(b=>b.onclick=()=>{const x=recommendationResults[Number(b.dataset.recAdd)].item,exists=archived(x);if(exists){openDetail(exists.id);return;}openEditor(null,x.type,{...x,id:'',status:'planned',score:0,progress:0,favorite:false});});
$$('[data-rec-like]').forEach(b=>b.onclick=()=>{const x=recommendationResults[Number(b.dataset.recLike)].item,input=$('#recommend-form [name=like]');if(input)input.value=x.title;$('#recommend-result').scrollIntoView({behavior:'smooth'});runRecommendations({...params,likeId:isLibrary?x.id:'',likeItem:isLibrary?null:x,round:0,skip:[]});});
$$('[data-rec-seen]').forEach(b=>b.onclick=()=>{const x=recommendationResults[Number(b.dataset.recSeen)].item,select=document.createElement('select');select.className='rec-score';select.setAttribute('aria-label',x.title+' için puan');select.innerHTML='<option value="" selected disabled>Puanın?</option><option value="0">Puansız ekle</option>'+[10,9,8,7,6,5,4,3,2,1].map(n=>`<option value="${n}">${n} / 10</option>`).join('');select.onchange=async()=>{select.disabled=true;try{await server('addSeenItem',{...x,score:Number(select.value),progress:Number(x.totalProgress)||0,favorite:false});await refresh(true);toast('Arşivine tamamlandı olarak eklendi.','success');}catch(err){select.disabled=false;toast(err.message,'error');}};b.replaceWith(select);select.focus();});
$$('[data-rec-skip]').forEach(b=>b.onclick=()=>{const menu=$(`[data-dismiss-menu="${b.dataset.recSkip}"]`);if(menu)menu.hidden=!menu.hidden;});
$$('[data-skip-reason]').forEach(b=>b.onclick=async()=>{const idx=Number(b.dataset.skipI),reason=b.dataset.skipReason,r=recommendationResults[idx],x=r.item;b.disabled=true;try{await server('dismissRecommendation',{type:x.type,source:x.source,sourceId:x.sourceId,title:x.title,metadataJson:x.metadataJson,reason});out.recommendations=out.recommendations.filter(o=>o!==r);paintRecommendations();toast(reason==='known'?'Bu içerik gizlendi (zevk profilini etkilemedi).':reason==='genre'?'Gizlendi; bu tür daha belirgin şekilde geride kalacak.':reason==='long'?'Gizlendi; uzun içeriklere küçük ceza eklendi.':'Bu öneri gizlendi; benzer türler biraz geride kalacak.');}catch(err){b.disabled=false;toast(err.message,'error');}});
}
// Kartta gösterilecek tür, süre ve konu bilgisi.
function recommendationInfo(x){const m=parseMeta(x),total=Number(x.totalProgress)||0,minutes=Number(m.durationMinutes)||0;
const genres=[m.genres,m.categories].flatMap(v=>Array.isArray(v)?v:[]).slice(0,3).join(', ');
const length=x.type==='movie'?(minutes?minutes+' dk':''):x.type==='book'?(total?total+' sayfa':''):x.type==='novel'?(total?total+' cilt/bölüm':''):[total?total+' bölüm':'',minutes&&!['manga','manhwa'].includes(x.type)?minutes+' dk':''].filter(Boolean).join(' × ');
const synopsis=m.synopsis?(new DOMParser().parseFromString(String(m.synopsis).replace(/<br\s*\/?>/gi,' '),'text/html').body.textContent||'').replace(/\s+/g,' ').trim():'';
return {details:[genres,length].filter(Boolean).join(' · '),synopsis};}
const recTitleKey=value=>String(value||'').trim().toLocaleLowerCase('tr').replace(/ı/g,'i');
async function runRecommendations(params){
const request=++recommendationRequest,button=()=>$('#recommend-form [type=submit]');
if(button()){button().disabled=true;button().textContent='Zevkine uygun içerikler aranıyor…';}
$$('#rec-again,#rec-general,[data-rec-like]').forEach(b=>b.disabled=true);
try{const out=await server('getPersonalRecommendations',params);
if(request!==recommendationRequest||state.view!=='recommend')return;
if(params.round&&!(out.recommendations||[]).length){toast('Gösterilecek başka yeni öneri kalmadı.');paintRecommendations();return;}
lastRecommendationRun={out,params,shown:12};paintRecommendations();
}catch(err){if(request===recommendationRequest&&state.view==='recommend'){if(params.round||params.likeItem){toast(err.message,'error');paintRecommendations();}else $('#recommend-result').innerHTML=emptyHtml('Öneriler getirilemedi',esc(err.message));}}
finally{if(request===recommendationRequest&&button()){button().disabled=false;button().textContent='Bana özel öneriler getir';}}
}
function renderRecommend(){
$('#content').innerHTML=`<div class="page-head"><div><span class="eyebrow">ZEVKİNE GÖRE KEŞFET</span><h1>Ne izlesem / okusam?</h1><p>Puanların, favorilerin, ilerleme oranın ve bıraktığın içeriklerden sana özel öneriler.</p></div></div><section class="panel"><form id="recommend-form" class="recommend-form"><label>Kategori<select name="type">${Object.entries(TYPES).map(([t,l])=>`<option value="${t}">${l}</option>`).join('')}</select></label><label>Nereden?<select name="scope"><option value="new">Yeni içerikler keşfet</option><option value="planned">Yalnızca planlananlarım</option><option value="library">Listemdekiler (Planlanan / Devam / Beklemede)</option></select></label><label>Tür / etiket<select name="genre"><option value="">Tümü</option></select></label><label>Şuna benzesin<input name="like" list="rec-like-list" autocomplete="off" placeholder="İsteğe bağlı başlık"><datalist id="rec-like-list"></datalist></label><label>Yıl aralığı<span class="rec-year-row"><input name="yearFrom" type="number" min="1950" max="2035" placeholder="Min" aria-label="Minimum yıl"><input name="yearTo" type="number" min="1950" max="2035" placeholder="Maks" aria-label="Maksimum yıl"></span></label><label>En fazla dakika<input name="maxMinutes" type="number" min="1" placeholder="Sınır yok"></label><label>Maks. bölüm / sayfa<input name="maxUnits" type="number" min="1" placeholder="Sınır yok"></label><label>Minimum puan<input name="minScore" type="number" min="0" max="10" step="0.5" value="0"></label><label><span>Benzer ↔ Keşfet · <output id="rec-diversity-value">%30</output></span><input name="diversity" type="range" min="0" max="100" value="30" title="Sağa kaydırdıkça gizli cevherler ve çeşitlilik artar"></label><label class="rec-gems-wrap"><input name="hiddenGems" type="checkbox"> Az bilinen cevherler</label><details class="rec-exclude"><summary id="rec-exclude-summary">Hariç tut</summary><div id="rec-exclude-list" class="rec-chips"></div><button class="btn btn-small" type="button" id="rec-exclude-clear">Hepsini kaldır</button></details><label class="check"><input name="useGemini" type="checkbox"> Gemini ile sırala</label><button class="btn btn-primary" type="submit">Bana özel öneriler getir</button></form><p class="hint">Minimum puan: yeni keşiflerde kaynak puanı, listemdekilerde varsa kendi puanın. Keşfet kaydırıcısı sağa kaydıkça çeşitlilik ve gizli cevher ağırlığı artar. Gemini açıkken ilk 28 aday MMR öncesinde skorlanıp harmanlanır.</p><div id="rec-status" class="hint action-row"></div><details><summary>İsteğe bağlı Gemini bağlantısı</summary><p class="hint">Gemini öğrenci / Pro üyeliği API kotasından ayrıdır. AI Studio’da faturalandırma bağlı olmayan Free Tier projesinden anahtar oluştur. Gemini’ye yalnızca sevdiğin içeriklerin başlık, puan, tür bilgileri ve adayların özetleri gönderilir; notların ve hesap bilgilerin gönderilmez. Anahtar yalnızca bu sekmenin oturumunda tutulur. Bu cihazda günde en fazla 10 yeni sıralama isteği yapılır.</p><div class="action-row"><input id="gemini-key" class="field" type="password" autocomplete="off" placeholder="AI Studio API anahtarı"><button class="btn" id="gemini-save" type="button">Kaydet</button><button class="btn" id="gemini-remove" type="button">Bağlantıyı kaldır</button></div><label class="check"><input id="gemini-free" type="checkbox"> Projemin Free Tier olduğunu ve faturalandırma bağlı olmadığını doğruladım.</label><div class="gemini-model-row"><input id="gemini-model" class="field" type="text" placeholder="gemini-3.5-flash-lite" aria-label="Gemini model adı"><button class="btn btn-small" id="gemini-model-save" type="button">Modeli kaydet</button></div><p id="gemini-status" class="hint"></p><a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">AI Studio API anahtarı oluştur ↗</a></details></section><div id="recommend-result" aria-live="polite">${emptyHtml('Yeni hikâyeler seni bekliyor','Kategori seçip sana özel önerileri getir.')}</div>`;
const form=$('#recommend-form');
const saved=loadRecommendationForm();
['type','scope','maxMinutes','maxUnits','yearFrom','yearTo','minScore','diversity'].forEach(name=>{if(saved[name]!==undefined&&form.elements[name])form.elements[name].value=saved[name];});
if(saved.hiddenGems)form.elements.hiddenGems.checked=true;
const excluded=new Map((Array.isArray(saved.exclude)?saved.exclude:[]).map(label=>[recommendationGenreKey(label),label]));
const paintExcluded=()=>{$('#rec-exclude-summary').textContent='Hariç tut'+(excluded.size?' ('+excluded.size+'): '+[...excluded.values()].join(', '):' · istemediğin türler');$('#rec-exclude-clear').hidden=!excluded.size;};
const paintExcludeList=()=>{$('#rec-exclude-list').innerHTML=recommendationExcludeOptions(form.elements.type.value,excluded).map(([key,label])=>`<label><input type="checkbox" data-exclude="${attr(key)}" value="${attr(label)}"${excluded.has(key)?' checked':''}><span>${esc(label)}</span></label>`).join('');paintExcluded();};
const save=()=>saveRecommendationForm(form,[...excluded.values()]);
$('#rec-exclude-clear').onclick=()=>{excluded.clear();paintExcludeList();save();};
const likeItems=()=>{const type=form.elements.type.value;const reading=['manga','manhwa','novel'].includes(type);return state.items.filter(x=>reading?['manga','manhwa','novel'].includes(x.type):x.type===type);};
const syncFields=wanted=>{$('#rec-like-list').innerHTML=likeItems().map(x=>`<option value="${attr(x.title)}"></option>`).join('');const type=form.elements.type.value,genre=form.elements.genre,groups=recommendationGenreOptions(type,form.elements.scope.value),options=groups.flatMap(g=>g.list);genre.innerHTML='<option value="">Tümü</option>'+groups.map(g=>`<optgroup label="${attr(g.title)}">${g.list.map(o=>`<option value="${attr(o.value)}">${esc(o.label)}</option>`).join('')}</optgroup>`).join('');genre.value=options.some(g=>g.value===wanted)?wanted:'';const timed=['anime','movie','series','kdrama'].includes(type);form.elements.maxMinutes.closest('label').hidden=!timed;if(!timed)form.elements.maxMinutes.value='';const hasUnits=type!=='movie';form.elements.maxUnits.closest('label').hidden=!hasUnits;if(!hasUnits)form.elements.maxUnits.value='';$('#rec-diversity-value').textContent='%'+form.elements.diversity.value;paintExcludeList();};
syncFields(saved.genre);
// Güncel AniList etiketleri gelince listeyi tazele (seçim korunur).
window.MVGenres.loadAniListTags().then(fresh=>{if(fresh&&form.isConnected)syncFields(form.elements.genre.value||saved.genre);});
form.elements.type.onchange=()=>{form.elements.like.value='';syncFields(form.elements.genre.value);};
form.elements.scope.onchange=()=>syncFields(form.elements.genre.value);
form.oninput=form.onchange=e=>{const t=e.target;if(t===form.elements.diversity)$('#rec-diversity-value').textContent='%'+t.value;
if(t.dataset.exclude){if(t.checked){excluded.set(t.dataset.exclude,t.value);if(recommendationGenreKey(form.elements.genre.value)===t.dataset.exclude)form.elements.genre.value='';}else excluded.delete(t.dataset.exclude);paintExcluded();}
// Tür olarak seçilen bir şey aynı anda hariç kalamaz.
if(t===form.elements.genre&&excluded.delete(recommendationGenreKey(t.value)))paintExcludeList();
save();};
if(lastRecommendationRun){form.elements.like.value=lastRecommendationRun.out.basis||'';paintRecommendations();}
const req=++recommendationRequest;server('getGeminiRecommendationConfig').then(config=>{if(req!==recommendationRequest||state.view!=='recommend')return;$('#gemini-model').value=config.model||'gemini-3.5-flash-lite';$('#gemini-status').textContent=config.configured?'Gemini anahtarı kayıtlı. Model: '+config.model:'Gemini bağlı değil; ücretsiz benzerlik önerileri hazır.';}).catch(()=>{});
recommendMaintenance();
$('#gemini-save').onclick=async()=>{const btn=$('#gemini-save');btn.disabled=true;try{await server('setGeminiRecommendationKey',$('#gemini-key').value,$('#gemini-free').checked);$('#gemini-key').value='';$('#gemini-status').textContent='Anahtar kaydedildi. Gemini ile sırala seçeneğini kullanabilirsin.';}catch(e){toast(e.message,'error');}finally{btn.disabled=false;}};
$('#gemini-remove').onclick=async()=>{try{await server('removeGeminiRecommendationKey');$('#gemini-status').textContent='Gemini bağlantısı kaldırıldı.';form.elements.useGemini.checked=false;}catch(e){toast(e.message,'error');}};
$('#gemini-model-save').onclick=async()=>{try{const m=await server('setGeminiRecommendationModel',$('#gemini-model').value);$('#gemini-model').value=m;toast('Gemini modeli kaydedildi: '+m,'success');}catch(e){toast(e.message,'error');}};
form.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(form));values.useGemini=form.elements.useGemini.checked;values.hiddenGems=form.elements.hiddenGems.checked;values.exclude=[...excluded.values()];
const wanted=recTitleKey(values.like);delete values.like;
if(wanted){const run=lastRecommendationRun,match=likeItems().find(x=>recTitleKey(x.title)===wanted);
if(match)values.likeId=match.id;
else if(run&&run.params.likeItem&&recTitleKey(run.params.likeItem.title)===wanted)values.likeItem=run.params.likeItem;
else{toast('“Şuna benzesin” için listeden arşivindeki bir başlığı seç.','error');return;}}
runRecommendations(values);
// Telefonda form uzun: sonuçlar görünsün diye aşağı kaydır.
if(window.matchMedia('(max-width:760px)').matches)$('#recommend-result').scrollIntoView({behavior:'smooth',block:'start'});};
}

function downloadFile(out){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out.content],{type:out.mimeType}));a.download=out.filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
window.mvRefresh = refresh;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
init();
})();


(() => {
'use strict';
const q = (s, r) => (r || document).querySelector(s);
const qa = (s, r) => Array.from((r || document).querySelectorAll(s));
const call = (fn, ...args) => window.MediaVault.call(fn, ...args);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setField(form, name, value){ const el=form.elements[name] || q('[name="'+name+'"]',form); if(!el) return; el.value=value == null ? '' : value; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }
function attachForm(form){
if(!form || form.dataset.mvAutoSearch) return;
const title=form.elements.title || q('input[placeholder*="Başlık"],input[name="title"]',form); const type=form.elements.type || q('select[name="type"]',form);
if(!title || !type) return; form.dataset.mvAutoSearch='1';
const box=document.createElement('div'); box.id='mv-auto-results'; box.style.cssText='grid-column:1/-1;display:none;margin:-4px 0 12px';
(title.closest('.form-group') || title.parentElement).after(box);
let timer=0, request=0;
const run=()=>{ const n=++request; const text=title.value.trim(); if(text.length<2){box.style.display='none';box.innerHTML='';return;} box.style.display='block'; box.innerHTML='<div class="hint">İnternetten aranıyor…</div>'; call('searchMetadataWithStatus',text,type.value,(q('#metadata-provider',form)||{}).value||'auto',form.elements.id.value).then(response=>{ const results=response.items||[]; if(n!==request || !form.isConnected)return; if(!results.length){box.innerHTML='<div class="hint">'+esc(response.notice||'Sonuç bulunamadı. Manuel kayıt yapabilirsiniz.')+'</div>';return;} box.innerHTML='<div class="hint" style="margin-bottom:6px">Doğru içeriği seç:</div><div style="display:flex;flex-wrap:wrap;gap:8px">'+results.slice(0,8).map((x,i)=>'<button type="button" class="btn mv-result" data-i="'+i+'" style="display:flex;align-items:center;gap:8px;text-align:left">'+(x.imageUrl?'<img src="'+esc(x.imageUrl)+'" style="width:28px;height:40px;object-fit:cover;border-radius:4px">':'')+'<span><strong>'+esc(x.title)+'</strong><small style="display:block;color:#aeb5c5">'+esc(x.year || '')+(x.totalProgress?' · '+x.totalProgress+' bölüm':'')+'</small></span></button>').join('')+'</div>'; if(response.notice)box.insertAdjacentHTML('afterbegin','<p class="hint">'+esc(response.notice)+'</p>');qa('.mv-result',box).forEach(btn=>btn.addEventListener('click',()=>{const x=results[Number(btn.dataset.i)]; ['title','originalTitle','year','totalProgress','imageUrl','source','sourceId','externalUrl'].forEach(k=>{const field=form.elements[k];if(x[k]!==undefined && field)field.value=x[k];}); setField(form,'metadataJson',JSON.stringify(x.metadataJson || {})); box.style.display='none'; form.dataset.metadataSelected='true'; })); }).catch(err=>{if(n!==request || !form.isConnected)return;box.innerHTML='<div class="hint">Arama yapılamadı: '+esc(err.message || err)+'</div>';}); };
q('#metadata-provider',form).addEventListener('change',()=>{request++;clearTimeout(timer);run();});
title.addEventListener('input',()=>{request++;clearTimeout(timer);timer=setTimeout(run,550);}); type.addEventListener('change',()=>{request++;clearTimeout(timer);['sourceId','externalUrl','metadataJson','imageUrl','originalTitle','year','totalProgress'].forEach(k=>{if(form.elements[k])form.elements[k].value=k==='metadataJson'?'{}':'';});form.elements.source.value='manual';timer=setTimeout(run,200);});
}
const observer=new MutationObserver(()=>{const form=q('#item-form,form.item-form');if(form)attachForm(form);}); observer.observe(document.body,{childList:true,subtree:true});
setTimeout(()=>{const form=q('#item-form,form.item-form');if(form)attachForm(form);},300);
})();

