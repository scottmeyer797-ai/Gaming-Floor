import json
J=json.load(open("/tmp/k/pick.json"))
J={k:[[w,[round(x,2) for x in s],e] for w,s,e in v] for k,v in J.items()}
h=r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Pick your video style</title>
<meta name="claude:search" content="A picker for the look and sound of a short vertical game video. The viewer chooses a subtitle style, an AI voice and a music track by letter, and plays the chosen mix together on a clip of a sword fight. Crimson header, large phone-shaped preview, rows of samples. Also called a style chooser or sample board.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Inter:wght@600&family=Montserrat:ital,wght@0,900;1,900&family=Permanent+Marker&family=Pixelify+Sans:wght@600&family=Saira+Extra+Condensed:ital,wght@0,800;1,800&family=Saira:wght@400;600;700&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#1d0b18);--ink:light-dark(#24101f,#fbeef3);--soft:light-dark(#f9e6ea,#34162a);--line:light-dark(#e3bfc8,#5a2a45);--red:#a80f38;--pick:light-dark(#a80f38,#ff7d9b)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Saira,system-ui,sans-serif;overflow-x:clip;padding-bottom:96px}
h1,h2{font-family:"Saira Extra Condensed",Impact,sans-serif;font-weight:800;line-height:1.02;margin:0}
h1{font-size:clamp(38px,6vw,60px)}h2{font-size:36px}
p{margin:0;max-width:62ch}
header{background:var(--red);color:#fff}
.in{max-width:1160px;margin:auto;padding:clamp(24px,4vw,48px) max(16px,4vw)}
header .in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,310px);gap:32px;align-items:center}
header .txt{display:grid;gap:18px}
section .in{display:grid;gap:18px}section+section{border-top:1px solid var(--line)}
button{font:600 16px/1.2 Saira,system-ui,sans-serif;min-height:44px;border:0;border-radius:6px;padding:10px 18px;cursor:pointer;color:inherit;background:none}
button:focus-visible{outline:3px solid #ffb02e;outline-offset:2px}
.play{background:#fff;color:#a80f38;justify-self:start;font-size:18px;padding:14px 26px}
.phone{position:relative;aspect-ratio:9/16;width:100%;overflow:hidden;border-radius:14px;background:#14091c;container-type:inline-size;color:#fff}
.phone{scroll-margin:12px 0 120px}.phone video,.phone img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.subs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:18px}
.subs button{padding:0;text-align:left;display:grid;gap:8px;align-content:start}
.subs .phone{outline:3px solid transparent;outline-offset:3px}
[aria-pressed=true] .phone{outline-color:var(--pick)}
.nm b{color:var(--pick)}
.rows{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:10px}
.row{display:flex;gap:8px;border-radius:8px;background:var(--soft);border:2px solid transparent}
.row.on{border-color:var(--pick)}
.row .pick{flex:1;text-align:left;display:grid;gap:2px;font-weight:400}.row strong{font-size:18px}
.row .solo{align-self:center;margin-right:10px;border:1px solid var(--line);background:var(--bg)}
#bar{position:fixed;inset:auto 0 0;background:var(--ink);color:var(--bg);z-index:9}
#bar div{max-width:1160px;margin:auto;padding:10px max(16px,4vw);display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
#sum{flex:1 1 220px;font-weight:600}#bar button{background:var(--bg);color:var(--ink)}
/* subtitle styles: sizes are in units of the frame width, so they match the real video */
.cap{position:absolute;left:4cqw;right:4cqw;display:flex;flex-wrap:wrap;justify-content:center;gap:0 2.2cqw;text-align:center;line-height:1}
.cap span{display:inline-block}.cap .off{opacity:0}
.s-now{top:19cqw;font:italic 800 9.2cqw/1 "Saira Extra Condensed",sans-serif;text-transform:uppercase}.s-now span{-webkit-text-stroke:1.8cqw #14091c;paint-order:stroke fill}.s-now .hot{color:#ffa62b}
.s-a{top:106cqw;font:400 25cqw/1 Anton,Impact,sans-serif;text-transform:uppercase}.s-a span{-webkit-text-stroke:2.4cqw #000;paint-order:stroke fill;transform:rotate(-3deg)}.s-a .hot{color:#ffe600}
.s-b{top:112cqw;font:900 8.8cqw/1.25 Montserrat,sans-serif;text-transform:uppercase;gap:1cqw 1cqw}.s-b span{padding:0 1.8cqw;border-radius:1.8cqw;-webkit-text-stroke:1.4cqw #000;paint-order:stroke fill}.s-b .cur{background:#7a2cff}
.s-c{top:128cqw;font:600 5.6cqw/1.35 Inter,sans-serif}.s-c>div{background:#000b;border-radius:2cqw;padding:1.6cqw 3.4cqw}
.s-d{top:112cqw;font:400 11cqw/1.05 Bangers,cursive;color:#111}.s-d>div{background:#fff;border:1.1cqw solid #111;box-shadow:1.8cqw 1.8cqw 0 #e0183f;padding:2cqw 4cqw;transform:rotate(-3deg) skewX(-6deg)}.s-d .hot{color:#d3102f}
.s-e{top:122cqw;font:600 6.6cqw/1.3 "Pixelify Sans",monospace}.s-e>div{width:100%;min-height:24cqw;text-align:left;background:#101a4ae6;border:.9cqw solid #fff;border-radius:1.5cqw;padding:5cqw 4cqw 2cqw;position:relative}.s-e i{position:absolute;top:-4.6cqw;left:3cqw;background:#fff;color:#101a4a;font-style:normal;font-size:5cqw;padding:0 2.4cqw;border-radius:1cqw}.s-e .hot{color:#ffe37a}
.s-f{top:110cqw;font:400 11.5cqw/1.1 "Permanent Marker",cursive;text-transform:uppercase}.s-f span{text-shadow:0 .6cqw 2.4cqw #000,0 0 1cqw #000,0 0 4cqw #000}.s-f .hot{color:#ff3b3b;transform:rotate(-4deg) scale(1.1)}
@media(min-width:960px){.subs{grid-template-columns:repeat(7,minmax(0,1fr));gap:16px}}
@media(max-width:640px){header .in{grid-template-columns:minmax(0,1fr);gap:22px}header .phone{width:min(62vw,250px);margin:auto}.subs{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}}
</style></head><body>
<header><div class="in"><div class="txt"><h1>Pick your subtitles, voice and music</h1>
<p>Tap one of each, then play them together on your own footage. When it feels right, tell Claude the letters.</p>
<button class="play" id="go">Play my mix</button></div>
<div class="phone" id="main"><video id="vid" src="clip.mp4" poster="still.jpg" muted playsinline preload="auto"></video><div id="mcap"></div></div></div></header>
<section><div class="in"><h2>Subtitles</h2><div class="subs" id="subs"></div></div></section>
<section><div class="in"><h2>Voice</h2><p>Every voice reads the same two lines. All are free for commercial use.</p><div class="rows" id="voices"></div></div></section>
<section><div class="in"><h2>Music</h2><p>All composed for you, so nobody else's song is in your video. A to E use recorded instruments. The current track was fully computer-made.</p><div class="rows" id="musics"></div></div></section>
<div id="bar"><div><span id="sum" role="status"></span><button id="go2">Play my mix</button><button id="copy">Copy my picks</button></div></div>
<script>{
const T=__DATA__;
const S=[["now","Current","Slanted, orange key words"],["a","One big word","A single huge word at a time"],["b","Highlight box","A purple box follows the voice"],["c","Clean","Small, calm, easy to read"],["d","Comic panel","Manga-style caption box"],["e","Game dialogue","Typed out like an RPG"],["f","Brush","Hand-painted, red key words"]];
const V=[["now","Current","The voice in the video now, Michael"],["a","Puck","American man, lively"],["b","Fenrir","American man, slower and steady"],["c","Onyx, deepened","Low, movie-trailer style"],["d","George","British man, storyteller"],["e","Heart","American woman, warm"],["f","Bella","American woman, energetic"]];
const M=[["now","Current","Computer-made drums and plucks"],["a","Epic battle","Orchestra, choir, war drums"],["b","Dark trap","Heavy bass, bells, fast hi-hats"],["c","Samurai","Shamisen, flute, taiko drums"],["d","Retro synth","80s arcade, pulsing bass"],["e","Anime opening","Electric guitars, fast drums"]];
const $=i=>document.getElementById(i),L=k=>k=="now"?"current":k.toUpperCase();
let P={s:"a",v:"c",m:"a"};try{P={...P,...JSON.parse(localStorage.getItem("picks")||"{}")}}catch{}
const HOT=/^(split|second,|wide|open\.|bleed|out\?|ten|seconds\.|last|stand\.)$/,CUT=[[4,6,10],[5,9,12]];
// which words show at time t
function at(t,v){const D=T[v];let li=t>=D[1][1][0]-.05?1:0,[w,st,end]=D[li];if(t>end+.5)return null;let i=-1;st.forEach((x,k)=>{if(t>=x-.04)i=k});if(i<0)return null;let a=0;for(const c of CUT[li]){if(i<c)return{w:w.slice(a,c).map((x,k)=>({x,hot:HOT.test(x)&&!(li==0&&x=="last"),st:a+k<=i?(a+k==i?"cur":"on"):"off"})),key:li+"-"+a+"-"+i,i:i-a,f:(t-st[i])};a=c}}
function draw(el,s,t,v){const r=at(t,v),k=s+(r?r.key:"")+(s=="e"&&r?Math.min(9,Math.floor(r.f*30)):"");if(el._k===k)return;el._k=k;if(!r){el.innerHTML="";return}
 const sp=(o,x=o.x)=>`<span class="${o.hot?"hot":""} ${o.st}">${x}</span>`;let h;
 if(s=="a"){const o=r.w[r.i];h=sp(o,o.x.replace(/[.,?]/,""))}
 else if(s=="c")h=`<div>${r.w.map(o=>o.x).join(" ")}</div>`;
 else if(s=="d")h=`<div>${r.w.map(o=>`<span class="${o.hot?"hot":""}">${o.x}</span>`).join(" ")}</div>`;
 else if(s=="e")h=`<div><i>Ren</i>${r.w.filter(o=>o.st!="off").map(o=>sp(o,o.st=="cur"?o.x.slice(0,1+Math.floor(r.f*30)):o.x)).join(" ")}</div>`;
 else h=r.w.map(o=>sp(o)).join("");
 el.innerHTML=`<div class="cap s-${s}">${h}</div>`}
$("subs").innerHTML=S.map(([k,n,d])=>`<button data-s="${k}"><div class="phone"><img src="still.jpg" alt=""><div class="c"></div></div><span class="nm"><b>${k=="now"?"Now":k.toUpperCase()}</b> ${n}<br><small style="font-weight:400;font-size:14px">${d}</small></span></button>`).join("");
const rows=(A,t)=>A.map(([k,n,d])=>`<div class="row" data-${t}="${k}"><button class="pick"><strong>${k=="now"?"Now":k.toUpperCase()}: ${n}</strong><span>${d}</span></button><button class="solo" aria-label="Listen to ${n} alone">Listen</button></div>`).join("");
$("voices").innerHTML=rows(V,"v");$("musics").innerHTML=rows(M,"m");
function show(){document.querySelectorAll("[data-s]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.s==P.s));
 for(const t of"vm")document.querySelectorAll(`[data-${t}]`).forEach(b=>{const on=b.dataset[t]==P[t];b.classList.toggle("on",on);b.firstChild.setAttribute("aria-pressed",on)});
 $("sum").textContent=`Subtitles ${L(P.s)}, voice ${L(P.v)}, music ${L(P.m)}`;try{localStorage.setItem("picks",JSON.stringify(P))}catch{}}
let ac,buf={},live=[],t0=0,mode="",tok=0,btn;
const load=async f=>buf[f]??=await fetch(f).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b));
function stop(){tok++;live.forEach(n=>{try{n.stop()}catch{}});live=[];mode="";$("vid").pause();$("go").textContent=$("go2").textContent="Play my mix";if(btn)btn.textContent="Listen";btn=null}
const src=(b,g,w,d)=>{const s=ac.createBufferSource(),a=ac.createGain();s.buffer=b;a.gain.value=g;if(d){a.gain.setValueAtTime(g,w+d-.7);a.gain.linearRampToValueAtTime(0,w+d)}s.connect(a).connect(ac.destination);s.start(w,0,d||b.duration);live.push(s);return s};
async function mix(){stop();const my=tok;ac??=new AudioContext();ac.resume();$("go").textContent=$("go2").textContent="Stop";mode="wait";
 try{const[v,m]=await Promise.all([load(`voice-${P.v}.mp3`),load(`music-${P.m}.mp3`)]);if(my!=tok)return;const e=$("vid");e.currentTime=0;await e.play().catch(()=>{});if(my!=tok)return;t0=ac.currentTime+.05-0;src(v,1,t0);src(m,.3,t0,8.1).onended=()=>{if(my==tok)stop()};mode="mix"}catch{if(my==tok){stop();$("sum").textContent="The sound did not load. Reload the page and try again."}}}
async function solo(f,b){const same=btn==b;stop();if(same)return;const my=tok;ac??=new AudioContext();ac.resume();btn=b;b.textContent="Stop";try{const x=await load(f);if(my!=tok)return;src(x,.9,ac.currentTime+.03).onended=()=>{if(my==tok)stop()}}catch{if(my==tok){stop();b.textContent="Retry"}}}
$("go").onclick=$("go2").onclick=()=>{if(mode)return stop();$("main").scrollIntoView({block:"nearest"});mix()};
document.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{P.s=b.dataset.s;show()});
for(const[t,n]of[["v","voice"],["m","music"]])document.querySelectorAll(`[data-${t}]`).forEach(r=>{r.firstChild.onclick=()=>{const was=mode;P[t]=r.dataset[t];show();if(was)mix()};r.lastChild.onclick=()=>solo(`${n}-${r.dataset[t]}.mp3`,r.lastChild)});
$("copy").onclick=async()=>{const s=$("sum").textContent;try{await navigator.clipboard.writeText(s);$("copy").textContent="Copied"}catch{$("copy").textContent="Just say the letters"}setTimeout(()=>$("copy").textContent="Copy my picks",1800)};
const thumbs=[...document.querySelectorAll("#subs .c")],still=matchMedia("(prefers-reduced-motion:reduce)").matches;
function tick(n){const lt=still?2.3:(n/1000+.6)%7.6;thumbs.forEach((e,i)=>draw(e,S[i][0],lt,"now"));draw($("mcap"),P.s,mode=="mix"?ac.currentTime-t0:still?2.3:lt,mode=="mix"?P.v:"now");requestAnimationFrame(tick)}
show();requestAnimationFrame(tick);
}</script></body></html>'''
open("/tmp/pick/index.html","w").write(h.replace("__DATA__",json.dumps(J,separators=(",",":"))))
