# OyunSes: yapay zekâ asistanları için proje rehberi

Bu dosyayı her işe başlamadan önce baştan sona oku. Codex, Claude ve diğer kod asistanları için yazıldı.
Proje sahibi Türkçe konuşuyor; ona Türkçe ve teknik terimleri açıklayarak yaz.

## Proje ne?

OyunSes, iki arkadaşın oyun oynarken kullandığı, Discord benzeri bir **Windows masaüstü uygulaması** (Electron). Aynı arayüzün **web / telefon sürümü** de var: https://glr-123.github.io/oyunses/ (telefonda "Ana ekrana ekle" ile uygulama gibi açılır).
- Sunucular, yazı kanalları (mesaj, resim, tepki, yanıt, dizi, sabitleme, arama), ses kanalları
- Arkadaşlar, özel mesajlar, sesli/görüntülü arama, engelleme
- Ekran paylaşımı, kamera (filtre ve arka plan bulanıklaştırma), ses panosu
- Oyun üstü pencere (overlay), "Birlikte İzle" (köşede film/YouTube, iki kişide eşzamanlı)
- Türkçe/İngilizce arayüz, otomatik güncelleme

Ses ve görüntü bilgisayarlar arasında doğrudan gider (PeerJS / WebRTC). Hesaplar, mesajlar ve durum bilgisi Firebase'de durur.

## Dosyalar

| Dosya | Ne yapar |
|---|---|
| `main.js` | Electron ana süreci: pencereler, sistem tepsisi, kısayollar, bildirimler, Google girişi, otomatik güncelleme, overlay ve köşe video penceresi, hata kaydı |
| `preload.js` | Arayüzün kullandığı `window.native.*` köprüsü (IPC) |
| `index.html` | Bütün ekranlar ve pencereler (tek sayfa). Betik sırası önemli: peerjs, firebase, app, chat, emoji, ui, sounds, camfx, invite, server, rc, icons, i18n |
| `style.css` | Bütün görünüm |
| `app.js` | Ana mantık: giriş, hesap, sunucular, ses odaları (`joinRoom`, `leaveVoice`), aramalar (`startCall`, `onRing`), arkadaşlar, özel mesajlar (`openDm`, `renderDm`), Birlikte İzle (`pipSetSource`), ayarlar, kısayollar. Genel durum `st`, kalıcı ayarlar `S` (localStorage) |
| `chat.js` | Yazı kanalları ve kategoriler (durum: `CH`) |
| `ui.js` | Ses ekranı kişi kartları, bağlantı kalitesi, özel mesaj üst şeridi ve profil paneli, engelleme, sohbet içi arama bandı, alt kontrol çubuğu menüleri (`ddOpen`), Esc ile pencere kapatma |
| `server.js` | Sunucu şablonu (yeni sunucunun hazır kanalları), sunucu adı menüsü, davet penceresi, sunucu ayarları, #hakkında kartı, sadece sahibin yazabildiği kanallar (`ro`) |
| `rc.js` | Uzaktan kontrol, arayüz tarafı: Kontrol iste düğmesi, izin penceresi, fare/klavye olaylarını gönderme (`rc-*` veri kanalı mesajları) |
| `remote.js` | Uzaktan kontrol, ana süreç: izin sonrası fare/klavyeyi Windows'ta uygular (koffi + user32.dll), kırmızı şerit, Ctrl+Shift+X ile durdurma |
| `invite.js` | Ses kanalına arkadaş çağırma (`vinvite/` yolu, çağır menüsü, gelen çağrı penceresi) |
| `sounds.js` | Ses panosu: sesler dosya değil, Web Audio ile üretilir. Özel sesler localStorage'da durur |
| `camfx.js` | Kamera filtreleri ve arka plan (MediaPipe, `lib/mediapipe/`) |
| `emoji.js` | Emoji seçici |
| `icons.js` | SVG simgeler (`data-icon="ad"`) |
| `i18n.js` | İngilizce çeviri sözlüğü. Arayüz Türkçe yazılır, yazılar ekranda çevrilir. Yeni bir yazı eklersen İngilizcesini `I18N_EN` sözlüğüne de ekle |
| `web.js` | Sadece web paketinde: tarayıcıda `window.native` yerine geçer (bildirim, Google girişi açılır pencereyle, kısayol/overlay/uzaktan kontrol yok). `window.IS_WEB`, `window.IS_MOBILE` |
| `web/` | Web paketine giren ek dosyalar: `manifest.webmanifest`, `sw.js` (service worker), simgeler |
| `build/web.js`, `build/web-deploy.js` | Web paketini `dist-web/`e üretir; `gh-pages` dalına gönderir (GitHub Pages yayınlar) |
| `lib/` | Paketlenmiş kütüphaneler. `lib/firebase.js`, `src/fb-entry.js` dosyasından esbuild ile üretilir |
| `firebase-database-rules.json` | Firebase Realtime Database kuralları (kopya). Gerçek kurallar Firebase konsolunda; değişirse proje sahibine söyle |
| `build/` | Derleme kancaları (`beforePack.js`, `afterPack.js`) |
| `.github/workflows/release.yml` | Otomatik derleme ve yayın. **Bu dosyayı değiştirme** |
| `test/` | Otomatik testler (aşağıda) |
| `GELISTIRICI_NOTLARI.md` | Ayrıntılı geliştirici notları |

