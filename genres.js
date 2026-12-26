// "Ne izlesem / okusam?" ekranındaki tür ve etiket listeleri.
(() => {
'use strict';
const pairs = text => text.split('|').map(row => row.split(':'));
// Film / dizi: TMDB tür kimlikleri (movie, tv). Kimliği olmayanlar İngilizce anahtar kelimeyle aranır.
const screen = [
  ['Aksiyon',28,10759,'action'],['Macera',12,10759,'adventure'],['Animasyon',16,16,'animation'],['Komedi',35,35,'comedy'],
  ['Suç',80,80,'crime'],['Belgesel',99,99,'documentary'],['Dram',18,18,'drama'],['Aile',10751,10751,'family'],
  ['Fantastik',14,10765,'fantasy'],['Bilim Kurgu',878,10765,'science fiction'],['Korku',27,0,'horror'],['Gizem',9648,9648,'mystery'],
  ['Romantik',10749,0,'romance'],['Gerilim',53,0,'thriller'],['Tarih',36,0,'history'],['Müzik',10402,0,'music'],
  ['Savaş',10752,10768,'war'],['Vahşi Batı',37,37,'western'],['Çocuk',0,10762,'children'],['Reality',0,10764,'reality show'],
  ['Pembe Dizi',0,10766,'soap opera'],['Talk',0,10767,'talk show'],['Haber',0,10763,'news'],['TV Filmi',10770,0,'tv movie']
];
const themes = pairs('psychological:Psikolojik|superhero:Süper kahraman|time travel:Zaman yolculuğu|time loop:Zaman döngüsü|space:Uzay|dystopia:Distopya|post-apocalyptic future:Kıyamet sonrası|zombie:Zombi|vampire:Vampir|supernatural:Doğaüstü|magic:Büyü|revenge:İntikam|serial killer:Seri katil|detective:Dedektif|spy:Casusluk|heist:Soygun|survival:Hayatta kalma|martial arts:Dövüş sanatları|sports:Spor|high school:Lise|coming of age:Büyüme hikâyesi|friendship:Arkadaşlık|medical:Tıp|lawyer:Hukuk|politics:Politika|biography:Biyografi|based on true story:Gerçek hikâye|slice of life:Yaşamdan kesitler|musical:Müzikal|disaster:Felaket');
// Anime / manga / manhwa / light novel: AniList etiket adları (aramada birebir kullanılır).
const animeTags = pairs('Isekai:Isekai (başka dünya)|Reincarnation:Reenkarnasyon|School:Okul|Shounen:Shounen|Seinen:Seinen|Shoujo:Shoujo|Josei:Josei|Magic:Büyü|Demons:İblisler|Gods:Tanrılar|Mythology:Mitoloji|Vampire:Vampir|Zombie:Zombi|Dragons:Ejderhalar|Super Power:Süper güç|Superhero:Süper kahraman|Martial Arts:Dövüş sanatları|Swordplay:Kılıç dövüşü|Samurai:Samuray|Ninja:Ninja|Military:Askerî|War:Savaş|Politics:Politika|Historical:Tarihî|Post-Apocalyptic:Kıyamet sonrası|Dystopian:Distopya|Cyberpunk:Cyberpunk|Space:Uzay|Time Manipulation:Zaman manipülasyonu|Survival:Hayatta kalma|Revenge:İntikam|Tragedy:Trajedi|Gore:Vahşet|Crime:Suç|Detective:Dedektif|Police:Polis|Assassins:Suikastçılar|Video Games:Video oyunları|Virtual World:Sanal dünya|Dungeon:Zindan|Cultivation:Cultivation|Villainess:Kötü kadın (Villainess)|Female Harem:Harem (kadın)|Male Harem:Harem (erkek)|Love Triangle:Aşk üçgeni|Coming of Age:Büyüme hikâyesi|Iyashikei:Iyashikei (huzur veren)|Parody:Parodi|Food:Yemek|Idol:İdol|Band:Müzik grubu|Work:İş hayatı|Medicine:Tıp|Female Protagonist:Kadın başkarakter|Male Protagonist:Erkek başkarakter|Ensemble Cast:Kalabalık kadro|Urban Fantasy:Şehir fantezisi|Monster Girl:Canavar kız|Boys\' Love:Boys\' Love|Yuri:Yuri');
// Kitap: Google Books konu adları.
const books = pairs('Fiction:Roman / Kurgu|Classics:Klasikler|Fantasy:Fantastik|Science Fiction:Bilim kurgu|Mystery:Gizem / Polisiye|Thrillers:Gerilim|Horror:Korku|Romance:Romantik|Historical Fiction:Tarihî roman|Adventure:Macera|Crime:Suç|Drama:Tiyatro / Dram|Poetry:Şiir|Humor:Mizah|Short Stories:Öykü|Young Adult Fiction:Genç yetişkin|Juvenile Fiction:Çocuk kitabı|Comics & Graphic Novels:Çizgi roman|Biography & Autobiography:Biyografi / Otobiyografi|History:Tarih|Philosophy:Felsefe|Psychology:Psikoloji|Self-Help:Kişisel gelişim|Social Science:Sosyoloji|Political Science:Siyaset|Business & Economics:İş ve ekonomi|Science:Bilim|Technology & Engineering:Teknoloji|Computers:Bilgisayar|Religion:Din|Art:Sanat|Music:Müzik|Travel:Gezi|Cooking:Yemek|Health & Fitness:Sağlık|Education:Eğitim');

const CACHE = 'mv-al-tags', WEEK = 7 * 86400 * 1000;
let allTags = [], pending = null;
function cached(){try{const c=JSON.parse(localStorage.getItem(CACHE));return c&&Array.isArray(c.tags)?c:null;}catch{return null;}}
allTags = (cached() || {}).tags || [];
// AniList'in güncel etiket listesini haftada bir çek. Alınamazsa hazır liste kullanılır.
function loadAniListTags(){
  const c=cached();
  if(c&&Date.now()-c.at<WEEK&&c.tags.length)return Promise.resolve(false);
  if(!pending)pending=fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query:'{MediaTagCollection{name isAdult}}'})})
    .then(r=>r.ok?r.json():null).then(d=>{
      const tags=((d&&d.data&&d.data.MediaTagCollection)||[]).filter(t=>t&&t.name&&!t.isAdult).map(t=>String(t.name)).sort((a,b)=>a.localeCompare(b,'en'));
      if(!tags.length)return false;
      allTags=tags;try{localStorage.setItem(CACHE,JSON.stringify({at:Date.now(),tags}));}catch{}
      return true;
    }).catch(()=>false).finally(()=>{pending=null;});
  return pending;
}
window.MVGenres = Object.freeze({screen, themes, animeTags, books, loadAniListTags, get allTags(){return allTags;}});
})();
