import json,subprocess as sp,sys,os
D3=os.environ.get("D3","/tmp/s/d3.mp4");D2="/tmp/s/d2.mp4"
W3,H3=map(int,sp.check_output(["ffprobe","-v","error","-select_streams","v","-show_entries","stream=width,height","-of","csv=p=0",D3],text=True).strip().split(",")[:2])
k=H3/622
# seg: (src,start,end,speed,center0,center1)   caps: (name,start,end) in output time
def T(segs):
    t=0;o=[]
    for s in segs:o.append(t);t+=(s[2]-s[1])/s[3]
    return o,t
V={}
S=[("3",14.55,21.7,1,.42,.42),("3",21.7,22.9,1,.42,.42),("3",22.9,26.2,1,.42,.42),("3",26.2,27.6,.5,.42,.42),("3",27.65,30.1,1,.37,.37),("3",30.15,31.6,1,.645,.645)]
o,t=T(S);V["1-last-stand"]=(S,2.4,[("a1",0,2.7),("a2",2.7,o[1]),("a3",o[1],o[2]+.9),("a4",o[2]+.9,o[3]),("a5",o[3]+.5,o[4]),("a6",o[4],t),("a7",t,t+2.4)])
S=[("3",10.9,12.75,1,.40,.40),("3",11.85,12.75,.4,.38,.38),("3",13.3,14.6,1,.42,.42),("3",26.0,27.1,.7,.42,.42),("3",39.9,41.6,1,.42,.42),("3",41.9,45.9,1,.42,.42)]
o,t=T(S);V["2-perfect-block"]=(S,2.4,[("b1",0,o[1]),("b2",o[1],o[2]),("b3",o[2],o[3]),("b4",o[3],o[4]),("b5",o[4],o[5]),("b6",o[5],t),("b7",t,t+2.4),("s1",o[2]+.4,o[3]),("s2",o[3]+.5,o[4]),("s3",o[4]+.9,o[5])])
S=[("2",56.6,60.4,1,0,0),("3",2.15,3.05,1,.41,.38),("3",35.2,36.7,1,.66,.64),("3",39.0,41.6,1,.42,.42),("split",40.0,45.4,1,56.0,0)]
o,t=T(S);V["3-2d-vs-3d"]=(S,0,[("c1",0,o[1]),("c2",o[1],o[3]),("c3",o[3],o[4]),("c4",o[4],t)])
json.dump({"s1":dict(score="Me 1 - <b>Orc 1</b>"),"s2":dict(score="Me 1 - <b>Orc 2</b>"),"s3":dict(score="Me 1 - <b>Orc 3</b>"),
"a1":dict(top="In my game, <b>dying</b><br>isn't the end"),"a2":dict(top="You get <b>10 seconds</b> to<br>patch up or fight back"),
"a3":dict(top="Then the orc<br>got <b>his</b> last stand"),"a4":dict(top="<b>3 seconds</b> left..."),"a5":dict(top="He <b>blocked</b> it"),"a6":dict(top="So close."),
"a7":dict(end="Patch up<br>or <b>go all in?</b>",sub="Tell me in the comments"),
"b1":dict(top="Watch this<br><b>perfect block</b>"),"b2":dict(top="Clean.",tag="Slow-mo",),
"b3":dict(top="Then the orc<br><b>did it back</b>"),"b4":dict(top="And <b>again</b>"),"b5":dict(top="And <b>AGAIN</b>"),"b6":dict(top="I built this guy<br>and he's <b>beating me</b>"),
"b7":dict(end="Should I<br><b>nerf him?</b>",sub="Tell me in the comments"),
"c1":dict(top="My sword game<br>at <b>2:54 PM</b>"),"c2":dict(top="The same day<br>at <b>4:40 PM</b>"),"c3":dict(top="Built with AI,<br><b>same idea</b>"),"c4":dict(top="Which one should<br>I <b>keep building?</b>",split=1)},open("caps.json","w"))
if len(sys.argv)<2:sys.exit()
name=sys.argv[1];only=sys.argv[2:];segs,end,caps=V[name]
inp=[];f=[];n=0;lab=""
for i,(s,a,b,v,c0,c1) in enumerate(segs):
    d=b-a
    def add(p,ss):
        global n;inp.extend(["-ss",str(ss),"-t",str(d),"-i",p]);n+=1;return n-1
    if s=="split":
        x=add(D3,a);y=add(D2,c0)
        f.append(f"[{y}:v]crop=480:312:770:388,scale=1080:700:flags=lanczos,fps=60,setsar=1[t{i}];[{x}:v]crop={617*k:.0f}:{400*k:.0f}:{.42*W3-308*k:.0f}:{130*k:.0f},scale=1080:700:flags=lanczos,fps=60,setsar=1[u{i}];[t{i}][u{i}]vstack[m{i}]");au=x
    elif s=="2":
        x=add(D2,a);f.append(f"[{x}:v]crop=462:600:770:290,scale=1080:1400:flags=lanczos,fps=60,setsar=1[m{i}]");au=None
    else:
        x=au=add(D3,a);w=round(424*k)
        f.append(f"[{x}:v]crop={w}:{550*k:.0f}:'({c0}+({c1}-{c0})*t/{d})*{W3}-{w/2}':{72*k:.0f},scale=1080:1400:flags=lanczos,unsharp=5:5:0.3,setpts=(PTS-STARTPTS)/{v},fps=60,setsar=1[m{i}]")
    f.append(f"[m{i}]split[p{i}][q{i}];[q{i}]scale=108:192:force_original_aspect_ratio=increase,crop=108:192,gblur=8,eq=brightness=-0.12,scale=1080:1920[r{i}];[r{i}][p{i}]overlay=0:300,format=yuv420p[v{i}]")
    if au is None:f.append(f"anullsrc=r=48000:cl=stereo,atrim=0:{d/v}[a{i}]")
    else:
        tm="" if v==1 else (f",atempo={v}" if v>=.5 else f",atempo=0.5,atempo={v/.5}")
        f.append(f"[{au}:a]aresample=48000,aformat=channel_layouts=stereo{tm},apad,atrim=0:{d/v},afade=t=in:d=0.02,afade=t=out:st={d/v-.03}:d=0.03[a{i}]")
    lab+=f"[v{i}][a{i}]"