## Kesin kurallar

1. **Çalışan hiçbir özelliği bozma, silme ya da işlevsiz bırakma.** Bir şeyi değiştirmeden önce nerede kullanıldığını ara.
2. **Depo herkese açık.** İçine şifre, anahtar, OAuth "client secret", token ya da kişisel bilgi (e-posta adresi vb.) koyma. Firebase web ayarları (apiKey vb.) zaten herkese açık olabilir, sorun değil.
3. **Discord'un adını, logosunu, simgelerini, seslerini veya yazı tipini kopyalama.** Düzen benzer olabilir; görünüm OyunSes'in kendisine ait kalmalı.
4. Sahte kullanıcı, örnek veri ya da hiçbir şey yapmayan "demo" düğmesi koyma (testler hariç).
5. Arayüz yazıları Türkçe. Yeni yazının İngilizcesini `i18n.js` dosyasına ekle.
6. `.github/workflows/release.yml` dosyasını değiştirme; yayın oradan çalışıyor.
7. Electron'da `prompt()` çalışmaz. Yazı sormak için `askText(başlık, değer)` kullan. `alert()` yerine `toast()`.
8. Kullanıcı içeriğini (mesaj, ad, kanal adı) HTML olarak basma; `textContent` kullan.

## Yayınlama (güncelleme gönderme)

`main` dalına gönderilen her değişiklik GitHub Actions ile derlenir ve GitHub Releases'e yayınlanır. Kullanıcıların uygulaması yeni sürümü kendisi bulur.

