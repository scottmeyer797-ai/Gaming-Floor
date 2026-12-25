import json,re
W=json.load(open("/tmp/k/words.json"))["am_michael"];VO=[.1,2.75,5.3,7.95,9.7,11.5,15.35,18.9,23.4,28.45]
# (line, words shown, number of spoken words each covers, *orange*)
P=[[(3,"I'm building a"),(5,"*sword fighting game* | with AI")],[(4,"This was version one"),(2,"*Two circles*")],[(2,"Version two"),(4,"The circles | *got swords*")],[(5,"And this is...")],[(6,"All built on | the *same day*")],
[(5,"You pick a | *weak spot*"),(9,"The other guy has to | *guard it in time*")],[(6,"Block at the last | *split second*"),(4,"and he's *wide open*")],[(5,"And if you *bleed out?*"),(4,"You get *10 seconds*"),(3,"One *last stand*")],[(5,"I had *one second* left"),(4,"and he *blocked it*")],[(6,"")]]
C=[]
for i,ps in enumerate(P):
    j=0
    for n,s in ps:
        a=VO[i]+W[i][min(j,len(W[i])-1)][1];C.append([a,None,s]);j+=n
for q in range(len(C)-1):C[q][1]=round(min(C[q+1][0]-.03,C[q][0]+3),2)
C=[[round(max(0,a-.04),2),b,s] for a,b,s in C if s]
print(C)
h=open("/tmp/hf/laststand/index.html").read()
h=h.replace('20.75','31.5')
css=''' #badge{position:absolute;left:0;width:1080px;top:1535px;height:170px}
.b{position:absolute;left:290px;width:500px;height:150px;background:#ff8a1f;color:#14091c;font-size:112px;line-height:140px;text-align:center;opacity:0}
#big{position:absolute;left:0;width:1080px;top:1130px;text-align:center;font-size:230px;line-height:.9;opacity:0;-webkit-text-stroke:34px #14091c;paint-order:stroke fill}
#ask{position:absolute;left:60px;width:960px;top:640px;text-align:center;font-size:170px;line-height:.98;-webkit-text-stroke:26px #14091c;paint-order:stroke fill}
#sub{position:absolute;left:190px;width:700px;height:130px;top:1200px;background:#ff8a1f;color:#14091c;font-size:80px;line-height:120px;text-align:center}
</style>'''
h=h.replace('</style>',css,1)
a=h.index(' <div id="bar">');b=h.index('<script>\nconst tl')
h=h[:a]+''' <div id="badge"><div class="b" id="b1">Version 1</div><div class="b" id="b2">Version 2</div></div>
 <div id="big">Version<br><span class="o" style="font-size:380px;line-height:.8">3</span></div>
 <div id="stamp">Blocked!</div>
 <div id="end"><div id="ask">What should I <span class="o">add next?</span></div><div id="sub">Comment it</div></div>
</div>
'''+h[b:]
a=h.index('const C=[[');b=h.index('C.forEach(');h=h[:a]+"const C="+json.dumps(C)+";\n"+h[b:]
a=h.index('// you go down');b=h.index('window.__timelines=window')
h=h[:a]+'''const slam=(id,t,r=-6)=>tl.fromTo(id,{opacity:0,scale:2.4,rotation:r*2.5},{opacity:1,scale:1,rotation:r,duration:.16,ease:'power4.in'},t);
const hide=(id,t)=>tl.set(id,{opacity:0},t);
// teaser hits
[.45,.9,1.75,2.1].forEach(t=>{flash('#white',t,.3,.14);shake(t,14);punch(t,1.08,.28)});
// version 1, version 2
flash('#white',2.5,.9,.2);slam('#b1',2.65,-4);hide('#b1',5.1);
flash('#white',5.1,.9,.2);slam('#b2',5.2,4);hide('#b2',7.9);
tl.fromTo('#zoom',{scale:1},{scale:1.12,duration:2.7,ease:'power2.in',immediateRender:false},5.15);
// version 3 drop
flash('#white',7.88,1,.45);shake(7.9,34);tl.set('#zoom',{scale:1},7.9);punch(7.9,1.2,.9);flash('#lines',7.9,.7,.8);
slam('#big',8.45);shake(8.61,30);tl.to('#big',{scale:1.05,duration:.9,ease:'none'},8.62);hide('#big',9.62);
flash('#white',9.1,.5,.18);punch(9.1,1.1,.6);flash('#white',10.6,.4,.15);
// fight beats
[12.3,12.95].forEach(t=>{shake(t,12);punch(t,1.06,.25)});
flash('#lines',14.05,.6,.7);shake(14.05,26);punch(14.05,1.12,.5);
flash('#white',15.2,.4,.15);flash('#lines',16.3,.7,.7);shake(16.3,28);punch(16.3,1.12,.6);
tl.fromTo('#zoom',{scale:1},{scale:1.13,duration:1.9,ease:'power1.out',immediateRender:false},17.1);tl.set('#zoom',{scale:1},19.05);
// bleeding out, last stand
flash('#red',19.05,.5,.3);flash('#red',20.7,.7,.35);shake(20.7,28);punch(20.7,1.14,.5);
for(let t=21.3,g=.62;t<24.4;t+=g,g*=.93){tl.to('#vig',{opacity:.75,duration:.09},t);tl.to('#vig',{opacity:.15,duration:g*.7},t+.1)}
tl.fromTo('#zoom',{scale:1},{scale:1.1,duration:1.25,ease:'power1.in',immediateRender:false},23.52);
flash('#white',24.8,.85,.3);shake(24.8,36);flash('#lines',24.8,.8,.9);tl.to('#zoom',{scale:1,duration:1.4,ease:'power2.out'},24.9);
slam('#stamp',24.98,-7);tl.to('#stamp',{scale:1.06,duration:1.3,ease:'none'},25.15);hide('#stamp',26.5);tl.set('#vig',{opacity:0},26.5);
tl.fromTo('#zoom',{scale:1},{scale:1.06,duration:1.8,ease:'none',immediateRender:false},26.52);
// end card
const E=29.3;flash('#white',E,.8,.3);tl.to('#end',{opacity:1,duration:.1},E);shake(E,22);
tl.fromTo('#ask',{scale:1.8,opacity:0},{scale:1,opacity:1,duration:.2,ease:'back.out(1.8)'},E+.02);
tl.fromTo('#sub',{x:-1100,rotation:-3},{x:0,rotation:-3,duration:.3,ease:'power4.out'},E+.4);
'''+h[b:]
open("/tmp/hf/story/index.html","w").write(h)
