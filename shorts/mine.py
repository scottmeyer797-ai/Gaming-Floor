import json,subprocess as sp,re
s=open("/tmp/build/story.py").read();T=35.2
a=s.index("S=[(");b=s.index("\nT=31.5")
s=s[:a]+'S=[("3",19.0,22.72,1,.42),("1",0,4.55,1,0),("2",56.6,59.28,1,0),("3",2.15,3.05,.75,.40),("3",35.2,36.7,1,.65),("3",7.0,11.05,1,.42),("3",38.3,42.05,1,.42),("3",43.0,44.85,1,.42),("3",15.2,19.2,1,.42),("3",23.55,26.2,1,.42),("3",26.2,27.2,.5,.42),("3",27.65,29.5,1,.37),("3",30.15,31.6,1,.645)]'+s[b:]
s=s.replace("T=31.5","T=35.2").replace("/tmp/hf/story/","/tmp/hf/mine/").replace("/tmp/s/game.wav","/tmp/s/game2.wav")
s=s[:s.index("VO=[")]
exec(s[:s.index("sp.check_call")]) if __import__("os").path.exists("/tmp/hf/mine/assets/plate.mp4") else exec(s)
sp.check_call(["ffmpeg","-v","error","-y","-i","/tmp/vo/voice.wav","-i","/tmp/s/game2.wav","-filter_complex",
 "[0:a]aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-2,aresample=48000,asplit[v][k];[1:a]volume=-8dB[g];[g][k]sidechaincompress=threshold=0.03:ratio=5:attack=10:release=300[d];[v][d]amix=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]","-map","[o]","-t",str(T),"-c:a","aac","-b:a","256k","/tmp/hf/mine/assets/sound.m4a"])
sp.check_call(["ffmpeg","-v","error","-y","-i","/tmp/hf/mine/assets/plate.mp4","-an","-vf","scale=108:192:force_original_aspect_ratio=increase,crop=108:192,gblur=8,eq=brightness=-0.16,scale=540:960","-crf","16","-preset","veryfast","-g","30","/tmp/hf/mine/assets/bg.mp4"])
W=json.load(open("/tmp/vo/words.json"));W[8]=[["I",27.47,0],["had",27.7,0]]+W[8][1:]
txt=[["So","I've","been","making","a","sword","fighting","game","with","AI"],["This","was","the","first","version","it's","literally","two","circles"],["Then","the","two","circles","got","swords"],["And","this","is","what","it","looks","like","now"],["Same","day"],["by","the","way"],["So","you","pick","a","spot","to","hit","and","the","other","guy","has","to","block","it","in","time"],["If","you","bleed","out","you","get","10","seconds","to","try","and","take","him","with","you"],["I","had","like","one","second","left","here","and","he","blocked","it","anyway"],["What","should","I","add","next?"]]
cut=[[4,8,10],[5,9],[4,6],[3,8],[2],[3],[5,7,11,17],[4,8,12,15],[3,7,11,12],[5]]
G=[]
for w,x,c in zip(W,txt,cut):
    assert len(w)==len(x),(w,x);a=0
    for e in c:G.append([[x[i],w[i][1]] for i in range(a,e)]);a=e
ends=[min(G[i+1][0][1]-.04,G[i][-1][1]+1.1) if i+1<len(G) else T for i in range(len(G))]
h='''<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920"><script src="assets/gsap.min.js"></script><style>
@font-face{font-family:Mont;src:url(assets/montserrat-latin-900-normal.woff2) format("woff2");font-weight:900}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;background:#0d0613}
#root{position:relative;width:1080px;height:1920px;overflow:hidden;font-family:Mont;font-weight:900;color:#fff}
#bg{position:absolute;left:0;top:0;width:1080px;height:1920px;object-fit:cover}#fg{position:absolute;left:0;top:300px;width:1080px;height:1400px}
.cap{position:absolute;left:50px;right:50px;top:1190px;height:260px;display:flex;flex-wrap:wrap;justify-content:center;align-content:center;gap:8px 8px;opacity:0;text-transform:uppercase;font-size:88px;line-height:1.22}
.w{position:relative;padding:0 18px;display:inline-block}.x{position:absolute;inset:0;border-radius:20px;background:#7a2cff;opacity:0}.t{position:relative;-webkit-text-stroke:15px #000;paint-order:stroke fill}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="35.2" data-width="1080" data-height="1920" data-fps="60">
<video id="bg" class="clip" src="assets/bg.mp4" data-start="0" data-duration="35.2" data-track-index="0" muted playsinline></video>
<video id="fg" class="clip" src="assets/plate.mp4" data-start="0" data-duration="35.2" data-track-index="1" muted playsinline></video>
<audio id="snd" src="assets/sound.m4a" data-start="0" data-duration="35.2" data-track-index="2" data-volume="1"></audio><div id="caps"></div></div>
<script>const tl=gsap.timeline({paused:true}),G=%s,E=%s;
G.forEach((g,i)=>{const d=document.createElement('div');d.className='cap';g.forEach(([w,t],j)=>{const s=document.createElement('span');s.className='w';s.innerHTML='<span class="x"></span><span class="t"></span>';s.lastChild.textContent=w;d.appendChild(s);tl.set(s.firstChild,{opacity:1},t);if(j<g.length-1)tl.set(s.firstChild,{opacity:0},g[j+1][1])});document.getElementById('caps').appendChild(d);tl.set(d,{opacity:1},Math.max(0,g[0][1]-.03));tl.set(d,{opacity:0},E[i])});
window.__timelines=window.__timelines||{};window.__timelines["main"]=tl;tl.seek(0);</script></body></html>'''%(json.dumps(G),json.dumps([round(e,2) for e in ends]))
open("/tmp/hf/mine/index.html","w").write(h)
