'use strict';
/* OyunSes — emoji verisi ve seçici (1.8). Her satır: emoji + aranabilir kelimeler (Türkçe ve İngilizce). */
const EMOJI_CATS = [
  { id: 'faces', icon: '😀', tr: 'Yüzler ve duygular', en: 'Smileys & emotion', data: `
😀 gülen mutlu smile happy grin|😃 gülen mutlu smiley|😄 gülen kahkaha laugh|😁 sırıtan grin|😆 kahkaha laughing|😅 terli gülen sweat|🤣 yerlerde gülmek rofl|😂 gülmekten ağlayan joy lol|🙂 hafif gülümseme slight smile|🙃 ters upside down|😉 göz kırpan wink|😊 utangaç mutlu blush|😇 melek angel innocent|🥰 aşık kalpli love hearts|😍 aşık kalp göz heart eyes|🤩 yıldız göz star struck|😘 öpücük kiss|😋 lezzetli yum|😛 dil tongue|😜 göz kırpan dil wink tongue|🤪 çılgın crazy zany|😝 dil çıkaran squint tongue|🤑 para money|🤗 sarılma hug|🤭 ağzını kapatan oops|🤫 sus shush|🤔 düşünen thinking hmm|🤐 fermuar zip|🤨 kaşı kalkık raised eyebrow|😐 nötr neutral|😑 ifadesiz expressionless|😶 ağızsız no mouth|😏 sinsi smirk|😒 sıkılmış unamused|🙄 göz deviren eye roll|😬 sırıtan grimace|😮‍💨 nefes exhale|🤥 yalancı lying|😌 rahat relieved|😔 dalgın pensive|😪 uykulu sleepy|🤤 salya drool|😴 uyuyan sleeping|😷 maske mask sick|🤒 ateşli hasta fever|🤕 yaralı hurt|🤢 midesi bulanan nauseated|🤮 kusan vomit|🥵 sıcak hot|🥶 soğuk cold|🥴 sarhoş woozy|😵 baş dönmesi dizzy|🤯 beyni patlayan mind blown|🤠 kovboy cowboy|🥳 parti party|😎 havalı gözlük cool sunglasses|🤓 inek nerd|🧐 monokl monocle|😕 kafası karışık confused|😟 endişeli worried|🙁 üzgün frown|😮 şaşkın surprised|😯 şaşkın hushed|😲 şok astonished|😳 utanmış flushed|🥺 yalvaran pleading|😦 şaşkın frowning|😧 üzgün anguished|😨 korkmuş fearful|😰 terli endişe anxious|😥 üzgün rahatlamış sad relieved|😢 ağlayan cry|😭 hıçkıran sob|😱 çığlık scream|😖 bezgin confounded|😣 sabır persevere|😞 hayal kırıklığı disappointed|😓 ter sweat|😩 yorgun weary|😫 bitkin tired|🥱 esneyen yawn|😤 burnundan soluyan triumph|😡 kızgın angry rage|😠 öfkeli angry|🤬 küfür cursing|😈 şeytan devil|💀 kuru kafa ölü skull dead|☠️ korsan skull crossbones|💩 kaka poop|🤡 palyaço clown|👻 hayalet ghost|👽 uzaylı alien|🤖 robot robot|😺 kedi cat|😹 gülen kedi cat joy|❤️ kalp kırmızı heart love|🧡 turuncu kalp orange heart|💛 sarı kalp yellow heart|💚 yeşil kalp green heart|💙 mavi kalp blue heart|💜 mor kalp purple heart|🖤 siyah kalp black heart|🤍 beyaz kalp white heart|💔 kırık kalp broken heart|💕 kalpler hearts|💯 yüz puan hundred 100|💢 öfke anger|💥 patlama boom|💫 baş dönmesi dizzy star|💦 su damlası sweat drops|💨 hızlı dash|💬 konuşma balonu speech|💤 uyku zzz` },
  { id: 'people', icon: '👍', tr: 'İnsanlar ve eller', en: 'People & hands', data: `
👍 beğen başparmak like thumbs up|👎 beğenme dislike thumbs down|👌 tamam ok|✌️ zafer barış victory peace|🤞 şans fingers crossed|🤟 seni seviyorum love you|🤘 rock|🤙 ara beni call me|👈 sol left|👉 sağ right|👆 yukarı up|👇 aşağı down|☝️ işaret point|✋ el dur hand stop|🤚 el raised back|🖐️ el beş hand|🖖 vulkan|👋 el sallama selam wave hi|🤝 tokalaşma handshake deal|🙏 lütfen dua teşekkür pray please thanks|👏 alkış clap|🙌 hurra raise hands|👐 açık eller open hands|🤲 avuç palms|💪 güç kas strong muscle|🦾 robot kol mechanical arm|✍️ yazma write|💅 oje nail|👀 gözler bakıyor eyes look|👁️ göz eye|🧠 beyin brain|👶 bebek baby|🧒 çocuk child|👦 erkek çocuk boy|👧 kız çocuk girl|🧑 kişi person|👨 adam man|👩 kadın woman|🧓 yaşlı older|👮 polis police|🕵️ dedektif detective|💂 muhafız guard|👷 işçi worker|🧑‍🌾 çiftçi farmer|🧑‍🍳 aşçı cook|🧑‍💻 yazılımcı technologist|🧑‍🚀 astronot astronaut|🦸 süper kahraman superhero|🦹 kötü adam villain|🧙 büyücü mage|🧛 vampir vampire|🧟 zombi zombie|🙋 el kaldıran raising hand|🤷 bilmiyorum shrug|🤦 facepalm|🙇 eğilen bow|🏃 koşan run|💃 dans dance|🕺 dansçı dancer` },
  { id: 'nature', icon: '🐶', tr: 'Hayvanlar ve doğa', en: 'Animals & nature', data: `
🐶 köpek dog|🐱 kedi cat|🐭 fare mouse|🐹 hamster|🐰 tavşan rabbit|🦊 tilki fox|🐻 ayı bear|🐼 panda|🐨 koala|🐯 kaplan tiger|🦁 aslan lion|🐮 inek cow|🐷 domuz pig|🐸 kurbağa frog|🐵 maymun monkey|🙈 görmedim see no evil|🙉 duymadım hear no evil|🙊 söylemedim speak no evil|🐔 tavuk chicken|🐧 penguen penguin|🐦 kuş bird|🦆 ördek duck|🦅 kartal eagle|🦉 baykuş owl|🐺 kurt wolf|🐴 at horse|🦄 tek boynuzlu unicorn|🐝 arı bee|🦋 kelebek butterfly|🐌 salyangoz snail|🐞 uğur böceği ladybug|🐢 kaplumbağa turtle|🐍 yılan snake|🐙 ahtapot octopus|🦈 köpekbalığı shark|🐬 yunus dolphin|🐳 balina whale|🐟 balık fish|🦖 dinozor dinosaur t-rex|🐉 ejderha dragon|🌵 kaktüs cactus|🌲 çam ağacı tree|🌳 ağaç tree|🌴 palmiye palm|🌱 filiz seedling|🌿 bitki herb|🍀 yonca şans clover luck|🍁 akçaağaç yaprak maple|🌾 buğday başak ekin rice harvest farming|🌻 ayçiçeği sunflower|🌹 gül rose|🌸 çiçek blossom|🌺 hibiskus|💐 buket bouquet|🌞 güneş sun|🌙 ay moon|⭐ yıldız star|🌟 parlayan yıldız glowing star|✨ parıltı sparkles|⚡ şimşek lightning|🔥 ateş yangın fire lit|🌈 gökkuşağı rainbow|☀️ güneşli sunny|⛅ bulutlu cloudy|🌧️ yağmur rain|⛈️ fırtına storm|❄️ kar snow|☃️ kardan adam snowman|🌊 dalga wave|💧 damla drop` },
  { id: 'food', icon: '🍕', tr: 'Yiyecek ve içecek', en: 'Food & drink', data: `
🍏 yeşil elma green apple|🍎 elma apple|🍐 armut pear|🍊 portakal orange|🍋 limon lemon|🍌 muz banana|🍉 karpuz watermelon|🍇 üzüm grapes|🍓 çilek strawberry|🍒 kiraz cherry|🍑 şeftali peach|🥭 mango|🍍 ananas pineapple|🥥 hindistan cevizi coconut|🥝 kivi kiwi|🍅 domates tomato|🥑 avokado avocado|🍆 patlıcan eggplant|🥔 patates potato|🥕 havuç carrot|🌽 mısır corn|🌶️ biber pepper hot|🥒 salatalık cucumber|🥦 brokoli broccoli|🧄 sarımsak garlic|🧅 soğan onion|🍞 ekmek bread|🥐 kruvasan croissant|🧀 peynir cheese|🥚 yumurta egg|🍳 sahanda pan egg|🥓 pastırma bacon|🍗 tavuk but chicken leg|🍖 et meat|🌭 sosisli hotdog|🍔 hamburger burger|🍟 patates kızartması fries|🍕 pizza|🥪 sandviç sandwich|🌮 tako taco|🌯 dürüm burrito wrap|🥙 döner kebap kebab|🥗 salata salad|🍝 makarna spaghetti|🍜 çorba ramen noodle|🍣 suşi sushi|🍤 karides shrimp|🍰 pasta cake|🎂 doğum günü pastası birthday cake|🧁 kek cupcake|🍩 donut|🍪 kurabiye cookie|🍫 çikolata chocolate|🍬 şeker candy|🍭 lolipop lollipop|🍿 patlamış mısır popcorn|🍦 dondurma ice cream|☕ kahve çay coffee tea|🍵 çay tea|🧃 meyve suyu juice|🥤 kola soda|🍺 bira beer|🍻 şerefe cheers|🍷 şarap wine|🥂 kadeh toast|🧊 buz ice` },
  { id: 'activity', icon: '🎮', tr: 'Oyun ve etkinlik', en: 'Gaming & activities', data: `
🎮 oyun gamepad game|🕹️ joystick oyun arcade|👾 uzaylı oyun space invader|🎲 zar dice|♟️ satranç chess|🧩 yapboz puzzle|🎯 hedef dart target|🎳 bowling|🏆 kupa şampiyon trophy win|🥇 altın madalya gold medal first|🥈 gümüş madalya silver|🥉 bronz madalya bronze|🏅 madalya medal|🎖️ nişan military medal|⚽ futbol football soccer|🏀 basketbol basketball|🏈 amerikan futbolu|⚾ beyzbol baseball|🎾 tenis tennis|🏐 voleybol volleyball|🏉 ragbi rugby|🎱 bilardo billiards|🏓 masa tenisi ping pong|🥊 boks boxing|🥋 dövüş sanatı martial arts|⛳ golf|🎣 balık tutma fishing|🏹 ok yay bow|🎿 kayak ski|🏂 snowboard|🏋️ ağırlık weight lifting|🚴 bisiklet bike|🏎️ yarış arabası racing car|🎤 mikrofon şarkı mic karaoke|🎧 kulaklık headphones|🎵 müzik notası music|🎶 müzik music notes|🎸 gitar guitar|🎹 piyano piano|🥁 davul drum|🎬 film klaket movie|🎥 kamera film camera|📺 televizyon tv|🎨 resim art|🎭 tiyatro theater|🎉 kutlama parti tada party|🎊 konfeti confetti|🎁 hediye gift|🎈 balon balloon|🎆 havai fişek fireworks|🎇 maytap sparkler|🧨 patlayıcı firecracker` },
  { id: 'travel', icon: '🚗', tr: 'Araçlar ve yerler', en: 'Travel & places', data: `
🚗 araba car|🚕 taksi taxi|🚙 cip suv|🏎️ yarış arabası race car|🚓 polis arabası police car|🚑 ambulans ambulance|🚒 itfaiye fire engine|🚐 minibüs van|🚚 kamyon truck|🚛 tır lorry|🚜 traktör tractor farming|🏍️ motosiklet motorcycle|🛵 scooter|🚲 bisiklet bicycle|🚨 siren|🚁 helikopter helicopter|✈️ uçak airplane|🛩️ küçük uçak small plane|🚀 roket rocket|🛸 ufo|🚢 gemi ship|⛵ yelkenli sailboat|🚤 sürat teknesi speedboat|⚓ çapa anchor|🚂 tren train|🚇 metro subway|🏠 ev house home|🏡 bahçeli ev garden house|🏘️ evler houses|🏢 bina office|🏰 kale castle|🏟️ stadyum stadium|🗽 özgürlük heykeli statue|🌍 dünya earth|🗺️ harita map|🧭 pusula compass|⛰️ dağ mountain|🌋 yanardağ volcano|🏖️ plaj beach|🏝️ ada island|🏕️ kamp camping|🌃 gece şehir night city|🌉 köprü bridge|⛽ benzin fuel|🚦 trafik ışığı traffic light|🚧 inşaat construction` },
  { id: 'objects', icon: '💡', tr: 'Nesneler', en: 'Objects', data: `
💡 ampul fikir idea bulb|🔦 el feneri flashlight|🕯️ mum candle|💻 laptop bilgisayar computer|🖥️ masaüstü desktop|⌨️ klavye keyboard|🖱️ fare mouse|🎧 kulaklık headset|📱 telefon phone|☎️ telefon telephone|📷 fotoğraf makinesi camera|📹 video kamera video camera|🔋 pil battery|🔌 fiş plug|💾 disket floppy save|💿 cd|📀 dvd|⏰ alarm saat alarm clock|⌛ kum saati hourglass|⏳ bekle hourglass|📅 takvim calendar|📌 raptiye pin|📎 ataş paperclip|✂️ makas scissors|🔒 kilit lock|🔓 açık kilit unlock|🔑 anahtar key|🔨 çekiç hammer|🪓 balta axe|🔧 anahtar wrench|🔩 cıvata bolt|⚙️ dişli ayar gear settings|🧲 mıknatıs magnet|💣 bomba bomb|🔫 silah su tabancası pistol gun|🗡️ hançer dagger|⚔️ kılıçlar swords|🛡️ kalkan shield|💰 para çantası money bag|💵 dolar dollar|💶 euro|💳 kart card|💎 elmas diamond gem|📦 paket box package|📫 posta kutusu mailbox|✉️ zarf mektup envelope|📝 not memo|📚 kitaplar books|📖 kitap book|🔍 büyüteç ara search|🔔 zil bell|🔕 sessiz mute bell|📢 megafon loudspeaker|🎙️ stüdyo mikrofon studio mic|🏁 bitiş bayrağı finish flag|🚩 kırmızı bayrak red flag` },
  { id: 'symbols', icon: '✅', tr: 'Semboller', en: 'Symbols', data: `
✅ onay tamam check done|☑️ kutu onay ballot check|✔️ tik check mark|❌ çarpı hayır x no|❎ çarpı kutu cross|➕ artı plus|➖ eksi minus|❓ soru question|❗ ünlem exclamation|‼️ çift ünlem double exclamation|⁉️ ünlem soru|⚠️ uyarı warning|🚫 yasak forbidden|⛔ giriş yok no entry|🔞 18 yaş|♻️ geri dönüşüm recycle|🆗 ok|🆕 yeni new|🆒 cool|🆓 bedava free|🔝 top|🔜 yakında soon|🔙 geri back|▶️ oynat play|⏸️ durdur pause|⏹️ stop|⏺️ kayıt record|⏭️ sonraki next|⏮️ önceki previous|🔁 tekrar repeat|🔀 karışık shuffle|🔊 ses yüksek loud|🔇 sessiz mute|📶 sinyal signal|🔴 kırmızı daire red circle|🟠 turuncu daire orange|🟡 sarı daire yellow|🟢 yeşil daire green|🔵 mavi daire blue|🟣 mor daire purple|⚫ siyah daire black|⚪ beyaz daire white|🔺 üçgen triangle|💠 elmas|🔷 mavi elmas|♥️ kupa heart suit|♠️ maça spade|♦️ karo diamond suit|♣️ sinek club|🔟 on ten|#️⃣ hashtag|🅰️ a|🅱️ b|ℹ️ bilgi info|🔆 parlaklık brightness|☮️ barış peace|☯️ yin yang|⚛️ atom|♾️ sonsuz infinity|🎦 sinema cinema` },
  { id: 'flags', icon: '🏳️', tr: 'Bayraklar', en: 'Flags', data: `
🇹🇷 türkiye türk turkey|🇦🇿 azerbaycan azerbaijan|🇩🇪 almanya germany|🇬🇧 ingiltere uk britain|🇺🇸 amerika abd usa|🇫🇷 fransa france|🇮🇹 italya italy|🇪🇸 ispanya spain|🇳🇱 hollanda netherlands|🇧🇪 belçika belgium|🇷🇺 rusya russia|🇺🇦 ukrayna ukraine|🇬🇷 yunanistan greece|🇧🇬 bulgaristan bulgaria|🇯🇵 japonya japan|🇰🇷 kore korea|🇨🇳 çin china|🇧🇷 brezilya brazil|🇦🇷 arjantin argentina|🇸🇦 suudi arabistan saudi|🇶🇦 katar qatar|🇨🇦 kanada canada|🏳️ beyaz bayrak white flag|🏴 siyah bayrak black flag|🏁 damalı bayrak checkered|🏳️‍🌈 gökkuşağı bayrak rainbow flag|🏴‍☠️ korsan bayrağı pirate` },
];
for (const c of EMOJI_CATS) c.items = c.data.trim().split('|').map((x) => { const t = x.trim(); const i = t.indexOf(' '); return { e: t.slice(0, i), k: t.slice(i + 1).toLocaleLowerCase('tr-TR') }; });

