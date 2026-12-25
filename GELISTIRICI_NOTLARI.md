# OyunSes — Geliştirici notları (devir teslim)

Windows için Discord benzeri sesli sohbet uygulaması. Sürüm: package.json içindeki `version`.

## Mimari
- **Electron** masaüstü uygulaması. Derleyici/paketleyici: electron-builder (NSIS kurulum, otomatik güncelleme: electron-updater + GitHub Releases).
- `main.js` — ana süreç: pencereler (ana pencere, overlay, "ekran içinde ekran" penceresi), global kısayollar, sistem tepsisi, Windows bildirimleri, Google girişi (sistem tarayıcısı + localhost:53682-53684 dönüş adresi, OAuth implicit flow, gizli anahtar yok), güncelleme akışı, hata kaydı (`%APPDATA%\OyunSes\oyunses-log.txt`).
- `preload.js` — `window.native` köprüsü (IPC).
- `app.js` — tüm arayüz mantığı (tek dosya, bölümler `// ---------- başlık ----------` ile ayrılmış).
- `index.html`, `style.css` — arayüz.
- `lib/peerjs.min.js` — WebRTC eşleştirme (PeerJS bulut sunucusu 0.peerjs.com). Ses/görüntü P2P mesh.
- `lib/firebase.js` — `src/fb-entry.js` dosyasından esbuild ile üretilir: `npx esbuild src/fb-entry.js --bundle --minify --format=iife --target=chrome120 --outfile=lib/firebase.js`
- Overlay ve EiE pencereleri `window.open('about:blank', ...)` ile açılır; ana pencereyle aynı kaynak olduğu için MediaStream doğrudan aktarılır. Ana süreç bunları tıklanmaz (setIgnoreMouseEvents), odak almaz, her zaman üstte yapar.