tot=T(segs)[1]+end
f.append(f"{lab}concat=n={len(segs)}:v=1:a=1[V][A]");f.append(f"[V]tpad=stop_mode=clone:stop_duration={end}[o0]")
for j,(c,a,b) in enumerate(caps):
    inp+=["-i",f"{c}.png"];f.append(f"[o{j}][{n}:v]overlay=0:0:enable='between(t,{a:.3f},{b-.001:.3f})'[o{j+1}]");n+=1
f.append(f"[A]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:{tot},afade=t=out:st={tot-.5}:d=0.5[AO]")
j=len(caps)
if only==["plate"]:
    # picture only (1080x1400), no captions: HyperFrames adds everything else
    f=[x for x in f if not any(x.endswith(f"[o{q+1}]") for q in range(len(caps)))]
    f=[x if "split[p" not in x else x.split("]split")[0]+f"]format=yuv420p[v{i}]" for i,x in [(int(x[2:x.index("]")]) if x.startswith("[m") else 0,x) for x in f]]
    cmd=["ffmpeg","-v","error","-y",*inp,"-filter_complex",";".join(f),"-map","[o0]","-map","[AO]","-t",str(tot),"-r","60","-c:v","libx264","-preset","veryfast","-crf","10","-g","30","-pix_fmt","yuv420p","-c:a","aac","-b:a","256k",f"/tmp/s/{name}-plate.mp4"]
elif only:
    f.pop();f.append("[A]anullsink");f.append(f"[o{j}]fps=2,scale=216:-1,tile=11x4[z]")
    cmd=["ffmpeg","-v","error","-y",*inp,"-filter_complex",";".join(f),"-map","[z]","-frames:v","1",f"/tmp/s/{name}.jpg"]
else:cmd=["ffmpeg","-v","error","-y",*inp,"-filter_complex",";".join(f),"-map",f"[o{j}]","-map","[AO]","-t",str(tot),"-r","60","-c:v","libx264","-preset","medium","-crf","18","-maxrate","20M","-bufsize","30M","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",f"/tmp/s/out/{name}.mp4"]
print(name,round(tot,2));sp.check_call(cmd)
