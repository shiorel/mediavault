# Media Vault · GitHub Pages

Anime, manga, kitap, film, dizi ve K-Drama için Türkçe kişisel medya arşivi.

## Kullanım

Siteyi açıp **Yeni Ekle** ile içerik ekleyin. Başlığı yazınca ücretsiz kaynaklardan kapak ve bilgiler aranır. Servis kullanılamıyorsa manuel kayıt her zaman kullanılabilir.

Kayıtlar bu cihazın bu tarayıcısında **IndexedDB** veritabanına kaydedilir. Site herkese açıktır. Kütüphane yalnızca sen istersen, aşağıdaki GitHub yedeğiyle senin gizli depona gönderilir. Cihazlar arası eşitleme isteğe bağlıdır ve aynı gizli depo üzerinden yapılır. Google hesabıyla giriş yoktur. Başka cihaza taşımak için **İçe / Dışa Aktar → Tam yedek** dosyasını indirin, hedef cihazda JSON içe aktarın. Tarayıcı site verilerini silmek kayıtları da siler; düzenli yedek alın.

## Öneri sistemi notları

- AniList etiketleri kayıt eklenirken saklanır; eski kayıtlar için “Ne izlesem / okusam?” ekranı açılınca eksik etiketler arka planda tamamlanır (kayıt tarihini ve aktivite günlüğünü değiştirmez).
- AniList benzerlik grafı ana kaynaktır. AniList istekleri hata verirse yalnızca başarısız benzerlik istekleri için ücretsiz Tenrai yedeği denenir; iki ardışık AniList hatasında 5 dakika boyunca devre kesici uygulanır. AniList'in başarılı ama boş yanıtı hata sayılmaz. Tenrai, Jikan v4 uyumlu geçiş API'sidir; yedek önerilerde etiket bulunmayabileceğinden tür/tema ve puan sinyalleri kullanılır. Yedek havuzlar 2 saat saklanır, ayrıntılar en fazla 7 gün önbelleklenir. Bu yedek yoluna yalnızca MAL kimliği olan, seçilmiş en fazla 3 kitaplık öğesi gönderilir; puan, not ve kütüphanenin tamamı gönderilmez. MAL kimliği yoksa başlıkla arama yapılmaz.
- Dış API cevapları IndexedDB’de önbelleklenir (ham cevaplar 3 gün, aday havuzu 24 saat). AniList istekleri dakikada yaklaşık 65 ile sınırlanır. Önbellek yedeğe girmez; **“İlgilenmiyorum” listesi** tam yedeğe ve JSON dışa aktarmaya dahildir. Ekrandaki “Öneri önbelleğini temizle” düğmesiyle sıfırlanabilir.
- “Benzer ↔ Keşfet” kaydırıcısı yalnızca sıralamadaki çeşitliliği değiştirir, yeni istek atmaz.
- Tür listesi seçilen kategoriye göre oluşur; en fazla 30 öneri 12’şerli gösterilir. “Hariç tut” ile işaretlenen türler önerilmez. “Şuna benzesin” veya karttaki “Buna benzer” tek bir başlığa göre öneri getirir; “Farklı öneriler getir” gösterilenleri atlayıp yeni adaylar arar; “İzledim/Okudum” kaydı bitirme tarihi atamadan arşive ekler.
- Film/dizi keşfinde TMDB anahtar kelimeleri de eşleştirilir; TVmaze veya elle eklenen kayıtlar başlık ve yılla TMDB’de bulunup tohum olarak kullanılır. MAL’dan aktarılan anime/mangaların eksik türleri AniList’ten tamamlanır. Form seçimleri tarayıcıda hatırlanır, sonuçlar sayfa yenilenene kadar korunur.

## Desteklenen işlevler

- Kayıt ekleme, düzenleme, silme; favoriler, puanlar, ilerleme ve toplu düzenleme.
- Kategori, durum, etiket, tür, yıl ve puan filtreleri.
- MyAnimeList XML/XML.GZ ve önceki Media Vault JSON yedeklerini içe aktarma.
- JSON/CSV dışa aktarma; aktivite günlüğünü içeren tam JSON yedeği.
- İstatistikler, yıllık özet ve paylaşılabilir özet görseli.
- AniList/Tenrai/Kitsu, Google Books/Open Library, TMDB ve ücretsiz yedek kaynaklarla metadata arama. Jikan'ın herkese açık API'si 1 Ekim 2026'da kapandığı için bu uygulamada Tenrai kullanılır.
- Kişiselleştirilmiş keşif ve planlanan içeriklerden öneri.
- Öneri sistemi: puanların kendi ortalamana göre normalize edildiği, bırakılanların ve “İlgilenmiyorum” denenlerin negatif sinyal sayıldığı, son kayıtların daha ağır bastığı bir zevk profili; AniList etiketleri (nadir etiketlere daha çok ağırlık), kullanıcı oylu “benzer başlıklar” grafı, aynı yazar/stüdyo adayları, Bayes düzeltmeli kaynak puanı ve MMR ile çeşitlendirme. Her önerinin altında nedeni yazar. Hepsi ücretsiz ve tarayıcıda çalışır; Gemini isteğe bağlı kalır.
- Yayın takvimi; takvim uygulamasına aktarılabilen ICS hatırlatmaları.

