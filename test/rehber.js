const path = require('path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, '..', 'test-output') + '/';
require('fs').mkdirSync(OUT_DIR, { recursive: true });
// OyunSes düğme rehberi: her düğmeyi kırmızı çerçeveyle işaretleyip basar, sonucun ekran görüntüsünü alır.
const { _electron } = require('playwright-core');
const { PeerServer } = require('peer');
const fs = require('fs');
const startMock = require('./mock-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = OUT_DIR + 'rehber/img/'; fs.mkdirSync(OUT, { recursive: true });
const ITEMS = []; let sec = '', n = 0;

async function launch(tag, uid, name) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [APP_DIR, '--no-sandbox', `--user-data-dir=/tmp/udG-${tag}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const w = await app.firstWindow();
  w.setDefaultTimeout(6000);
  w.on('pageerror', (e) => console.log(`[${tag}] PAGEERROR ${e.message}`));
  await app.evaluate(({ BrowserWindow }) => { const m = BrowserWindow.getAllWindows().find((x) => x.getTitle() === 'OyunSes'); if (m) { m.setSize(1280, 800); m.center(); } });
  await w.evaluate(([uid, name]) => { localStorage.setItem('oyunses-mock', JSON.stringify({ uid, name, photo: '' })); localStorage.setItem('mock-logged', '1'); localStorage.setItem('oyunses-server', JSON.stringify({ host: '127.0.0.1', port: 9123, path: '/', secure: false })); localStorage.setItem('mock-pw-' + uid, name.toLowerCase()); localStorage.setItem('oyunses-settings', JSON.stringify({ notifyDesktop: false })); }, [uid, name]);
  await w.evaluate(([uid, name]) => new Promise((res) => { const ws = new WebSocket('ws://127.0.0.1:9124'); ws.onopen = () => { ws.send(JSON.stringify({ op: 'set', path: 'users/' + uid, val: { name, username: name.toLowerCase(), since: Date.now() - 86400e3 * 40 } })); ws.send(JSON.stringify({ op: 'set', path: 'usernames/' + name.toLowerCase(), val: uid })); setTimeout(res, 200); }; }), [uid, name]);
  await w.reload(); await w.waitForSelector('#app:not(.hidden)', { timeout: 20000 });
  await w.addStyleTag({ content: '.guide-hl{outline:3px solid #ff3b30!important;outline-offset:-3px!important;box-shadow:inset 0 0 0 6px rgba(255,59,48,.3),0 0 0 4px rgba(255,59,48,.35)!important;z-index:5}' });
  return { app, w };
}
async function hl(w, sel) {
  await w.evaluate((s) => { document.querySelectorAll('.guide-hl').forEach((e) => e.classList.remove('guide-hl')); if (!s) return; const e = document.querySelector(s); if (e) e.classList.add('guide-hl'); }, sel);
}
async function shot(w, file) { await w.screenshot({ path: OUT + file, type: 'jpeg', quality: 72 }); }
// title, what it does; act = what to do; sel = what to highlight
async function step(w, title, desc, sel, act, o = {}) {
  n++; const file = String(n).padStart(2, '0') + '.jpg';
  try {
    if (o.before) await o.before();
    await hl(w, sel);
    if (act) await act();
    await sleep(o.wait || 700);
    if (o.hlAfter !== undefined) await hl(w, o.hlAfter);
    await shot(o.shotOn || w, file);
    ITEMS.push({ sec, title, desc, img: 'img/' + file, key: o.key || '' });
  } catch (e) { console.log('STEP FAIL', title, e.message.split('\n')[0]); }
  try { await hl(w, null); if (o.after) await o.after(); } catch {}
}
const esc = async (w) => { await w.keyboard.press('Escape'); await w.mouse.click(700, 120); await sleep(200); };

(async () => {
  PeerServer({ port: 9123, path: '/', host: '127.0.0.1' }); startMock(9124); await sleep(400);
  const A = await launch('a', 'uA', 'Emre'), B = await launch('b', 'uB', 'Ali');
  const w = A.w;

  // ---------- SOL KENAR ----------
  sec = 'Sol kenar';
  await step(w, 'Sunucu ekle (＋)', 'Yeni sunucu kurarsın ya da arkadaşının verdiği davet koduyla onun sunucusuna katılırsın.', '#addServerBtn', () => w.click('#addServerBtn'));
  await w.fill('#newServerName', 'Bizim Ekip'); await w.click('#createServerBtn'); await sleep(900);
  const code = (await w.textContent('#inviteCode')).trim();
  await B.w.click('#addServerBtn'); await B.w.fill('#joinCode', code); await B.w.click('#joinServerBtn'); await sleep(1000);
  await w.evaluate(() => addFriend('uB')); await sleep(500); await B.w.evaluate(() => acceptFriend('uA')); await sleep(800);
  await step(w, 'Sunucu simgesi', 'Sunucuya geçersin. Solda kanalları, sağda üyeleri görürsün. Okunmamış mesaj varsa simgenin yanında beyaz nokta, senden bahsedildiyse kırmızı sayı çıkar.', '.rail-btn:not(.home):not(.add)', () => w.evaluate(() => selectServer(Object.keys(st.servers)[0])), { hlAfter: '.rail-btn.sel' });
  await step(w, 'Davet kodu', 'Koda tıklayınca kopyalanır. Arkadaşına gönder, o da ＋ düğmesinden bu kodla katılır.', '#inviteCode', () => w.click('#inviteCode'), { wait: 300 });

  // ---------- YAZI KANALI ----------
  sec = 'Yazı kanalı (# genel)';
  await step(w, '# yazı kanalı', 'Kanala tıklayınca mesajlaşma ekranı açılır. Yazıp Enter\'a basınca mesaj gider. Shift+Enter alt satıra geçer.', '.chan.text .chan-row', async () => { await w.click('.chan.text .chan-row'); await w.fill('#msgInput', 'akşam 9da GTA?'); await w.press('#msgInput', 'Enter'); await sleep(300); await B.w.evaluate(() => selectServer(Object.keys(st.servers)[0])); await B.w.click('.chan.text .chan-row'); await B.w.fill('#msgInput', 'olur @emre geliyorum'); await B.w.press('#msgInput', 'Enter'); }, { hlAfter: '.chan.text .chan-row' });
  await step(w, 'Kanal ekle (＋)', 'Yeni yazı kanalı, ses kanalı ya da kategori eklersin. Sadece sunucu sahibi görür.', '#addChannelBtn', () => w.click('#addChannelBtn'), { after: () => esc(w) });
  await step(w, 'Kanala sağ tık', 'Sunucu sahibi kanalı yeniden adlandırır, kategorisini değiştirir, yukarı/aşağı taşır ya da siler.', '.chan.text .chan-row', () => w.click('.chan.text .chan-row', { button: 'right' }), { after: () => esc(w) });
  await step(w, 'Mesajın üzerine gelince çıkan düğmeler', 'Soldan sağa: tepki ekle, yanıtla, dizi (alt konuşma) başlat, düzenle (kendi mesajın), sabitle (sunucu sahibi), bağlantıyı kopyala, sil.', '#msgList .cm:last-child .tools', () => w.hover('#msgList .cm:last-child'));
  await step(w, 'Tepki ekle', 'Mesaja emoji ile tepki verirsin. Altta çıkan tepkiye basan da aynı tepkiyi ekler, tekrar basınca geri alır. ＋ ile başka emoji seçersin.', '#msgList .cm:last-child .tools button', async () => { await w.hover('#msgList .cm:last-child'); await w.click('#msgList .cm:last-child .tools button[title="Tepki ekle"]'); await sleep(300); await w.fill('#epSearch', 'ateş'); await w.press('#epSearch', 'Enter'); });
  await step(w, 'Yanıtla', 'Mesaja alıntılı yanıt yazarsın. Yanıtın üstünde asıl mesaj görünür, tıklayınca ona gider.', '#msgList .cm:last-child', async () => { await w.hover('#msgList .cm:last-child'); await w.click('#msgList .cm:last-child .tools button[title="Yanıtla"]'); await w.fill('#msgInput', 'tamam'); }, { after: async () => { await w.press('#msgInput', 'Enter'); } });
  await step(w, 'Dizi (alt konuşma)', 'Bir mesajın altında ayrı bir konuşma açılır. Sağdaki panelde yazışırsınız, ana kanal kalabalıklaşmaz.', '#msgList .cm', async () => { await w.hover('#msgList .cm >> nth=0'); await w.click('#msgList .cm >> nth=0 >> .tools button[title="Dizi başlat / aç"]'); }, { after: () => esc(w) });
  await step(w, 'Emoji düğmesi', 'Emoji seçiciyi açar. Üstte arama kutusu var (Türkçe ya da İngilizce yaz). Solda kategoriler, en üstte "Sık kullanılanlar" bulunur.', '#emojiBtn', () => w.click('#emojiBtn'), { after: () => esc(w) });
  await step(w, '＋ Dosya ekle', 'Fotoğraf ya da dosya gönderirsin (en fazla 1 MB). Fotoğraflar otomatik küçültülür. Mesaj kutusuna sürükleyip bırakmak veya yapıştırmak da olur.', '#attachBtn', null);
  await step(w, '@ ile bahsetme', '@ yazınca kişi listesi çıkar. Bahsedilen kişiye bildirim gider ve kanalın yanında kırmızı sayı görünür.', '#msgInput', async () => { await w.fill('#msgInput', ''); await w.type('#msgInput', '@a', { delay: 80 }); }, { after: async () => { await w.fill('#msgInput', ''); } });
  await step(w, '📌 Sabitlenmiş mesajlar', 'Sunucu sahibinin sabitlediği önemli mesajları sağda listeler.', '#pinsBtn', () => w.click('#pinsBtn'), { after: () => w.click('#pinsBtn').catch(() => {}) });
  await step(w, '🖼 Medya galerisi', 'Kanalda paylaşılan bütün fotoğraf ve dosyaları bir arada gösterir.', '#galleryBtn', () => w.click('#galleryBtn'), { after: () => w.click('#galleryBtn').catch(() => {}) });
  await step(w, 'Bu kanalda ara', 'Mesajlar arasında arar. "from:ali" yazarsan sadece Ali\'nin mesajlarını bulur. Sonuca tıklayınca o mesaja gider.', '#searchInput', async () => { await w.fill('#searchInput', 'GTA'); await w.press('#searchInput', 'Enter'); }, { after: async () => { await w.fill('#searchInput', ''); await esc(w); } });

  // ---------- SES KANALI ----------
  sec = 'Ses kanalı';
  await step(w, '🔊 Ses kanalı', 'Tıklayınca sese girersin. Ortada herkes bir kart olarak görünür; konuşanın kartı yeşil çerçeve alır. Kanalın altında içerideki kişiler listelenir.', '.chan:not(.text) .chan-row', async () => { await w.click('.chan:not(.text) .chan-row'); await B.w.click('.chan:not(.text) .chan-row'); await sleep(3000); await w.evaluate(() => { const id = [...st.members.keys()][0]; st.speaking.set(id, true); uiRenderVoice(); }); }, { wait: 500 });
  await step(w, 'Mikrofon', 'Mikrofonunu kapatır/açar. Kapalıyken simge kırmızı çizgili olur. Kısayol: Ctrl+Shift+M.', '#ctlMic', () => w.click('#ctlMic'), { after: () => w.click('#ctlMic') });
  await step(w, 'Mikrofonun yanındaki küçük ok', 'Hangi mikrofonu ve hangi hoparlörü/kulaklığı kullanacağını seçersin. Gürültü engellemeyi açıp kapatırsın.', '#ctlMicCaret', () => w.click('#ctlMicCaret'), { after: () => esc(w) });
  await step(w, 'Kamera', 'Kamerayı açar; görüntün kendi kartında görünür. Açıkken simge yeşil olur.', '#camBtn', () => w.click('#camBtn'), { wait: 2500 });
  await step(w, 'Kameranın yanındaki küçük ok', 'Kamera seçimi, "Video arka planı ve filtreler" ve "Görüntümü aynala".', '#camCaret', () => w.click('#camCaret'));
  await step(w, 'Video arka planı ve filtreler', 'Arka planı bulanıklaştırırsın ya da hazır bir resim (uzay, orman…) veya kendi resmini koyarsın. Altta 12 renk filtresi var. Değişikliği arkadaşın anında görür.', '#ddMenu', async () => { await w.click('#ddMenu .dd-i >> text=Video arka planı ve filtreler'); await sleep(1200); await w.click('.fx-tile >> text=Bulanık'); await sleep(1500); }, { hlAfter: '.fx-tile.sel', after: async () => { await w.click('#fxDone'); await w.click('#camBtn'); } });
  await step(w, 'Ekran paylaş', 'Paylaşmak istediğin ekranı ya da pencereyi seçersin. Altta "Bilgisayar sesini de paylaş" ve görüntü kalitesi seçeneği var.', '#screenBtn', async () => { await w.click('#screenBtn'); await sleep(800); }, { after: () => w.click('#pickerCancel').catch(() => {}) });
  await step(w, '🎬 Birlikte İzle (ekran paylaş penceresinde)', 'Ekran paylaş penceresinin sağ üstündeki küçük seçenek. Bir YouTube linki ya da bilgisayardaki bir film, oyunun köşesinde küçük pencerede açılır. Ses kanalındaki arkadaşınla aynı anda oynar, durur, sarılır. Fare o pencereye takılmaz.', '#pickWatch', async () => { await w.click('#screenBtn'); await sleep(800); await w.click('#pickWatch'); }, { hlAfter: null, after: () => w.click('#pipModalClose').catch(() => {}) });
  await step(w, 'Ses panosu', 'Herkesin duyacağı kısa sesler çalarsın: korna, ördek, kedi, alkış, davul… Çalanın kartında emoji belirir. "＋ Ses ekle" ile kendi sesini eklersin (en fazla 6 saniye).', '#sbBtn', () => w.click('#sbBtn'), { after: () => esc(w) });
  await step(w, '… Diğer seçenekler', 'Oyun üstü pencereyi (overlay: konuşanların adı oyunun köşesinde) açıp kapatırsın, yerini değiştirirsin. Kanal sohbeti, tam ekran ve ayarlar da buradadır.', '#moreBtn', () => w.click('#moreBtn'), { after: () => esc(w) });
  await step(w, 'Sohbet balonu (sağ alt)', 'Ses kanalının kendi yazışma kutusunu açar/kapatır. Kapalıyken yeni mesaj gelirse üstünde kırmızı nokta çıkar.', '#chatToggle', () => w.click('#chatToggle'), { after: () => w.click('#chatToggle') });
  await step(w, 'Tam ekran (sağ alt)', 'Ses ekranını tam ekran yapar. Esc ile çıkarsın.', '#stageFull', null);
  await step(w, 'Kişi kartındaki … düğmesi', 'Kartın üzerine gelince çıkar: profil, mesaj gönder, o kişinin ses seviyesi, sustur (sadece senin için), ses panosunu kapat, görüntüsünü kapat. Karta sağ tıklamak da aynı menüyü açar.', '.pcard:not([data-pid=me]) .pmore', async () => { await w.hover('.pcard:not([data-pid=me])'); await w.click('.pcard:not([data-pid=me]) .pmore'); }, { after: () => esc(w) });

  sec = 'Sol alttaki ses paneli';
  await step(w, 'Ses Bağlantısı ve çubuklar', 'Yeşil çubuklar bağlantının iyi olduğunu gösterir; sarı orta, kırmızı zayıf demektir. Üzerine gelince gecikme (ms) ve paket kaybı yazar. Altındaki kanal adına tıklayınca o kanala döner.', '#voiceBar .vb-left', null);
  await step(w, 'Dalga simgesi (gürültü engelleme)', 'Klavye ve fan gibi arka plan seslerini azaltır. Açıkken yeşil olur.', '#vbNoise', () => w.click('#vbNoise'), { after: () => w.click('#vbNoise') });
  await step(w, 'Kamera / Ekran / Ses panosu (3 düğme)', 'Alt çubuktaki kamera, ekran paylaş ve ses panosu düğmelerinin aynısı. Başka bir sayfadayken de buradan kullanırsın.', '#voiceBar .vb-row', null);
  await step(w, 'Telefon simgesi (bağlantıyı kes)', 'Ses kanalından ya da aramadan çıkarsın. Alt çubuktaki kırmızı düğmeyle aynı.', '#vbLeave', null);

  sec = 'Sol alttaki kullanıcı paneli';
  await step(w, 'Adın ve resmin', 'Durumunu değiştirirsin: Çevrimiçi, Rahatsız etmeyin (bildirim gelmez), Görünmez.', '#meBox', () => w.click('#meBox'), { after: () => esc(w) });
  await step(w, 'Mikrofon', 'Mikrofonu kapatır/açar. Yanındaki küçük ok mikrofon ve hoparlör seçimini açar.', '#muteBtn', () => w.click('#micCaret'), { after: () => esc(w) });
  await step(w, 'Kulaklık', 'Bütün sesleri kapatır (sağırlaştırma); mikrofonun da kapanır. Kısayol: Ctrl+Shift+D. Yanındaki küçük ok çıkış aygıtını seçer.', '#deafBtn', () => w.click('#deafBtn'), { after: () => w.click('#deafBtn') });
  await step(w, 'Çark (Ayarlar)', 'Bütün ayarlar burada: hesap ve dil, ses ve görüntü, overlay, bildirimler, kısayollar, güncellemeler.', '#settingsBtn', () => w.click('#settingsBtn'));
  sec = 'Ayarlar';
  for (const [tab, t, d] of [
    ['account', 'Hesabım', 'Kullanıcı adını ve şifreni değiştirirsin. Buradaki "DİL / LANGUAGE" ile arayüzü Türkçe ya da İngilizce yaparsın.'],
    ['voice', 'Ses ve görüntü', 'Mikrofon, hoparlör ve kamera seçimi. Konuşma hassasiyeti (yeşil çubuk beyaz çizgiyi geçince sesin gider), gürültü engelleme, kamerayı aynalama.'],
    ['overlay', 'Overlay', 'Oyunun üstünde konuşanların adını gösteren küçük pencerenin ayarları: köşe, boyut, saydamlık, sadece konuşanı göster.'],
    ['notify', 'Bildirimler ve başlangıç', 'Windows bildirimleri, bildirim sesi, Windows açılınca başlatma, X\'e basınca saat yanına küçültme.'],
    ['keys', 'Kısayollar', 'Mikrofon, kulaklık, overlay, arama açma gibi tuş kısayollarını değiştirirsin. Oyun içindeyken de çalışır.'],
    ['update', 'Güncellemeler', 'Yeni sürümü denetler. Güncelleme hazırsa "Şimdi güncelle" ile kurar.'],
  ]) await step(w, t, d, `[data-tab=${tab}]`, () => w.click(`[data-tab=${tab}]`), { wait: 400 });
  await w.click('#settingsClose').catch(() => {});
  await w.click('#leaveBtn'); await B.w.evaluate(() => leaveVoice()); await sleep(800);

  // ---------- ARKADAŞLAR VE ÖZEL MESAJ ----------
  sec = 'Arkadaşlar ve özel mesajlar';
  await step(w, 'Sol üstteki sohbet simgesi', 'Arkadaş listesi ve özel mesajlar sayfası açılır. Okunmamış mesaj ya da arkadaşlık isteği varsa üstünde kırmızı sayı çıkar.', '#homeBtn', () => w.click('#homeBtn'));
  await step(w, 'Çevrimiçi / Tümü / Bekleyen', 'Arkadaşlarını filtreler. "Bekleyen"de gelen ve gönderdiğin istekler durur; kabul et ya da reddet düğmeleri oradadır.', '#friendTabs', () => w.click('[data-ft=all]'));
  await step(w, 'Arkadaş ekle', 'Arkadaşının kullanıcı adını yazıp istek gönderirsin. Sunucudaki üye listesinde birine tıklayarak da ekleyebilirsin.', '#addFriendBtn', () => w.fill('#addFriendUser', 'ali'), { after: () => w.fill('#addFriendUser', '') });
  await step(w, 'Arkadaşın yanındaki düğmeler', 'Arkadaşına 💬 ile mesaj yazarsın. Gelen istekte ✔ kabul, ✖ reddet düğmeleri çıkar. Arkadaşına sağ tıklayınca ara, arkadaşlıktan çıkar ve engelle seçenekleri gelir.', '#friendList .friend .acts', () => w.hover('#friendList .friend'));
  await step(w, 'Sohbet bul ya da başlat', 'Yazdıkça soldaki sohbet listesi süzülür. Listede olmayan birinin tam kullanıcı adını yazıp Enter\'a basarsan onunla yeni sohbet açılır.', '#dmFind', () => w.fill('#dmFind', 'al'), { after: async () => { await w.fill('#dmFind', ''); await w.evaluate(() => renderDmList()); } });
  await step(w, 'Özel mesaj ekranı', 'Üstte ortak sunucu sayınız ile "Arkadaşı Çıkar" ve "Engelle" düğmeleri durur. Sağda arkadaşının profili (üyelik tarihi, ortak sunucular) görünür. Okumadığın mesajların başında kırmızı "YENİ" çizgisi olur.', '#dmInfo', async () => { await B.w.evaluate(() => openDm('uA')); await B.w.fill('#dmInput', 'selam, akşam müsait misin?'); await B.w.press('#dmInput', 'Enter'); await sleep(400); await w.evaluate(() => openDm('uB')); });
  await step(w, '📞 Sesli ara', 'Arkadaşını sesli arar. Onda sohbetin içinde arama bandı, sohbet kapalıysa büyük arama penceresi açılır.', '#dmCallBtn', null);
  await step(w, '🎥 Görüntülü ara', 'Kamerayla arar.', '#dmVideoBtn', null);
  await step(w, '📌 Sohbeti sabitle', 'Sohbeti soldaki listenin en üstüne sabitler.', '#dmPinBtn', () => w.click('#dmPinBtn'), { after: () => w.click('#dmPinBtn') });
  await step(w, '👤 Profil', 'Sağdaki profil panelini gizler/gösterir.', '#dmProfileBtn', () => w.click('#dmProfileBtn'), { after: () => w.click('#dmProfileBtn') });
  await step(w, 'Bu sohbette ara', 'Sadece bu kişiyle olan mesajlarda arar; eşleşmeyenler gizlenir.', '#dmSearch', () => w.fill('#dmSearch', 'akşam'), { after: async () => { await w.fill('#dmSearch', ''); await w.evaluate(() => { st.dmFilter = ''; renderDm(st.lastDmMsgs); }); } });
  await step(w, 'Engelle', 'Engellediğin kişiden bildirim ve arama gelmez, mesajları gizlenir, arkadaşlıktan çıkar. Aynı yerde "Engeli Kaldır" çıkar.', '#dmInfo button:last-child', null);
  // arama
  await step(w, 'Gelen arama (sohbet açıkken)', 'Arayan kişinin sohbeti açıksa arama sohbetin üstünde bir bant olarak çıkar. Yeşil kamera: görüntülü kabul. Yeşil telefon: kabul. Kırmızı: reddet. Sohbette "arama başlattı — Aramaya katıl" satırı da belirir.', '#dmCallBanner', async () => { await B.w.evaluate(() => startCall('uA', false)); await sleep(1800); });
  await step(w, 'Aramadayken bant', 'Arama sürerken bantta süre ile mikrofon, kamera, arama ekranına geç ve kapat düğmeleri durur. Konuşanın resmi yeşil çerçeve alır.', '#dmCallBanner', async () => { await w.click('#dmCallBanner .round.green >> nth=1'); await sleep(3000); await w.evaluate(() => openDm('uB')); });
  await w.evaluate(() => endCall('hangup')); await sleep(800);
  await step(w, 'Gelen arama (başka sayfadayken)', 'Başka bir sayfadaysan ortada büyük arama penceresi açılır ve zil çalar. Kısayolla kabul: Ctrl+Shift+A.', '#callModal .modal-card, #callModal > div', async () => { await w.evaluate(() => selectServer(Object.keys(st.servers)[0])); await sleep(300); await B.w.evaluate(() => startCall('uA', true)); await sleep(1800); }, { after: async () => { await w.click('#callDecline').catch(() => {}); } });

  fs.writeFileSync(OUT_DIR + 'rehber/items.json', JSON.stringify(ITEMS, null, 1));
  console.log('steps', ITEMS.length, 'of', n);
  await A.app.close(); await B.app.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); fs.writeFileSync(OUT_DIR + 'rehber/items.json', JSON.stringify(ITEMS, null, 1)); process.exit(1); });