// Ortak emoji seçici: openEmojiPicker(anchor, onPick)
const EP = { onPick: null, use: safeParse(localStorage.getItem('oyunses-emoji-use')) };
function epLang() { return (S.lang || 'tr') === 'en' ? 'en' : 'tr'; }
function epRecent() { return Object.entries(EP.use).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([e]) => e); }
function epRender(q) {
  const grid = $('#epGrid'); grid.innerHTML = '';
  const sec = (title, list, id) => {
    if (!list.length) return;
    const h = document.createElement('div'); h.className = 'ep-sec'; h.textContent = title.toLocaleUpperCase(epLang() === 'tr' ? 'tr-TR' : 'en-US'); if (id) h.id = 'ep-' + id;
    const row = document.createElement('div'); row.className = 'ep-row';
    for (const it of list) {
      const b = document.createElement('button'); b.textContent = it.e; b.title = it.k ? it.k.split(' ')[0] : '';
      b.onmouseenter = () => { $('#epPreview').textContent = it.e; $('#epName').textContent = it.k ? ':' + it.k.split(' ')[0] + ':' : ''; };
      b.onclick = () => epPick(it.e);
      row.append(b);
    }
    grid.append(h, row);
  };
  q = (q || '').trim().toLocaleLowerCase('tr-TR');
  if (q) {
    const hits = [];
    for (const c of EMOJI_CATS) for (const it of c.items) {
      const ws = it.k.split(' ');
      const sc = ws.includes(q) ? 3 : ws.some((w) => w.startsWith(q)) ? 2 : it.k.includes(q) ? 1 : 0;
      if (sc) hits.push({ ...it, sc, u: EP.use[it.e] || 0 });
    }
    hits.sort((a, b) => b.sc - a.sc || b.u - a.u);
    if (!hits.length) { grid.innerHTML = `<div class="muted pad">${epLang() === 'en' ? 'No emoji found.' : 'Emoji bulunamadı.'}</div>`; return; }
    sec(epLang() === 'en' ? 'Results' : 'Sonuçlar', hits.slice(0, 120));
    return;
  }
  const rec = epRecent().map((e) => ({ e, k: (EMOJI_CATS.flatMap((c) => c.items).find((x) => x.e === e) || {}).k || '' }));
  sec(epLang() === 'en' ? 'Frequently used' : 'Sık kullanılanlar', rec, 'recent');
  for (const c of EMOJI_CATS) sec(c[epLang()], c.items, c.id);
}
function epPick(e) {
  EP.use[e] = (EP.use[e] || 0) + 1;
  try { localStorage.setItem('oyunses-emoji-use', JSON.stringify(EP.use)); } catch {}
  const fn = EP.onPick; closeEmojiPicker(); if (fn) fn(e);
}
function openEmojiPicker(anchor, onPick) {
  EP.onPick = onPick;
  const pop = $('#emojiPop');
  const cats = $('#epCats'); cats.innerHTML = '';
  const nav = [{ id: 'recent', icon: '🕘' }, ...EMOJI_CATS];
  for (const c of nav) {
    const b = document.createElement('button'); b.textContent = c.icon; b.title = c[epLang()] || (epLang() === 'en' ? 'Frequently used' : 'Sık kullanılanlar');
    b.onclick = () => { $('#epSearch').value = ''; epRender(''); const t = document.getElementById('ep-' + c.id); if (t) t.scrollIntoView(); };
    cats.append(b);
  }
  $('#epSearch').value = ''; $('#epSearch').placeholder = epLang() === 'en' ? 'Search emoji (e.g. fire, heart, laugh)' : 'Emoji ara (örn. gül, ateş, kalp)';
  epRender('');
  pop.classList.remove('hidden');
  const r = anchor.getBoundingClientRect();
  const w = 400, h = 420;
  pop.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
  pop.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : Math.min(r.bottom + 8, innerHeight - h - 8)) + 'px';
  setTimeout(() => $('#epSearch').focus(), 0);
}
function closeEmojiPicker() { $('#emojiPop').classList.add('hidden'); EP.onPick = null; }
document.addEventListener('DOMContentLoaded', () => {});
(function bindEmojiPop() {
  $('#epSearch').oninput = () => epRender($('#epSearch').value);
  $('#epSearch').onkeydown = (e) => {
    if (e.key === 'Escape') closeEmojiPicker();
    if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('#epGrid .ep-row button'); if (b) b.click(); }
  };
  document.addEventListener('mousedown', (e) => { if (!$('#emojiPop').classList.contains('hidden') && !e.target.closest('#emojiPop') && !e.target.closest('[data-emoji-anchor]')) closeEmojiPicker(); });
})();
