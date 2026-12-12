import json, html, re, os
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test-output', 'rehber')
items = json.load(open(os.path.join(BASE, 'items.json')))
secs = []
for it in items:
    if not secs or secs[-1][0] != it['sec']: secs.append((it['sec'], []))
    secs[-1][1].append(it)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower().translate(str.maketrans('çğıöşü', 'cgiosu'))).strip('-')
e = html.escape
nav = ''.join(f'<a href="#{slug(s)}">{e(s)}</a>' for s, _ in secs)
body = ''
num = 0
for s, its in secs:
    cards = ''
    for it in its:
        num += 1
        cards += f'''<article class="card"><div class="ch"><span class="n">{num}</span><h3>{e(it["title"])}</h3></div><p>{e(it["desc"])}</p><button class="shot" data-src="{it["img"]}" aria-label="Görüntüyü büyüt"><img loading="lazy" src="{it["img"]}" alt="{e(it["title"])} — basınca ekran"></button></article>'''
    body += f'<section id="{slug(s)}" class="band"><h2>{e(s)}</h2><div class="grid">{cards}</div></section>'
page = f'''<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OyunSes düğme rehberi</title>
<meta name="claude:search" content="OyunSes masaüstü sesli sohbet uygulamasındaki her düğmenin ne işe yaradığını anlatan resimli rehber. Her düğme kırmızı çerçeveyle işaretli ekran görüntüsüyle gösterilir; görüntüye dokununca büyür. Koyu, uygulamanın kendi renklerinde, telefonda okunacak şekilde.">
<style>
/* VOICE: sakin, açıklayıcı kullanım kılavuzu
   IDEA: oyun kutusundan çıkan resimli kullanım kitapçığı
   PICTURE: her düğmenin basılınca görünen ekranı, düğme kırmızı çerçeveli
   COLOUR and TYPE: uygulamanın koyu grisi, mor vurgu, kırmızı işaret; Inter
   LAYOUT: bölüm bağlantıları, tek sütun kartlar (geniş ekranda iki sütun) */
:root{{color-scheme:dark;--bg:#1e1f22;--card:#2b2d31;--ink:#e3e5e8;--mut:#a5aab2;--ac:#5865f2;--red:#ff3b30}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Inter",system-ui,sans-serif;overflow-x:clip}}
.band{{padding:clamp(20px,4vw,44px) max(4vw,14px)}}
@media (prefers-reduced-motion:reduce){{*,*::before,*::after{{animation:none!important;transition:none!important}}}}
</style><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap"></head><body>
<style>
header{{background:linear-gradient(160deg,#3c45a5,#1e1f22 70%);padding:clamp(28px,6vw,64px) max(4vw,14px) 22px}}
header h1{{font-size:clamp(30px,6vw,48px);line-height:1.05;margin:0 0 10px;font-weight:800;text-wrap:balance}}
header p{{margin:0;max-width:62ch;color:#d4d7f5}}
.key{{display:inline-block;border:3px solid var(--red);border-radius:6px;padding:0 6px;color:#fff;font-weight:600}}
.nav{{position:sticky;top:0;z-index:3;display:flex;gap:8px;overflow-x:auto;padding:10px max(4vw,14px);background:rgba(30,31,34,.94);backdrop-filter:blur(8px);border-bottom:1px solid #111}}
.nav a{{flex:none;color:var(--ink);text-decoration:none;background:var(--card);padding:8px 14px;border-radius:20px;font-size:14px;min-height:40px;display:flex;align-items:center}}
.nav a:hover,.nav a:focus-visible{{background:var(--ac);outline:none}}
html{{scroll-padding-top:70px}}
</style>
<header><h1>OyunSes düğme rehberi</h1><p>Her başlık bir düğme. Altındaki resim o düğmeye basınca ekranın ne hâle geldiğini gösteriyor; düğme <span class="key">kırmızı çerçeveyle</span> işaretli. Resme dokununca büyür, parmakla kaydırıp yakından bakabilirsin. Resimlerdeki Emre ve Ali test için açılmış iki örnek hesap.</p></header>
<nav class="nav">{nav}</nav>
<style>
.band h2{{font-size:24px;margin:0 0 14px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:16px}}
.card{{background:var(--card);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px}}
.ch{{display:flex;align-items:center;gap:10px}}
.ch h3{{margin:0;font-size:18px;line-height:1.25}}
.n{{flex:none;width:30px;height:30px;border-radius:50%;background:var(--ac);color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}}
.card p{{margin:0;color:var(--mut);font-size:15.5px}}
.shot{{all:unset;cursor:zoom-in;display:block;border-radius:8px;overflow:hidden;margin-top:auto;border:1px solid #111}}
.shot:focus-visible{{outline:3px solid var(--ac)}}
.shot img{{display:block;width:100%;height:auto;aspect-ratio:16/10;background:#111}}
.lb{{position:fixed;inset:0;z-index:9;background:rgba(0,0,0,.94);display:none;flex-direction:column}}
.lb.on{{display:flex}}
.lb .bar{{display:flex;gap:8px;justify-content:flex-end;padding:10px}}
.lb button{{background:#383a40;color:#fff;border:none;border-radius:8px;min-height:44px;padding:0 16px;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}}
.lb .vw{{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;display:flex;align-items:flex-start}}
.lb .vw img{{display:block;margin:auto}}
.lb.fit .vw img{{max-width:100%;max-height:100%}}
.lb:not(.fit) .vw img{{width:1280px;max-width:none}}
footer{{color:var(--mut);font-size:14px;padding:24px max(4vw,14px) 40px}}
</style>
{body}
<footer>OyunSes 1.9 sürümüyle çekildi. Bazı düğmeler (dosya seçme, tam ekran) Windows'un kendi penceresini açtığı için resimde sadece düğmenin yeri gösteriliyor.</footer>
<div class="lb fit" id="lb" role="dialog" aria-label="Büyük görüntü"><div class="bar"><button id="zoom">Gerçek boyut</button><button id="close">Kapat ✕</button></div><div class="vw"><img id="lbimg" alt=""></div></div>
<script>{{
const lb=document.getElementById('lb'),im=document.getElementById('lbimg'),z=document.getElementById('zoom');
document.querySelectorAll('.shot').forEach(b=>b.addEventListener('click',()=>{{im.src=b.dataset.src;lb.classList.add('on','fit');z.textContent='Gerçek boyut';}}));
z.addEventListener('click',()=>{{lb.classList.toggle('fit');z.textContent=lb.classList.contains('fit')?'Gerçek boyut':'Ekrana sığdır';}});
const close=()=>lb.classList.remove('on');
document.getElementById('close').addEventListener('click',close);
document.addEventListener('keydown',e=>{{if(e.key==='Escape')close();}});
}}</script></body></html>'''
open(os.path.join(BASE, 'index.html'), 'w').write(page)
print(len(items), 'items', len(page), 'bytes')