1. `package.json` içindeki `"version"` değerini artır (örnek: `1.9.3` → `1.9.4`). **Sürüm artmazsa güncelleme gitmez.**
2. Yeni bir `.js` dosyası eklediysen `package.json` → `build.files` listesine de ekle; yoksa kurulum dosyasına girmez ve uygulama açılmaz.
3. Sözdizimi kontrolü: `for f in *.js; do node --check $f; done`
4. Testleri çalıştır (aşağıda).
5. Değişikliği bir Pull Request olarak aç (ya da proje sahibi izin verdiyse doğrudan `main`'e gönder). Birleşince yayın kendiliğinden başlar. İlerlemeyi GitHub'da Actions sekmesinden görebilirsin.

6. **Web / telefon sürümünü de güncelle:** `npm run web:deploy` (dist-web üretir ve `gh-pages` dalına gönderir; GitHub Pages birkaç dakikada yayınlar). Telefonu bozmamak için dar ekran düzeni `style.css` sonundaki `@media (max-width:760px)` bölümündedir; tarayıcıda olmayan Electron özelliklerini `if (window.IS_WEB)` ile koru.

Commit mesajları Türkçe ve kısa olsun, sürümle başlasın: `1.9.4: ayarlara mesaj sesi seçimi eklendi`

## Testler

Testler gerçek uygulamayı iki kopya olarak açar (Emre ve Ali), sahte bir Firebase (`test/mock-server.js`) ve yerel bir PeerJS sunucusu kullanır. Birbirlerine mesaj atar, arar, ekran ve kamera açarlar.

```bash
npm ci
npm i --no-save playwright-core peer ws
test/hepsini-calistir.sh          # Linux'ta xvfb-run gerekir: apt install xvfb
```

| Test | Kapsadığı yer |
|---|---|
| `test17.js` | Yazı kanalları, kategoriler, bahsetme, tepki, yanıt, düzenleme, sabitleme, dizi, dosya, galeri, arama |
| `test11.js` | Arkadaşlar, özel mesaj, sesli arama (bağlan, kapat, reddet, iptal, rahatsız etmeyin) |
| `test12.js` | Hesaplar: kullanıcı adı ve şifre, Google bağlantısı |
| `test14.js` | Birlikte İzle: dosya ve YouTube eşzamanlama, yayını köşe pencerede açma |
| `test18.js` | Ses kartları, bağlantı kalitesi, özel mesaj profili, YENİ çizgisi, arama bandı, engelleme, emoji seçici, dil değiştirme |
| `test19.js` | Alt kontrol çubuğu, menüler, ses panosu, kişi menüsü, kamera filtreleri ve arka plan |
| `test20.js` | Ses kanalına çağırma (üç kişi): çağır menüsü, kabul, reddet, cevapsız, sunucuda olmayan arkadaş, engelli kişi |
| `test21.js` | Sunucu şablonu: hazır kanallar, #hakkında kartı, sadece sahibin yazdığı kanallar, sunucu menüsü, davet penceresi, eski sunuculara eksik kanal ekleme |
| `test22.js` | Uzaktan kontrol: Kontrol iste düğmesi (sadece tüm ekran), izin penceresi, reddet/izin ver, fare-tıklama-kaydırma-klavye iletimi, geri alma, paylaşım kapanınca ve sesten çıkınca bitme, 30 sn zaman aşımı. `OYUNSES_RC_TEST=1` ile hareketler uygulanmadan kaydedilir |
| `test23.js` | Web / telefon sürümü: web paketini üretip yerel sunucuda telefon boyutunda açar; giriş, soldan açılan menü, mesaj, ses kanalı, kamera, özel mesaj — bilgisayardaki uygulamayla birlikte |
| `rehber.js` | Test değil: her düğmeye basıp ekran görüntüsü alır (`test-output/rehber/`). `python3 test/rehber-sayfa.py` bunlardan resimli bir rehber sayfası üretir |

Her test adım adım sonuç yazar. Sonunda `no errors` görünmeli; `FAIL` ya da `PAGEERROR` varsa bir şey bozulmuş demektir. Linux'ta arka plan bulanıklaştırma için grafik gerekir; `test19.js` bunu `--use-angle=swiftshader` ile sağlar.

Testlerde sahte giriş için uygulama localStorage'da `oyunses-mock` anahtarını görür ve Firebase yerine `test/mock-backend.js` kullanır. Bu yalnızca test içindir.

## İş bölümü

Proje sahibi bu projede birden fazla yapay zekâyla sırayla çalışıyor. Bu yüzden:
- Aynı anda tek bir asistan çalışır. İşe başlamadan önce `main` dalının son hâlini çek.
- Yaptığın işi Pull Request açıklamasında kısaca ve Türkçe anlat: ne değişti, nasıl test edildi, eksik kalan ne.
- Büyük bir değişiklikten sonra `GELISTIRICI_NOTLARI.md` dosyasını güncelle.
