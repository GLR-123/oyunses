'use strict';
/* OyunSes 1.8 — arayüz dili (Türkçe / English).
   Arayüz Türkçe yazılmıştır; İngilizce seçilince ekrandaki yazılar sözlükten çevrilir.
   Kullanıcıların yazdığı içerik (mesajlar, adlar, kanal adları) çevrilmez. */
const I18N_EN = {
  '# Yazı': '# Text', '10 sn geri': 'Back 10 s', '10 sn ileri': 'Forward 10 s',
  'Arama bildirimleri': 'Call notifications', 'Arkadaşlık bildirimleri': 'Friend notifications',
  'Bulanık göster': 'Blur', 'Engellenen hesaplar': 'Blocked accounts',
  'Engeli kaldır': 'Unblock', 'Giriş profili': 'Input profile', 'Gizle': 'Hide', 'Gizlilik ve veriler': 'Privacy & data',
  'Görseli görmek için tıkla': 'Click to view image', 'Hesap verileri okunuyor…': 'Reading account data…',
  'Kanal etiketleri': 'Channel mentions', 'Özel mesajlar': 'Direct messages', 'Ses örneğini çal': 'Play sound sample',
  'Ses ve görüntü ayarlarını sıfırla': 'Reset audio and video settings', 'Ses izolasyonu': 'Voice isolation',
  'Stüdyo (işlemesiz)': 'Studio (unprocessed)', 'Sohbetteki görseller': 'Images in chats', 'Tıklayınca göster': 'Reveal on click',
  'Uygulama ses efektleri': 'App sound effects', 'Verilerimi dışa aktar': 'Export my data', 'Verilerimi indir': 'Download my data',
  'Yankı engelleme': 'Echo cancellation', 'Otomatik kazanç': 'Automatic gain control', 'Özel': 'Custom',
  'Doğrudan göster': 'Show immediately',
  'Bildirimde mesaj içeriğini göster': 'Show message text in notifications',
  'Kapalıysa bildirimlerde mesaj metni yerine genel bir uyarı görünür.': 'When off, notifications show a generic alert instead of message text.',
  'Bu seçenekler bu bilgisayarda saklanır. Sunucu güvenlik kuralları olmadan başka kullanıcıların erişimini değiştirmez.': 'These choices are saved on this computer. They do not change other users’ access without server security rules.',
  'Hesap bilgilerini, arkadaşlarını, ayarlarını, özel mesajlarını ve erişebildiğin sunucu kanallarındaki mesajları JSON dosyası olarak bu bilgisayara indir.': 'Download account details, friends, settings, direct messages, and accessible server channel messages to this computer as a JSON file.',
  'Bu dosya özel mesajlarını ve sunucu mesajlarını içerebilir. Yalnızca güvendiğin yerde sakla. Verileri bu bilgisayara indirmek istiyor musun?': 'This file may include private and server messages. Store it somewhere you trust. Download your data to this computer?',
  'Gelen istek ve kabul bildirimlerini göster.': 'Show incoming requests and accepted friend requests.',
  'Özel sohbetlerden bildirim al.': 'Show notifications for direct messages.',
  'Yazı kanallarında adın anıldığında bildirim al.': 'Show notifications when someone mentions you in a text channel.',
  'Gelen ve cevapsız aramaları bildir.': 'Show notifications for incoming and missed calls.',
  'Ses kanalına girip çıkarken kısa efekt çal.': 'Play a short sound when joining or leaving a voice channel.',
  'Gürültü engelleme': 'Noise suppression', 'Bildirim sesini önizle': 'Preview notification sound',
  'Veri dosyası indirildi.': 'Data file downloaded.', 'İndiriliyor…': 'Downloading…',
  'Engellenen hesap yok.': 'No blocked accounts.', 'Google hesabı bağlı değil': 'No Google account linked',
  'Varsayılan değerlere dönsün mü?': 'Restore default settings?',
  'Mikrofon, hoparlör ve ses/görüntü tercihleri varsayılan değerlere dönsün mü?': 'Restore microphone, speaker, and audio/video preferences to their defaults?',
  'İşaretler': 'Saved messages', 'Kaydedilen mesajlar': 'Saved messages', 'İşaretle / işareti kaldır': 'Save / remove saved message',
  'Henüz işaretlenmiş mesaj yok. Kanal mesajındaki ☆ simgesine basarak kaydedebilirsin.': 'No saved messages yet. Select the ☆ icon on a channel message to save it.',
  'Mesaj İşaretler bölümüne kaydedildi ⭐': 'Message saved ⭐', 'İşaret kaldırıldı.': 'Saved message removed.',
  'Mesaja git': 'Go to message', 'İşareti kaldır': 'Remove saved message', '(Metinsiz mesaj)': '(Message has no text)',
  'Veri dosyası indirildi; bazı verilere erişilemedi. Eksik yollar dosyada listelendi.': 'Data file downloaded; some data could not be accessed. Missing paths are listed in the file.',
  'Veriler indirilemedi: ': 'Could not download data: ',
  'Ses ve görüntü ayarları varsayılana döndürüldü.': 'Audio and video settings were restored to defaults.',
  '24 saat': '24-hour', '12 saat': '12-hour', 'Açık tema': 'Light theme', 'Arayüz dili': 'Interface language',
  'Aydınlık ortamlar için açık arayüz.': 'A light interface for bright rooms.',
  'Loş ortamlar için koyu arayüz.': 'A dark interface for dim rooms.',
  'Dil ve saat': 'Language & time', 'Erişilebilirlik': 'Accessibility', 'Geçiş ve animasyonları azalt': 'Reduce transitions and animations',
  'Görünüm': 'Appearance', 'Hareketi azalt': 'Reduce motion', 'Koyu tema': 'Dark theme', 'Saat biçimi': 'Time format',
  "Saatler bilgisayarının yerel saat dilimine göre gösterilir.": "Times use your computer's local time zone.",
  "OyunSes'in renk düzenini seç. Tercihin bu bilgisayarda saklanır.": "Choose OyunSes's color theme. Your choice is saved on this computer.",
  'Sistem': 'System', 'Yazı boyutu': 'Text size', 'Yüksek karşıtlık': 'High contrast', 'Yazı ve kenarlıkları belirginleştir': 'Increase text and border contrast',
  '1080p 30 FPS (net yazı)': '1080p 30 FPS (sharp text)', '1080p 60 FPS (en iyi, hızlı internet ister)': '1080p 60 FPS (best, needs fast internet)',
  '3-20 karakter: küçük harf, rakam, nokta, alt çizgi.': '3-20 characters: lowercase letters, digits, dot, underscore.',
  '480p 30 FPS (yavaş internet)': '480p 30 FPS (slow internet)', '720p 30 FPS': '720p 30 FPS', '720p 60 FPS (önerilen, akıcı)': '720p 60 FPS (recommended, smooth)',
  'ARKADAŞ EKLE': 'ADD FRIEND', 'AYARLAR': 'SETTINGS', 'Arkadaşlar ve özel mesajlar': 'Friends and direct messages',
  'Arkadaşınla oyundan çıkmadan konuş.': 'Talk with your friend without leaving the game.',
  'Arkadaşının paylaştığı ekran / kamera': "Your friend's shared screen / camera", 'Arkadaşının sunucusuna katıl': "Join your friend's server",
  'Ayarlar': 'Settings', 'Ayna gibi göster (karşı taraf seni normal görür)': 'Mirror my view (others see you normally)',
  'Aynı ses kanalında ya da aramadaysanız oynat/durdur/sar ikinizde aynı anda olur': "If you're in the same voice channel or call, play/pause/seek happens for both of you",
  'Aç': 'Open', 'Açık': 'On', 'BAĞLI GOOGLE HESABI': 'LINKED GOOGLE ACCOUNT', 'Bağlantı': 'Connection',
  'Bağlantı kalitesi ölçülüyor…': 'Measuring connection quality…', 'Bağlantıyı kes': 'Disconnect', 'Bekleyen': 'Pending',
  'Bildirim sesi': 'Notification sound', 'Bildirimler': 'Notifications', 'Bildirimler ve başlangıç': 'Notifications & startup',
  'Bilgisayar açılınca OyunSes arka planda başlar; mesajları kaçırmazsın.': "OyunSes starts in the background with Windows so you don't miss messages.",
  'Bilgisayar sesini de paylaş': 'Also share computer audio', 'Bilgisayardan film / video': 'Movie / video from computer',
  'Birlikte izlemek için arkadaşın da aynı dosyayı seçer.': 'To watch together, your friend picks the same file.',
  'Boyut': 'Size', 'Boş ver': 'Never mind', 'Bu kanalda ara': 'Search this channel', 'Bu sohbette ara': 'Search this conversation',
  'Büyük': 'Large', 'Büyüt': 'Enlarge', 'Daha sonra hatırlat': 'Remind me later', 'Davet kodu': 'Invite code', 'Davet kodu:': 'Invite code:',
  'Değiştir': 'Change', 'Diziye yanıt yaz': 'Reply in thread', 'Dosyayı seç': 'Choose file', 'Durumunu değiştir': 'Change status',
  'EiE': 'PiP', 'Ekran': 'Screen', 'Ekran içinde ekran (video penceresi)': 'Picture-in-picture (video window)',
  'Ekran içinde ekran: oyun oynarken köşede video/film izle': 'Picture-in-picture: watch a video in the corner while gaming',
  'Ekran paylaş': 'Share screen', 'Emoji': 'Emoji', 'Emoji ara (örn. gül, ateş, kalp)': 'Search emoji (e.g. fire, heart, laugh)',
  'En az 8 karakter': 'At least 8 characters', 'Farklı bir Google hesabıyla gir': 'Sign in with a different Google account',
  'Fotoğraf / dosya ekle (en fazla 1 MB, fotoğraflar otomatik küçültülür)': 'Add photo / file (max 1 MB, photos are shrunk automatically)',
  'Giriş yap': 'Sign in', 'Gizle / göster': 'Hide / show',
  'Google hesabınla kaydın oluştu. Bir kullanıcı adı ve şifre belirle; sonra ister Google ile ister kullanıcı adı ve şifrenle aynı hesaba girersin.': 'Your account was created with Google. Choose a username and password; then you can sign in to the same account with Google or with your username and password.',
  'Google hesabıyla giriş yapıldı': 'Signed in with Google', 'Google ile giriş yap': 'Sign in with Google',
  'Google ile ya da kullanıcı adı + şifrenle girdiğinde aynı hesaba girersin. Adın ve fotoğrafın Google hesabından gelir. Uygulama sen çıkış yapana kadar oturumunu açık tutar.': 'Google or username + password both sign you in to the same account. Your name and photo come from Google. You stay signed in until you log out.',
  'Görüntülü ara': 'Video call', 'Görüntülü kabul et': 'Accept with video', 'Gösterme': "Don't show", 'Güncelleme hazır': 'Update ready',
  'Güncellemeler': 'Updates', 'Güncellemeler otomatik denetlenir.': 'Updates are checked automatically.', 'Güncellemeleri denetle': 'Check for updates',
  'Henüz mesaj yok. Bir arkadaşına ya da sunucudaki birine tıklayıp mesaj gönder.': 'No messages yet. Click a friend or someone in a server to send a message.',
  'Herkesi göster': 'Show everyone', 'Hesabım': 'My Account', 'Hesabımı oluştur': 'Create my account', 'Hesabını tamamla': 'Complete your account',
  'Hoparlör / Kulaklık': 'Speakers / Headphones', 'Hızlı konum': 'Quick position', 'KANALLAR': 'CHANNELS', 'KULLANICI ADI': 'USERNAME',
  'Kabul et': 'Accept', 'Kamera': 'Camera', 'Kanal adı': 'Channel name', 'Kanal oluştur': 'Create channel', 'Kanal ya da kategori ekle': 'Add channel or category',
  'Kanala mesaj yaz (Enter)...': 'Message the channel (Enter)...',
  'Kanaldayken oyuna dönebilirsin; kısayollarla mikrofonunu açıp kapatırsın.': 'You can go back to your game while in a channel; toggle your mic with shortcuts.',
  'Kapat': 'Close', 'Kapat (Esc)': 'Close (Esc)', 'Kapatmak için tıkla ya da Esc': 'Click or press Esc to close',
  'Kapatınca sistem tepsisine küçült': 'Minimize to system tray on close', 'Kategori': 'Category', 'Kategori ekle': 'Add category', 'Katıl': 'Join',
  'Kaydet': 'Save', 'Kendi kameram': 'My camera', 'Konuşma hassasiyeti': 'Input sensitivity',
  'Konuşunca yeşil çubuk beyaz çizgiyi geçmeli.': 'When you talk, the green bar should pass the white line.',
  'Kopyalamak için tıkla': 'Click to copy', 'Kulaklık': 'Deafen', 'Kullanıcı adı': 'Username',
  'Kullanıcı adıyla ekle, örn. ali.yilmaz': 'Add by username, e.g. ali.yilmaz', 'Kullanıcı profilini göster / gizle': 'Show / hide user profile', 'Kur': 'Install',
  'Kutuya tıkla, yeni tuş kombinasyonuna bas. Esc iptal, Backspace siler. Oyun içindeyken de çalışır.': 'Click a box and press the new key combination. Esc cancels, Backspace clears. Works in-game too.',
  'Köşe': 'Corner', 'Küçük': 'Small', 'Küçült': 'Shrink', 'Kısayollar': 'Keybinds', 'Masaüstü bildirimleri': 'Desktop notifications',
  'Medya galerisi': 'Media gallery', 'Mesaj gönder': 'Send message', 'Mesaj yaz (Enter)': 'Write a message (Enter)',
  'Mesaj, arama ve arkadaşlık isteklerinde Windows bildirimi göster.': 'Show a Windows notification for messages, calls and friend requests.',
  'Mesaj, resim, dosya, tepki': 'Messages, images, files, reactions', 'Mikrofon': 'Microphone', 'Mikrofon aç / kapa': 'Mute / unmute',
  'Ne paylaşılsın?': 'What do you want to share?', 'Oluştur': 'Create', 'Orta': 'Medium', 'Overlay': 'Overlay', 'Overlay (oyun üstü pencere)': 'Overlay (in-game window)',
  'Overlay aç/kapa': 'Toggle overlay', "Overlay'i taşı": 'Move overlay', 'Oynat / durdur': 'Play / pause', 'OyunSes güncelleniyor': 'OyunSes is updating',
  'Oyunu “Kenarlıksız pencere” (Borderless) modunda açarsan overlay ve video penceresi oyunun üstünde görünür.': 'Run your game in Borderless window mode so the overlay and video window appear on top of it.',
  'Reddet': 'Decline', 'Sabitlenmiş mesajlar': 'Pinned messages', 'Sadece konuşanı göster': 'Show only speaking', 'Saydamlık': 'Opacity',
  'Sağ alt': 'Bottom right', 'Sağ üst': 'Top right', 'Senkron': 'Sync', 'Ses': 'Voice', 'Ses Bağlantısı': 'Voice Connected', 'Ses ve görüntü': 'Voice & Video',
  'Sesi kapat / aç': 'Deafen / undeafen', 'Sesli ara': 'Voice call', 'Sesli sohbet, ekran paylaşımı': 'Voice chat, screen sharing',
  'Seste olduğun kanala otomatik geri girersin.': "You'll automatically rejoin your voice channel.", 'Sesten çık': 'Disconnect',
  'Sohbet bul ya da başlat': 'Find or start a conversation', 'Sohbeti sabitle': 'Pin conversation', 'Sol alt': 'Bottom left', 'Sol üst': 'Top left',
  'Soldaki': 'Use the', 'Soldan bir ses kanalına tıkla, sese gir.': 'Click a voice channel on the left to join.', 'Sunucu': 'Server',
  'Sunucu oluştur veya katıl': 'Create or join a server', 'Sunucu yok': 'No servers',
  'Sunucudaki üye listesinden kişiye tıklayarak da ekleyebilirsin.': 'You can also add people from a server member list.',
  'Sürüm hazırlanıyor…': 'Preparing version…', 'Taşı': 'Move', 'Taşı / boyutlandır': 'Move / resize', 'Tekrar dene': 'Try again', 'Tümü': 'All', 'TÜMÜ': 'ALL',
  'Uygulama kapanıp kurulum penceresi açılacak, bitince OyunSes kendiliğinden açılır.': 'The app will close and the installer will open; OyunSes restarts when done.',
  'Vazgeç': 'Cancel',
  'Video oyunun üstünde küçük bir pencerede oynar. Mouse o pencereye takılmaz, tıklanmaz; oyun hep önde kalır.': 'The video plays in a small window over your game. Your mouse passes through it; the game stays in front.',
  'Windows açılınca başlat': 'Start with Windows',
  "X'e basınca OyunSes arka planda çalışmaya devam eder, bildirimler gelir. Tamamen kapatmak için saatin yanındaki simgeye sağ tıkla.": 'Pressing X keeps OyunSes running in the background with notifications. To quit, right-click the icon next to the clock.',
  'Yeni kategori': 'New category', 'Yeni kullanıcı adı': 'New username', 'Yeni mesaj gelince kısa bir ses çal.': 'Play a short sound for new messages.',
  'Yeni sunucu oluştur': 'Create a new server', 'Yeni şifre': 'New password', 'YouTube': 'YouTube',
  'YouTube linkini yapıştır (youtube.com/watch?v=… veya youtu.be/…)': 'Paste a YouTube link (youtube.com/watch?v=… or youtu.be/…)',
  'Yükleniyor…': 'Loading…', 'arıyor…': 'is calling…', 'ile bir sunucu oluştur ya da arkadaşının davet koduyla katıl.': "button to create a server or join with a friend's invite code.",
  'indirildi. Şimdi kurmak ister misin? Uygulama birkaç saniyeliğine kapanıp açılır.': 'downloaded. Install now? The app restarts for a few seconds.',
  'izlersiniz.': 'together.', 'senkron': 'in sync', 'veya kullanıcı adınla gir': 'or sign in with your username',
  'Çevrimiçi': 'Online', 'Çevrimdışı': 'Offline', 'Rahatsız etmeyin': 'Do Not Disturb', 'Görünmez': 'Invisible', 'Seste': 'In voice', 'Aramada': 'In a call',
  'Mikrofon kapalı': 'Muted', 'Ses kapalı': 'Deafened', 'Çık': 'Leave', 'Çıkış yap': 'Log out', 'ÖZEL MESAJLAR': 'DIRECT MESSAGES',
  'örn. Bizim Ekip': 'e.g. Our Team', 'örn. OYUNLAR': 'e.g. GAMES', 'örn. emre.guler': 'e.g. emre.guler', 'örn. genel ya da Farming': 'e.g. general or Farming',
  'İlk kez mi geliyorsun? Google ile giriş yap; hesabın otomatik oluşur.': 'First time here? Sign in with Google; your account is created automatically.',
  'İptal': 'Cancel', 'İsimler': 'Names', 'İstek gönder': 'Send request', 'Şifre': 'Password', 'Şifre (tekrar)': 'Password (again)',
  "Şifreni unuttuysan Google ile gir, Ayarlar > Hesabım'dan yenisini belirle.": 'Forgot your password? Sign in with Google and set a new one in Settings > My Account.',
  'Şifreyi değiştir': 'Change password', 'Şimdi güncelle': 'Update now', 'Şu an paylaşılan ekran yok.': 'No one is sharing a screen.', 'ŞİFRE': 'PASSWORD',
  'Yeni güncelleme hazır': 'New update ready', 'Ekran içinde ekran': 'Picture-in-picture', 'Arkadaşlar': 'Friends', 'Dosya seç (MP4, WebM)': 'Choose file (MP4, WebM)',
  'Bildirimler': 'Notifications', 'Arayüz dili': 'Interface language',
  // 1.8 yeni ekranlar
  'Arkadaşı Çıkar': 'Remove Friend', 'Engelle': 'Block', 'Engeli Kaldır': 'Unblock', 'Arkadaş Ekle': 'Add Friend', 'İsteği Kabul Et': 'Accept Request',
  'İstek Gönderildi': 'Request Sent', 'OYUNSES ÜYESİ': 'OYUNSES MEMBER SINCE', 'Ortak sunucu yok': 'No mutual servers', 'Ortak sunucunuz yok.': 'No mutual servers.',
  'Arıyor…': 'Calling…', 'Görüntülü arıyor…': 'Video calling…', 'Aranıyor…': 'Ringing…', 'YENİ': 'NEW', 'Aramaya katıl': 'Join the call', 'Aramaya git': 'Go to call',
  'Sık kullanılanlar': 'Frequently used', 'Tepki ekle': 'Add reaction', 'Mesajı sil': 'Delete message', 'Yanıtla': 'Reply', 'Düzenle': 'Edit', 'Sil': 'Delete',
  'Kabul et ': 'Accept', 'Kameranı aç': 'Turn on camera', 'Kamerayı aç': 'Turn on camera', 'Kamerayı kapat': 'Turn off camera', 'Arama ekranına geç': 'Open call view',
  'Aramayı kapat': 'End call', 'Görüntülü kabul et ': 'Accept with video', 'Aramayla eşleşen mesaj yok.': 'No messages match your search.',
  'Engellediğin kullanıcıdan 1 mesaj — göster': '1 blocked message — show', 'Kanalda yalnızsın — bağlantı iyi': "You're alone here — connection good",
  'Bağlantı bekleniyor': 'Waiting for connection', 'Sabitlemeyi kaldır': 'Unpin', 'Bu kanalın başlangıcı burası.': 'This is the start of the channel.',
  '(düzenlendi)': '(edited)', 'Daha eski mesajları yükle': 'Load older messages', 'SABİTLENENLER': 'PINNED', 'sabitlendi': 'pinned',
  'Mesaja git': 'Jump to message', 'Yanıtlanan mesaja git': 'Jump to replied message', 'Tarayıcıda aç': 'Open in browser', 'İndir': 'Download',
  'Kanalı sil': 'Delete channel', 'Bu kategoriye kanal ekle': 'Add a channel to this category', 'Sunucu sahibi': 'Server owner',
  'Ses seviyesi için tıkla': 'Click for volume', 'Tam ekran için çift tıkla': 'Double-click for fullscreen', 'Enter: kaydet · Esc: vazgeç': 'Enter: save · Esc: cancel',
  'Giriş yapılıyor…': 'Signing in…', 'Hesabın hazırlanıyor…': 'Preparing your account…', 'Kontrol ediliyor…': 'Checking…', 'Kaydediliyor…': 'Saving…',
  'Kurulum başlıyor…': 'Starting installer…', 'Ayarlarım': 'My settings', 'Arkadaşlık isteğini kabul et': 'Accept friend request', 'Arkadaşlıktan çıkar': 'Remove friend',
  'İsteği geri çek': 'Cancel request', 'Arkadaş ekle': 'Add friend', 'Engeli kaldır': 'Unblock', 'Rahatsız etmeyin (bildirim gelmez)': 'Do Not Disturb (no notifications)',
  'Görünmez (çevrimdışı görünürsün)': 'Invisible (appear offline)', 'Sohbeti sabitle ': 'Pin conversation', 'Daha eski mesajlarda da ara': 'Also search older messages',
  'Kanallar': 'Channels', 'Üyeler': 'Members', 'Arama': 'Search', 'Yükleniyor': 'Loading', 'Bu sohbetin başlangıcı. İlk mesajı sen gönder 👋': 'This is the start of your conversation. Say hi 👋',
  'Sesli sohbettesin.': "You're in voice chat.", 'Aramada ': 'In a call', 'Fotoğraf / dosya ekle': 'Add photo / file',
  // 1.12 uzaktan kontrol
  'bilgisayarını kontrol etmek istiyor': 'wants to control your computer', 'İzin ver': 'Allow', '🖱️ Kontrol iste': '🖱️ Request control', '✋ Kontrolü bırak': '✋ Release control', '⏳ İzin bekleniyor…': '⏳ Waiting for permission…', 'Kontrolü bıraktın': 'You released control',
  'İzin verirsen paylaştığın ekranda fareni ve klavyeni kullanabilir (Windows tuşu hariç). İstediğin an ekranın üstündeki küçük kırmızı “Durdur” düğmesiyle ya da Ctrl+Shift+X ile geri alırsın.': 'If you allow, they can use your mouse and keyboard on the screen you share (except the Windows key). Take it back any time with the small red “Stop” button at the top or Ctrl+Shift+X.',
  // 1.11 sunucu şablonu
  'Sunucu menüsü': 'Server menu', 'İnsanları davet et': 'Invite people', 'Sunucu ayarları': 'Server settings', 'Kanal oluştur': 'Create channel', 'Kategori oluştur': 'Create category', 'Davet kodunu kopyala': 'Copy invite code', 'Sunucudan ayrıl': 'Leave server',
  'DAVET KODU': 'INVITE CODE', 'ARKADAŞLARIN': 'YOUR FRIENDS', 'Kopyala': 'Copy', 'Davet et': 'Invite', 'Üye': 'Member', 'Gönderildi ✓': 'Sent ✓', 'Gönderiliyor…': 'Sending…',
  'SUNUCU ADI': 'SERVER NAME', 'HAKKINDA': 'ABOUT', 'STANDART KANALLAR': 'STANDARD CHANNELS', 'Eksik standart kanalları ekle': 'Add missing standard channels', 'Sunucunu kısaca anlat': 'Describe your server',
  'Bu yazı #hakkında kanalının başında ve davet penceresinde görünür.': 'This text appears at the top of #hakkında and in the invite window.',
  '#hakkında, #duyurular, #genel ve Genel ses kanalından silinmiş olanları geri ekler; var olanlara dokunmaz.': 'Re-adds any of #hakkında, #duyurular, #genel and the Genel voice channel that were deleted; leaves existing ones alone.',
  'Hakkında (isteğe bağlı) — örn. Akşamları Valorant ve GTA': 'About (optional) — e.g. Valorant and GTA in the evenings',
  'Sunucu şu kanallarla açılır: BİLGİ (#hakkında, #duyurular), METİN KANALLARI (#genel), SES KANALLARI (Genel). Sonra istediğin kadar ekleyebilirsin.': 'New servers start with: INFO (#hakkında, #duyurular), TEXT CHANNELS (#genel), VOICE CHANNELS (Genel). Add as many as you like afterwards.',
  'Bu kanala sadece sunucu sahibi yazabilir.': 'Only the server owner can post in this channel.', 'Hakkında yazısını düzenle': 'Edit about text', 'Sunucu ayarları kaydedildi': 'Server settings saved',
  'Sunucuya katıl': 'Join server', 'Sunucuya git': 'Go to server', '👋 sunucuya katıldı': '👋 joined the server', 'Sadece ben yazabileyim': 'Only I can post',
  'BİLGİ': 'INFO', 'METİN KANALLARI': 'TEXT CHANNELS', 'SES KANALLARI': 'VOICE CHANNELS', 'Eksik standart kanallar eklendi': 'Missing standard channels added',
  'Sunucu kuruldu. Arkadaşlarını çağırmak için sunucu adına tıkla → İnsanları davet et': 'Server created. To invite friends, click the server name → Invite people',
  'Arkadaş listende kimse yok. Kodu kopyalayıp gönderebilirsin.': 'Your friend list is empty. Copy the code and send it.',
  // 1.10 ses kanalına çağırma
  'Ses kanalına arkadaş çağır': 'Invite a friend to voice', 'Sese çağır': 'Invite to voice', 'Kanala katıl': 'Join channel', 'Çağrılıyor…': 'Ringing…', 'Kabul etti': 'Accepted', 'Reddetti': 'Declined', 'Cevap vermedi': 'No answer',
  'Sunucudaki üyeler': 'Server members', 'Sunucuda olmayan arkadaşlar': 'Friends not in this server', 'Çağrılacak kimse yok': 'No one to invite', 'Herkes zaten kanalda ya da sunucuda başka üye yok': 'Everyone is already here or the server has no other members',
  'Önce bir ses kanalına gir': 'Join a voice channel first', 'Bu sunucuya üye değilsin; katılınca sunucuya da eklenirsin.': "You're not in this server; joining adds you to it.",
  'Birini çağırmak için önce bir sunucunun ses kanalına gir.': 'Join a server voice channel to invite someone.', 'Engellediğin birini çağıramazsın.': "You can't invite someone you blocked.", 'Bu ses kanalı artık yok.': 'This voice channel no longer exists.',
  // 1.9
  'Ekran paylaş / Birlikte İzle': 'Share screen / Watch Together', 'Birlikte İzle — açık': 'Watch Together — on', 'Film ya da YouTube, oyunun köşesinde küçük pencerede': 'Movie or YouTube in a small window over your game',
  'Ekranını paylaşmak için önce bir ses kanalına gir ya da arama başlat. Birlikte İzle tek başına da çalışır.': 'Join a voice channel or start a call to share your screen. Watch Together also works on its own.',
  'HAZIR SESLER': 'BUILT-IN SOUNDS',
  'Köşede izle': 'Watch in corner', 'Köşeden kaldır': 'Remove from corner', 'Birlikte İzle — köşedeki video penceresi': 'Watch Together — corner video window', 'Bağlantıyı kes': 'Disconnect',
  'Ses ara': 'Search sounds', '＋ Ses ekle': '＋ Add sound', 'Herkes duyar': 'Everyone hears it', 'Ses panosu': 'Soundboard', 'Ses panosu ses seviyesi': 'Soundboard volume',
  'SON KULLANILANLAR': 'RECENTLY USED', 'SESLERİM': 'MY SOUNDS', 'Ses bulunamadı.': 'No sounds found.',
  'Video arka planı ve filtreler': 'Video backgrounds & filters', 'ARKA PLAN': 'BACKGROUND', 'FİLTRELER': 'FILTERS', 'Kendi resmimi kaldır': 'Remove my image', 'Tamam': 'Done',
  'Kameran açık — değişiklikleri kanaldakiler de anında görür.': 'Your camera is on — others see changes instantly.',
  'Önizleme — kamerayı açtığında bu ayarlarla görünürsün.': "Preview — you'll appear like this when you turn on your camera.",
  'Kamera bulunamadı ya da başka bir uygulama kullanıyor.': 'No camera found or another app is using it.',
  'Giriş aygıtı': 'Input device', 'Çıkış aygıtı': 'Output device', 'Ses ayarları': 'Voice settings', 'Görüntümü aynala': 'Mirror my video',
  'Oyun üstü pencere (overlay)': 'In-game overlay', 'Konuşanları oyunun köşesinde göster': 'Show speakers in the corner of your game', "Overlay'i taşı / boyutlandır": 'Move / resize overlay',
  'Kanal sohbetini göster': 'Show channel chat', 'Tam ekran': 'Full screen', 'Ses ve görüntü ayarları': 'Voice & video settings',
  'Profili görüntüle': 'View Profile', 'Kullanıcı ses seviyesi': 'User Volume', 'Sustur': 'Mute', 'Ses panosunu kapat': 'Disable Soundboard', 'Görüntüyü kapat': 'Disable Video', 'Diğer seçenekler': 'More Options', 'Diğer': 'More',
  'Gürültü engelleme açık': 'Noise suppression on', 'Gürültü engelleme kapalı': 'Noise suppression off', 'Gürültü engelleme: açık': 'Noise suppression: on', 'Gürültü engelleme: kapalı': 'Noise suppression: off',
  'Kamerayı aç': 'Turn on camera', 'Paylaşımı durdur': 'Stop sharing', 'Birlikte İzle': 'Watch Together', 'Birlikte İzle (film / YouTube)': 'Watch Together (movie / YouTube)',
  'Kamera ayarları ve filtreler': 'Camera settings & filters', 'Kanal sohbetini göster / gizle': 'Show / hide channel chat', 'Çıkış aygıtı ': 'Output device', 'Kamera bulunamadı': 'No camera found',
  'Sesin adı': 'Sound name', 'Bir emoji (isteğe bağlı)': 'An emoji (optional)', 'Ses eklendi ✔ Kanaldakiler de duyar.': 'Sound added ✔ Others will hear it too.',
  'Ses panosu için bir ses kanalında ya da aramada olmalısın.': 'Join a voice channel or call to use the soundboard.',
  'Kanalı yeniden adlandır': 'Rename channel', 'Kategoriyi yeniden adlandır': 'Rename category', 'Kategori yok': 'No category', 'Kategoriyi değiştir': 'Change category',
  'Yok': 'None', 'Aydınlık': 'Bright', 'Canlı': 'Vivid', 'Sıcak': 'Warm', 'Soğuk': 'Cool', 'Eski film': 'Vintage', 'Sepya': 'Sepia', 'Siyah beyaz': 'Black & white', 'Rüya': 'Dreamy', 'Negatif': 'Invert',
  'Hafif bulanık': 'Slight blur', 'Bulanık': 'Blur', 'Gün batımı': 'Sunset', 'Uzay': 'Space', 'Orman': 'Forest', 'Oyun odası': 'Game room', 'Sade': 'Plain', 'Kendi resmin': 'Your image',
};
const I18N_RX = [
  [/^(.+) izin verdi — ekranın üzerinde fareyi ve klavyeyi kullanabilirsin$/, '$1 allowed it — you can use the mouse and keyboard on their screen'], [/^(.+) kontrol isteğini reddetti$/, '$1 declined your control request'], [/^(.+) kontrolü geri aldı$/, '$1 took back control'],
  [/^🖱️ (.+) bilgisayarını kontrol ediyor \(durdurmak: Ctrl\+Shift\+X\)$/, '🖱️ $1 is controlling your computer (stop: Ctrl+Shift+X)'], [/^🖱️ (.+) artık bilgisayarını kontrol etmiyor$/, '🖱️ $1 is no longer controlling your computer'],
  [/^(.+) tek bir pencere paylaşıyor; kontrol sadece tüm ekran paylaşımında çalışır\.$/, '$1 is sharing a single window; control only works with full-screen sharing.'],
  [/^(.+) sunucusuna arkadaşlarını davet et$/, 'Invite friends to $1'], [/^(\d+) üye · Sahibi: (.+?)( · Kuruluş: (.+))?$/, (m, n, o, _x, d) => `${n} members · Owner: ${o}` + (d ? ` · Created: ${d}` : '')],
  [/^seni (.+) sunucusuna davet etti$/, 'invited you to $1'], [/^(.+) sunucusuna hoş geldin! 👋$/, 'Welcome to $1! 👋'],
  [/^(.+) kanalına çağır$/, '$1 — invite to channel'], [/^seni (.+) › (.+) ses kanalına çağırıyor$/, 'is inviting you to $1 › $2'], [/^seni (.+) › (.+) ses kanalına çağırdı$/, 'invited you to $1 › $2'],
  [/^(.+) sese çağrıldı$/, '$1 was invited to voice'], [/^(.+) çağrılıyor…$/, 'Ringing $1…'], [/^(.+) çağrını kabul etti$/, '$1 accepted your invite'], [/^(.+) çağrını reddetti$/, '$1 declined your invite'], [/^(.+) çağrına cevap vermedi$/, '$1 did not answer your invite'], [/^(.+) zaten bu kanalda\.$/, '$1 is already in this channel.'],
  [/^1 Ortak Sunucu$/, '1 Mutual Server'], [/^(\d+) Ortak Sunucu$/, '$1 Mutual Servers'], [/^ORTAK SUNUCULAR — (\d+)$/, 'MUTUAL SERVERS — $1'], [/^Aramada · (.+)$/, 'In call · $1'],
  [/^#(.+) kanalına mesaj gönder$/, 'Message #$1'], [/^(.+) yazıyor…$/, '$1 is typing…'], [/^(.+) seni aradı ama cevap vermedin\.$/, 'You missed a call from $1.'],
  [/^#(.+) kanalına hoş geldin!$/, 'Welcome to #$1!'], [/^(.+) ile konuşuyorsun\.$/, "You're talking with $1."], [/^(.+) aranıyor…$/, 'Calling $1…'],
  [/^Gecikme: (.+) · Paket kaybı: %(\d+)( — bağlantı zayıf)?$/, (m, a, b, c) => `Ping: ${a} · Packet loss: ${b}%${c ? ' — weak connection' : ''}`],
  [/^görüntülü bir arama başlattı$/, 'started a video call'], [/^bir arama başlattı$/, 'started a call'],
  [/^Sesli arama — (.+)$/, (m, d) => 'Voice call — ' + i18nDur(d)], [/^Görüntülü arama — (.+)$/, (m, d) => 'Video call — ' + i18nDur(d)], [/^Arama reddedildi$/, 'Call declined'], [/^Cevapsız arama$/, 'Missed call'],
  [/^(\d+) sn$/, '$1 s'],
  [/^@ (.+?)\s+● çevrimiçi$/, '@ $1  ● online'], [/^@ (.+?)\s+⛔ rahatsız etmeyin$/, '@ $1  ⛔ do not disturb'],
  [/^Arama bitti \((.+)\)$/, (m, d) => `Call ended (${i18nDur(d)})`], [/^(.+) aramayı reddetti$/, '$1 declined the call'], [/^(.+) cevap vermedi$/, '$1 did not answer'],
  [/^(1) Ortak Sunucu$/, '1 Mutual Server'], [/^(\d+) dk (\d+) sn$/, '$1 min $2 s'], [/^@(.+) · Çevrimiçi$/, '@$1 · Online'], [/^@(.+) · Çevrimdışı$/, '@$1 · Offline'],
  [/^@(.+) · Rahatsız etmeyin$/, '@$1 · Do Not Disturb'], [/^ · Çevrimdışı$/, ' · Offline'], [/^Sen$/, 'You'], [/^(.+) \(sen\)$/, '$1 (you)'],
  [/^Sen: (.*)$/s, 'You: $1'], [/^(.+) engellendi$/, '$1 blocked'], [/^(.+) kullanıcısının engeli kaldırıldı$/, '$1 unblocked'],
];
function i18nDur(d) { return d.replace(/(\d+) dk/, '$1 min').replace(/(\d+) sn/, '$1 s'); }
// kullanıcı içeriği: çevrilmez
const I18N_SKIP = '.text,.head,.last,.plabel,.dp-name,.reply-quote,.quote,.att-file,input,textarea,select option[data-raw],[data-no-i18n]';
const I18N_ORIG = new WeakMap();
function i18nLang() { return (typeof S !== 'undefined' && S.lang) || 'tr'; }
function i18nTr(str) {
  if (!str) return null;
  if (Object.prototype.hasOwnProperty.call(I18N_EN, str)) return I18N_EN[str];
  const m = /^([^A-Za-z0-9ÇĞİÖŞÜçğıöşü#@(]*)(.*?)([\s.:…!]*)$/s.exec(str);
  const pre = m ? m[1] : '', core = m ? m[2] : str, post = m ? m[3] : '';
  if (core && Object.prototype.hasOwnProperty.call(I18N_EN, core)) return pre + I18N_EN[core] + post;
  for (const [re, to] of I18N_RX) {
    if (re.test(core)) return pre + core.replace(re, to) + post;
    if (re.test(str)) return str.replace(re, to);
  }
  return null;
}
function i18nText(node) {
  const p = node.parentElement; if (!p || p.closest(I18N_SKIP) || p.closest('script,style')) return;
  const cur = node.nodeValue;
  const rec = I18N_ORIG.get(node);
  if (rec && cur === rec.out) { if (i18nLang() === 'tr') { node.nodeValue = rec.tr; } return; }
  if (i18nLang() !== 'en') { I18N_ORIG.delete(node); return; }
  const t = cur.trim(); if (!t || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(t)) return;
  const tr = i18nTr(t); if (tr == null) return;
  const out = cur.replace(t, tr);
  I18N_ORIG.set(node, { tr: cur, out });
  node.nodeValue = out;
}
function i18nAttr(el) {
  if (el.closest && el.closest('[data-no-i18n]')) return;
  for (const a of ['placeholder', 'title']) {
    const v = el.getAttribute(a); if (!v) continue;
    const key = 'i18n' + a; const orig = el.dataset[key];
    if (i18nLang() === 'en') {
      if (orig && v === el.dataset[key + 'Out']) continue;
      const tr = i18nTr(v.trim()); if (tr == null) continue;
      el.dataset[key] = v; el.dataset[key + 'Out'] = tr; el.setAttribute(a, tr);
    } else if (orig && v === el.dataset[key + 'Out']) { el.setAttribute(a, orig); delete el.dataset[key]; delete el.dataset[key + 'Out']; }
  }
}
function i18nWalk(root) {
  if (!root) return;
  if (root.nodeType === 3) return i18nText(root);
  if (root.nodeType !== 1) return;
  i18nAttr(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n; while ((n = w.nextNode())) { if (n.nodeType === 3) i18nText(n); else i18nAttr(n); }
}
let i18nBusy = false;
const i18nObs = new MutationObserver((muts) => {
  if (i18nBusy || i18nLang() !== 'en') return;
  i18nBusy = true;
  try {
    for (const m of muts) {
      if (m.type === 'characterData') i18nText(m.target);
      else if (m.type === 'attributes') i18nAttr(m.target);
      else m.addedNodes.forEach(i18nWalk);
    }
  } finally { i18nBusy = false; }
});
function i18nApply() {
  i18nBusy = true;
  try { i18nWalk(document.body); } finally { i18nBusy = false; }
  document.documentElement.lang = i18nLang() === 'en' ? 'en' : 'tr';
}
function setLang(l) {
  S.lang = l === 'en' ? 'en' : 'tr'; save();
  i18nApply();
  if (typeof renderAll === 'function' && st.user) { try { renderAll(); renderDmList(); if (typeof renderMessages === 'function') renderMessages(); if (Array.isArray(st.lastDmMsgs)) renderDm(st.lastDmMsgs); if (st.dmWith) { uiRenderDmInfo(); uiRenderProfile(); } } catch {} }
}
(function bindI18n() {
  i18nObs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title'] });
  const sel = $('#langSelect');
  if (sel) { sel.value = i18nLang(); sel.onchange = () => setLang(sel.value); }
  if (i18nLang() === 'en') i18nApply();
})();
