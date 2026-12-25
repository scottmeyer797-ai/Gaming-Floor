import json
T=json.load(open('/tmp/sv/t.json'))
Q="Qwen3-TTS, Apache 2.0";C="Chatterbox, MIT. Built from a voice someone donated for free use (CC0)";K="Kokoro, Apache 2.0"
V=[("Low and laid back",[(11,"Deepest of the set, takes its time",C),(8,"Even and very relaxed, hardly goes up or down",C),(3,"A little raspy, late-night chat",Q),(2,"Dry and understated, deadpan",Q)]),
("Everyday guy",[(1,"Showing a friend something on his phone",Q),(4,"Clear and friendly American, slowest read",Q),(7,"Quick and natural",'Chatterbox, MIT. Its built-in voice'),(9,"Steady and calm",C),(10,"More ups and downs, more playful",C)]),
("British",[(5,"Soft southern English, friendly",Q)]),
("Women",[(6,"Warm and slightly husky, playful",Q),(12,"Lighter and expressive",C)]),
("Same maker as last time",[(13,"Quick, mid-low. You haven't heard this one",K),(14,"Quick, higher. You haven't heard this one",K)])]
rows="".join(f'<h2>{g}</h2><div class="rows">'+"".join(f'<div class="row" id="r{n}"><button class="play" data-p="{n}" aria-label="Play voice {n}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="a" d="M7 4v16l13-8z"/><path class="b" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg></button><div class="tx"><strong>Voice {n}</strong><span>{d}</span><small>{l}</small></div><button class="keep" data-k="{n}" aria-pressed="false" aria-label="Keep voice {n}">Keep</button></div>' for n,d,l in vs)+"</div>" for g,vs in V)
h=r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Pick your voice</title>
<meta name="claude:search" content="A voice picker for short vertical game videos. Fourteen numbered AI voices read the same casual line over the viewer's own sword fight footage, with purple highlight subtitles. The viewer keeps favourites and copies their numbers. Crimson header, phone-shaped preview, grouped rows. Also called a voice sampler or voice audition page.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@900&family=Saira+Extra+Condensed:wght@800&family=Saira:wght@400;600&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#1d0b18);--ink:light-dark(#24101f,#fbeef3);--soft:light-dark(#f9e6ea,#34162a);--line:light-dark(#e3bfc8,#5a2a45);--quiet:light-dark(#6d4a5c,#d0a9bb);--red:#a80f38;--pick:light-dark(#a80f38,#ff7d9b);--onpick:light-dark(#fff,#1d0b18)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 Saira,system-ui,sans-serif;overflow-x:clip;padding-bottom:calc(84px + env(safe-area-inset-bottom))}
h1,h2{font-family:"Saira Extra Condensed",Impact,sans-serif;font-weight:800;line-height:1.02;margin:0;text-wrap:balance}
h1{font-size:clamp(38px,6vw,60px)}h2{font-size:30px;margin:30px 0 12px}h2:first-child{margin-top:0}
p{margin:0;max-width:56ch}
header{background:var(--red);color:#fff}header .in{display:grid;gap:12px}
.in{max-width:1080px;margin:auto;padding:clamp(20px,4vw,40px) max(16px,4vw)}
.main{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:40px;align-items:start}
.side{position:sticky;top:20px}.phone{position:relative;aspect-ratio:27/35;overflow:hidden;border-radius:14px;background:#14091c;container-type:inline-size;color:#fff}
.phone video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0}.phone video.on{opacity:1}
.cap{position:absolute;left:4cqw;right:4cqw;top:88cqw;display:flex;flex-wrap:wrap;justify-content:center;gap:1cqw;font:900 8.8cqw/1.25 Montserrat,sans-serif;text-transform:uppercase}
.cap span{padding:0 1.8cqw;border-radius:1.8cqw;-webkit-text-stroke:1.4cqw #000;paint-order:stroke fill}.cap .cur{background:#7a2cff}
button{font:600 16px/1.2 Saira,system-ui,sans-serif;min-height:44px;border:0;border-radius:6px;padding:10px 16px;cursor:pointer;color:inherit;background:none}
button:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
.rows{display:grid;gap:8px}
.row{display:flex;gap:14px;align-items:center;background:var(--soft);border-radius:8px;padding:12px 14px}
.tx{flex:1;display:grid;gap:1px}.tx strong{font-size:18px}.tx small{font-size:14px;color:var(--quiet)}
.play{flex:none;width:52px;height:52px;border-radius:50%;padding:14px;background:var(--pick);color:var(--onpick)}
.play svg{display:block;width:24px;height:24px;fill:currentColor}.play .b,.row.now .a{display:none}.row.now .b{display:block}
.keep{flex:none;width:76px;border:1px solid var(--line);background:var(--bg)}.keep[aria-pressed=true]{background:var(--pick);color:var(--onpick);border-color:var(--pick)}
#bar{position:fixed;inset:auto 0 0;background:var(--ink);color:var(--bg);padding-bottom:env(safe-area-inset-bottom)}
#bar div{max-width:1080px;margin:auto;padding:12px max(16px,4vw);display:flex;gap:14px;align-items:center}
#sum{flex:1;font-weight:600}#copy{background:var(--bg);color:var(--ink);white-space:nowrap}#copy:disabled{opacity:.5;cursor:default}
@media(max-width:760px){.main{grid-template-columns:minmax(0,1fr);gap:22px}.side{order:-1;top:0;z-index:2;background:var(--bg);margin:0 calc(-1*max(16px,4vw));padding:10px;border-bottom:1px solid var(--line)}.phone{width:min(36vw,150px);margin:auto}.row{padding:10px;gap:10px}}
</style></head><body>
<header><div class="in"><h1>Pick your voice</h1><p>Fourteen new voices, same line, on your own footage. Keep the ones you like, then tell Claude the numbers. All are free, and you can use them in videos that earn money.</p></div></header>
<div class="in main"><main>__ROWS__</main>
<div class="side"><div class="phone"><video src="s1.mp4" poster="still.jpg" class="on" muted playsinline preload="auto"></video><video src="s2.mp4" muted playsinline preload="auto"></video><video src="s3.mp4" muted playsinline preload="auto"></video><div id="cap"></div></div></div></div>
<div id="bar"><div><span id="sum" role="status"></span><button id="copy">Copy</button></div></div>
<script>{
const T=__T__,W="So I've been making a sword fighting game with AI This was the first version it's literally two circles And this is what it looks like now".split(" "),CUT=[4,8,10,15,19,22,27],SH=[0,10,19];
const $=i=>document.getElementById(i),vids=[...document.querySelectorAll("video")],au=new Audio();
let now=0,shot=-1,last="",keep=new Set;try{keep=new Set(JSON.parse(localStorage.getItem("keep")||"[]"))}catch{}
function show(){document.querySelectorAll("[data-k]").forEach(b=>{const k=keep.has(+b.dataset.k);b.setAttribute("aria-pressed",k);b.textContent=k?"Kept":"Keep"});
 const l=[...keep].sort((a,b)=>a-b);$("sum").textContent=l.length?`Kept: ${l.join(", ")}`:"Nothing kept yet";$("copy").disabled=!l.length;try{localStorage.setItem("keep",JSON.stringify(l))}catch{}}
function mark(){document.querySelectorAll(".row").forEach(r=>r.classList.toggle("now",r.id=="r"+now));document.querySelectorAll("[data-p]").forEach(b=>b.setAttribute("aria-label",(b.dataset.p==now?"Stop":"Play")+" voice "+b.dataset.p))}
function stop(){au.pause();vids.forEach(v=>v.pause());now=0;shot=-1;mark()}
function play(n){const same=n==now;stop();if(same)return;now=n;mark();au.src=`v${n}.mp3`;au.play().catch(()=>{if(now==n){stop();$("sum").textContent="That one did not play. Tap it again."}})}
au.onended=stop;
function frame(){if(now){const t=au.currentTime,s=T[now];let i=-1;for(let k=0;k<27;k++)if(t>=s[k]-.03)i=k;
 const sh=i<10?0:i<19?1:2;if(sh!=shot){shot=sh;vids.forEach((v,k)=>{v.classList.toggle("on",k==sh);if(k==sh){v.currentTime=0;v.play().catch(()=>{})}else v.pause()})}
 let a=0,h="";if(i>=0)for(const c of CUT){if(i<c){h=W.slice(a,c).map((x,k)=>`<span class="${a+k==i?"cur":""}">${x}</span>`).join("");break}a=c}
 if(h!=last){last=h;$("cap").innerHTML=`<div class="cap">${h}</div>`}}requestAnimationFrame(frame)}
document.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>play(+b.dataset.p));
document.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{const n=+b.dataset.k;keep.has(n)?keep.delete(n):keep.add(n);show()});
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText("Voices I like: "+[...keep].sort((a,b)=>a-b).join(", "));$("copy").textContent="Copied"}catch{$("copy").textContent="Just say them"}setTimeout(()=>$("copy").textContent="Copy",1800)};
show();requestAnimationFrame(frame);
}</script></body></html>'''
open('/tmp/pick2/index.html','w').write(h.replace('__ROWS__',rows).replace('__T__',json.dumps(T,separators=(',',':'))))