## Arka uç: Firebase (proje: oyunses-d7557, depo sahibinin Google hesabında)
- Auth: Google + E-posta/Şifre. Kullanıcı adı girişi = `kullaniciadi@kullanici.oyunses.app` sahte e-postasıyla şifre kimlik bilgisinin Google hesabına **bağlanması** (linkWithCredential). Aynı uid.
- Realtime Database (europe-west1). Kurallar: `firebase-database-rules.json` (konsolda Realtime Database > Rules'a yapıştırılır).
- Veri yolları: `users/{uid}` (name, photo, username), `usernames/{ad}`=uid, `status/{uid}`, `prefs/{uid}` (pins, mode), `userServers/{uid}/{sid}`, `servers/{sid}` (name, owner, members, channels), `presence/{sid}/{cid}/{uid}` (ses kanalındakiler + peerId), `friends/{uid}/{fuid}` ('in'|'out'|'friend'), `dms/{a_b}/messages`, `dmIndex/{uid}/{other}`, `ring/{callee}/{caller}`, `dmcall/{a_b}/{uid}`, `typing/{a_b}/{uid}`.
- Sunucu davet kodu = sunucu kimliği (8 karakter).

## Test
- `test/mock-backend.js` + `test/mock-server.js`: Firebase yerine yerel WebSocket sahte arka uç. Uygulamada `localStorage['oyunses-mock']` ayarlıysa kullanılır (pakete girmez).
- Testler Playwright (`playwright-core` `_electron`) ile birden fazla uygulama kopyası açılarak, yerel PeerJS sunucusu (`peer` paketi) ve sahte cihazlarla (`--use-fake-device-for-media-stream`) yapıldı.

## Yayınlama
1. `package.json` içinde `version` artır.
2. `main` dalına push et. GitHub Actions (`.github/workflows/release.yml`, windows-latest) kurulum dosyasını derleyip GitHub Releases'e yayınlar. `build/beforePack.js` yayın kaydını önceden açar (eşzamanlı yükleme çakışmasını önler). `build/afterPack.js` kullanılmayan büyük DLL'leri çıkarır.
3. Kullanıcıların uygulaması güncellemeyi indirir ve "Şimdi güncelle / Daha sonra" diye sorar.
- **Önemli:** Gizli anahtar (OAuth client secret vb.) depoya koyma; depo herkese açık ve GitHub push koruması engeller.

## Bilinen sınırlar
- P2P mesh: görüntülüde ~5-6, seste ~8-10 kişi.
- Firebase ücretsiz plan: 100 eşzamanlı bağlantı, 1 GB veri; dosya depolama (Storage) Blaze planı ister.
- Overlay oyuna enjekte edilmez; oyun "Kenarlıksız pencere" modunda olmalı.

## Planlanmış ama yapılmamış işler
Yazılı sunucu kanalları, roller/yetkiler, bas-konuş, soundboard, profil/kapak fotoğrafı, oyun algılama, etkinlikler/forum, moderasyon (ayrıntılı liste kullanıcının talimat dosyasında).

## Ayarlar (1.9.4)
- Ayarlar penceresi görünüm, erişilebilirlik, sistem ve dil/saat sayfalarıyla genişletildi. Bildirim ve sistem başlangıç seçenekleri ayrı sayfalara ayrıldı.
- Koyu/açık tema, büyük yazı, yüksek karşıtlık ve azaltılmış hareket tercihleri uygulamanın yerel ayarlarında saklanır.
- Dil seçimi ayrı sayfada durur. 12/24 saat biçimi sunucu sohbeti ve özel mesaj zaman damgalarında kullanılır; saat dilimi işletim sisteminden alınır.

## Gizlilik ve ses ayarları (1.9.5)
- Hesap e-postası varsayılan olarak maskelenir; kullanıcı ekrandan geçici olarak gösterebilir.
- Veri dışa aktarma; hesap, arkadaşlık, tercih, özel mesaj ve erişilebilen sunucu yazı kanalı verilerini JSON olarak indirir. Erişim hataları dosyada listelenir.
- Engellenen hesaplar yeni Gizlilik ve veriler sayfasından görülebilir ve engeli kaldırılabilir.
- Kanal mesajları yerel İşaretler listesine kaydedilebilir, buradan mesaja gidilebilir ve veri dışa aktarımına eklenir.
- Masaüstü bildirimleri mesaj, kanal etiketi, arkadaşlık ve arama türlerine göre ayrı yönetilir. Mesaj metni bildirim ve yerel bildirim yüzeylerinde gizlenebilir.
- Kanal görselleri hemen gösterilebilir, bulanıklaştırılabilir veya tıklamayla açılabilir.
- Ses giriş profilleri yankı engelleme, gürültü azaltma ve otomatik kazanç değerlerini yönetir; seçili mikrofon/hoparlör ve görüntü tercihleri tek işlemle varsayılana alınabilir.
- 2FA, telefon doğrulama, yaş/aile kontrolleri, abonelik ve faturalandırma için mevcut kimlik doğrulama/arka uç altyapısı bulunmadığından bu sürümde sahte arayüz eklenmez.

## 1.10.0 — Ses kanalına çağırma
- `invite.js`: ses kanalındayken alt çubuktaki "Ses kanalına arkadaş çağır" düğmesi ya da kişiye sağ tık → "Sese çağır".
- Veri yolu `vinvite/{çağrılan}/{çağıran}` (state: ringing/accepted/declined/missed, 30 sn). Firebase kuralı eklendi ve konsolda yayınlandı.
- Sunucuda olmayan arkadaşa özel mesajdan "Kanala katıl" bağlantılı davet gider; kabul edince sunucuya da üye olur.
- Engellenen kişiden gelen çağrı otomatik reddedilir; Rahatsız etmeyin modunda zil çalmaz. Kabul kısayolu: gelen arama kısayolu (Ctrl+Shift+A).

## 1.11.0 — Sunucu şablonu
- `server.js`: yeni sunucu her zaman BİLGİ (#hakkında, #duyurular), METİN KANALLARI (#genel), SES KANALLARI (Genel) ile açılır. Kanallar normal kanal gibi silinip yeniden adlandırılabilir.
- Eski sunuculara eksikler sahibi açınca bir kez eklenir (`servers/{sid}/tpl`). Silinen kanal geri gelmez; Sunucu ayarları → "Eksik standart kanalları ekle" ile geri eklenir.
- Kanal alanı `ro: true` → sadece sunucu sahibi yazar (Firebase kuralı `chan/.../messages` içinde de var). `about: true` olan kanalın başında sunucunun Hakkında kartı görünür (`servers/{sid}/about`).
- Davet kodu sol üstten kaldırıldı; sunucu adına tıklayınca açılan menüde. Arkadaşa özel mesajdan `sinvite` türünde "Sunucuya katıl" bağlantılı davet gider. Katılan üye #genel'e "sunucuya katıldı" mesajı bırakır.

## 1.12.0 — Uzaktan kontrol
- İzleyen, tüm ekran paylaşımının üstündeki "🖱️ Kontrol iste" ile istek yollar; paylaşan "İzin ver" derse fare/klavye hareketleri paylaşanın bilgisayarında uygulanır. Her izin tek seferlik; 30 sn cevap yoksa iptal.
- `rc.js` (arayüz) olayları veri kanalından `rc-in` olarak yollar; konum, videodaki görüntünün gerçek alanına göre 0-1 arası. Klavye fiziksel tuş koduyla (scan code) gider, karşı tarafın klavye düzeni kullanılır.
- `remote.js` (ana süreç) yalnızca `rc-start` sonrası çalışır; `koffi` ile `user32.dll` (SetCursorPos, mouse_event, keybd_event). Paylaşanın ekranında kırmızı şerit ve Ctrl+Shift+X ile durdurma; paylaşan fareyi oynatırsa uzaktan hareket 1,5 sn durur. Durunca basılı tuşlar bırakılır.
- Ekran kaynağının hangi monitör olduğu `get-sources` → `displayId` ile bilinir. Tek pencere paylaşımında düğme çıkmaz (`rc` bayrağı arama metadata'sında).
- `koffi` bağımlılığı eklendi; `asarUnpack` ile paket dışına açılır. Windows'un yönetici pencerelerine (UAC) ve Ctrl+Alt+Del ekranına uzaktan basılamaz.

## 1.12.1 — Uzaktan kontrolde takılan tuşlar
- Sorun: Windows tuşu (ve bazen Ctrl/Shift) karşı tarafta basılı kalıyordu; S'ye basınca arama açılıyor, yazı yazılmıyordu.
- Windows tuşu ve PrintScreen artık gönderilmiyor. İzleyen taraf basılı tuşları takip eder; fare ekrandan çıkınca, pencere odağı gidince ya da kontrol bitince hepsini bırakır. Bırakma olayı fare dışarıdayken de gönderilir.
- İzleyen taraf 400 ms'de bir basılı tuş listesini (`kh`) yollar; paylaşan taraf listede olmayanı bırakır, 1,5 sn hiçbir şey gelmezse kendisi bırakır. Kontrol bitince bu oturumda basılmış Shift/Ctrl/Alt bir kez daha bırakılır.
- Kırmızı şerit küçük bir "🖱️ X kontrol ediyor · Durdur" hapına dönüştü ve `setContentProtection` ile paylaşılan görüntüye girmiyor.

## 1.13.0 — Web ve telefon sürümü
- Adres: https://glr-123.github.io/oyunses/ (GitHub Pages, `gh-pages` dalı). Firebase Authentication → Yetkili alan adlarına `glr-123.github.io` eklendi.
- `build/web.js` masaüstü arayüz dosyalarını + `web.js` + `web/` içeriğini `dist-web/`e kopyalar, index.html'e manifest/simge etiketlerini ve web katmanını ekler, CSP'ye Google giriş adreslerini ekler. `npm run web:deploy` yayınlar.
- Web'de Google girişi `signInWithPopup` (engellenirse `signInWithRedirect`); kullanıcı adı + şifre her yerde çalışır. `lib/firebase.js` bu fonksiyonlarla yeniden derlendi (`npx esbuild src/fb-entry.js --bundle --minify --format=iife --outfile=lib/firebase.js`).
- Tarayıcıda yok: overlay, köşe video penceresi, kısayollar, uzaktan kontrol uygulama (izlemek ve kontrol istemek var), otomatik güncelleme. Telefonda ekran paylaşımı yok; bilgisayar tarayıcısında `getDisplayMedia` ile var.
- Dar ekran (≤760px): ☰ ile soldan sunucu/kanal menüsü, 👥 ile sağdan üyeler, kenardan kaydırma, mesaja dokununca düğmeler, alttan açılan pencereler, iPhone güvenli alan boşlukları.
- Uygulama kapalıyken telefona bildirim (push) henüz yok; açıkken bildirim gösterilir.