## İsteğe bağlı bağlantılar

TMDB Read Access Token **Ayarlar** ekranından girilir ve bu tarayıcının site verilerinde kalıcı olarak saklanır. Edge kapatılıp açıldığında yeniden girilmesi gerekmez; **Tokenı kaldır** düğmesiyle veya tarayıcının site verileri temizlenerek silinebilir. Önceki sürümde açık sekmede saklanan token, sayfa yenilendiğinde otomatik taşınır. Gemini API anahtarı öneri ekranından girilir ve yalnızca sekmenin oturumunda saklanır. Anahtarlar kaynak dosyalarına yazılmaz. Dış API’lerin erişim, tarayıcı CORS ve kota koşulları değişebilir. Anahtarsız temel kütüphane işlevleri çalışır. Gemini seçilirse tercih başlıkları/puanları/türleri ve aday özetleri Google’a gönderilir. Günlük sınır bu cihaz için geçerlidir.

Apps Script sürümündeki Google Drive yedeği indirme olarak uyarlandı. Drive kapak önbelleği kaldırıldı. Takvim hatırlatması dış takvime doğrudan yazılmaz: indirilen ICS dosyasını takvim uygulamanıza aktarın. Uygulamada hatırlatma işaretini kapatmak dış takvimdeki etkinliği silmez.

## Yayın

Depo kökünde `index.html`, `styles.css`, `app.js`, `storage.js` ve `.nojekyll` bulunur. Derleme veya paket kurulumu gerekmez. GitHub **Settings → Pages → Deploy from a branch → main → /(root)** ayarıyla yayınlanır.

Göreli dosya yolları hem `kullanici.github.io/mediavault/` hem özel alan adlarında çalışır.

Resmî yayın belgesi: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Telefonda kullanım

- Android (Chrome): siteyi aç → ⋮ menüsü → **Ana ekrana ekle**.
- iPhone (Safari): siteyi aç → Paylaş → **Ana Ekrana Ekle**.

Telefondaki arşiv bilgisayardakinden ayrıdır. Bilgisayarda **İçe / Dışa Aktar → Tam yedek** al, dosyayı telefona gönder ve **JSON yedeğini geri yükle** ile içe aktar. iPhone'da ana ekrana eklenen uygulama Safari'den ayrı depolama kullanır; yedeği ana ekrandaki uygulamanın içinden yükle.

## GitHub'a günlük yedek

1. Gizli (Private) bir depo oluştur, örneğin `mediavault-yedek`.
2. Yalnızca bu depoya erişen, **Contents: Read and write** izinli bir fine-grained token oluştur.
3. Sitede **İçe / Dışa Aktar → GitHub'a günlük yedek** bölümünden bağla.

- Yedek, site açıkken günde bir kez alınır. Siteyi açmadığın gün yedek alınmaz.
- Her cihaz kendi dosyasına yazar (`yedek-bilgisayar.json`, `yedek-telefon.json`). Eski günler deponun commit geçmişinde durur ve aynı ekrandan geri yüklenebilir.
- Geri yükleme mevcut arşivle birleştirir; silinenleri silmez.
- Herkese açık depoya yedek gönderilmez. Token yalnızca bu tarayıcıda saklanır ve yedek dosyasına yazılmaz. Tokenın süresi dolunca yenisiyle tekrar bağla.

## Cihazlar arası eşitleme

Her cihazı aynı gizli depoya bağlayıp **Eşitlemeyi aç**'a bas. Değişiklikler birkaç saniye içinde gönderilir; diğer cihaz açılışta, ekrana dönünce ve iki dakikada bir çeker.

- İlk açılışta iki cihazın kayıtları birleşir; aynı içerik tek kayda iner. Eşitleme açılmadan önce sildiğin bir kayıt, diğer cihazda duruyorsa geri gelir.
- Aynı kaydın farklı alanlarını iki cihazda değiştirirsen ikisi de korunur; aynı alanı değiştirirsen daha yeni düzenlenen kayıt kazanır.
- Kayıtların yarısından fazlasını silecek bir eşitleme durdurulur ve onay ister.
- API anahtarları (TMDB tokenı, Gemini anahtarı) eşitlenmez. Eşitleme dosyası `esitleme.json`; eski halleri commit geçmişinde durur.
