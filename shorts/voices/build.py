# One voice per video, same cuts for each. Run gen.py first (makes the voice lines), then this, then render each /tmp/hf/v<N>.
import json,subprocess as sp,re,os,shutil,numpy as np,soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
F={"1":"/tmp/s/d1.mp4","2":"/tmp/s/d2.mp4","3":"/tmp/s/d3hq.mov"};W,k=1866,906/622
# shots per spoken line: (source, in, out, speed, horizontal centre)
S=[[("3",19.0,22.25,1,.42)],[("1",0,3.2,1,0)],[("2",56.6,58.95,1,0)],[("3",2.15,3.05,.75,.40),("3",35.2,36.25,1,.65)],[("3",7.3,9.0,1,.42)],
 [("3",9.95,11.05,1,.42),("3",38.9,41.9,1,.42)],[("3",43.35,44.85,1,.42),("3",15.2,17.3,1,.42)],[("3",24.3,26.2,1,.42),("3",26.2,27.2,.5,.42)],[("3",27.65,29.1,1,.37),("3",30.15,31.4,1,.645)]]
P=[];t=0
for l in S:P.append(t);t+=sum((b-a)/v for _,a,b,v,_ in l)
T=round(t,3);A=[s for l in S for s in l];print("T",T,[round(p,2) for p in P])
SFX=[("clash_1",P[4]+1.28-.07,1),("clash_2",P[5]+1.1+1.83-.07,1),("clash_3",P[7]+1.95-.07,1),("swing_1",P[5]+.8-.06,.56),("swing_2",P[6]+.2-.06,.56)]
os.makedirs("/tmp/s6/a",exist_ok=True)
if not os.path.exists("/tmp/s6/a/bg.mp4"):
    inp=[];f=[];lab=""
    for i,(s,a,b,v,c) in enumerate(A):
        d=b-a;inp+=["-ss",str(a),"-t",str(d),"-i",F[s]]
        if s=="3":
            w=round(424*k);f.append(f"[{i}:v]crop={w}:{550*k:.0f}:{c*W-w/2:.0f}:{72*k:.0f},scale=1080:1400:flags=lanczos,unsharp=5:5:0.3,setpts=(PTS-STARTPTS)/{v},fps=60,setsar=1,format=yuv420p[v{i}]")
            f.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo{'' if v==1 else f',atempo={v}'},apad,atrim=0:{d/v},afade=t=in:d=0.02,afade=t=out:st={d/v-.04}:d=0.04[a{i}]")
        else:
            f.append(f"[{i}:v]crop={'600:778:240:60' if s=='1' else '462:600:770:290'},scale=1080:1400:flags=lanczos,fps=60,setsar=1,format=yuv420p[v{i}]");f.append(f"anullsrc=r=48000:cl=stereo,atrim=0:{d/v}[a{i}]")
        lab+=f"[v{i}][a{i}]"
    f.append(f"{lab}concat=n={len(A)}:v=1:a=1[V][G];[V]tpad=stop_mode=clone:stop_duration=1[O];[G]apad[H]")
    sp.check_call(["ffmpeg","-v","error","-y",*inp,"-filter_complex",";".join(f),"-map","[O]","-t",str(T),"-c:v","libx264","-preset","veryfast","-crf","10","-g","30","/tmp/s6/a/plate.mp4","-map","[H]","-t",str(T),"/tmp/s6/a/game.wav"])
    sp.check_call(["ffmpeg","-v","error","-y","-i","/tmp/s6/a/plate.mp4","-an","-vf","scale=108:192:force_original_aspect_ratio=increase,crop=108:192,gblur=8,eq=brightness=-0.16,scale=540:960","-crf","16","-preset","veryfast","-g","30","/tmp/s6/a/bg.mp4"])
txt=["So I've been making a sword fighting game with AI","This was the first version it's literally two circles","Then the two circles got swords","And this is what it looks like now","Same day by the way","So you pick a spot to hit and the other guy has to block it in time","If you bleed out you get 10 seconds to try and take him with you","I had like one second left here and he blocked it anyway","What should I add next?"]
cut=[[4,8,10],[5,9],[4,6],[3,8],[2,5],[5,7,11,17],[4,8,12,15],[3,7,11,12],[5]]
m=WhisperModel("small.en",compute_type="int8",cpu_threads=4);R=48000
src=open("/tmp/hf/mine/index.html").read();sfx={n:resample_poly(sf.read(f"/tmp/om/{n}.wav",always_2d=True)[0],R,sf.info(f"/tmp/om/{n}.wav").samplerate) for n,_,_ in SFX}
import sys
for v in (sys.argv[1:] or ("2","3","13")):
    o=np.zeros(int(T*R));G=[]
    for i,p in enumerate(P):
        # longest take that fits its shot; if none fits, the shortest one sped up a little
        c=[];room=(P+[T])[i+1]-p-.13
        for q in (1,2):
            f=f"/tmp/s6/{v}-{i}-{q}.wav"
            if not os.path.exists(f):continue
            x,sr=sf.read(f);e=np.sqrt(np.convolve(x**2,np.ones(480)/480,"same"));on=np.where(e>e.max()*.015)[0]
            c.append(x[max(0,on[0]-700):on[-1]+1800])
        c.sort(key=len);ok=[x for x in c if len(x)/sr<=room];best=ok[-1] if ok else c[0]
        if not ok:
            r=len(best)/sr/room;assert r<1.13,(v,i,r);print("sped up",v,i,round(r,2))
            sf.write("/tmp/s6/_a.wav",best,sr);sp.check_call(["ffmpeg","-v","error","-y","-i","/tmp/s6/_a.wav","-af",f"atempo={r:.4f}","/tmp/s6/_b.wav"]);best=sf.read("/tmp/s6/_b.wav")[0]
        x=best*.08/np.sqrt(np.mean(best[abs(best)>.01]**2));n=240;x[:n]*=np.linspace(0,1,n);x[-n:]*=np.linspace(1,0,n)
        w=[z.start for g in m.transcribe(resample_poly(x,2,3).astype("f4"),word_timestamps=True)[0] for z in g.words];X=txt[i].split();assert len(w)==len(X),(v,i,len(w))
        nxt=(P+[T])[i+1];t0=p+(.1 if i==0 else .06);assert t0+len(x)/sr<nxt+.05,(v,i)
        y=resample_poly(x,2,1);s=int(t0*R);y=y[:len(o)-s];o[s:s+len(y)]+=y;a=0
        for c in cut[i]:G.append([[X[j],round(t0+w[j],2)] for j in range(a,c)]);a=c
    D=f"/tmp/hf/v{v}";os.makedirs(D+"/assets",exist_ok=True)
    for z in ("gsap.min.js","montserrat-latin-900-normal.woff2"):shutil.copy("/tmp/hf/mine/assets/"+z,D+"/assets/")
    for z in ("plate.mp4","bg.mp4"):
        if os.path.exists(D+"/assets/"+z):os.remove(D+"/assets/"+z)
        os.link("/tmp/s6/a/"+z,D+"/assets/"+z)
    for z in ("package.json","hyperframes.json"):shutil.copy("/tmp/hf/mine/"+z,D)
    fx=np.zeros((len(o),2))
    for n,t,g in SFX:
        y=sfx[n];y=np.repeat(y,2,1) if y.shape[1]==1 else y;s=int(t*R);fx[s:s+len(y)]+=y*g
    sf.write(D+"/voice.wav",o,R);sf.write(D+"/fx.wav",fx,R)
    sp.check_call(["ffmpeg","-v","error","-y","-i",D+"/voice.wav","-i","/tmp/s6/a/game.wav","-i",D+"/fx.wav","-filter_complex",
     "[0:a]aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-2,aresample=48000,asplit[v][k];[1:a]volume=-8dB[g];[g][k]sidechaincompress=threshold=0.03:ratio=5:attack=10:release=300[d];[2:a]volume=-2dB[x];[v][d][x]amix=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]","-map","[o]","-t",str(T),"-c:a","aac","-b:a","256k",D+"/assets/sound.m4a"])
    ends=[round(min(G[i+1][0][1]-.04,G[i][-1][1]+1.1) if i+1<len(G) else T,2) for i in range(len(G))]
    h=src.replace('data-duration="35.2"',f'data-duration="{T}"')
    h=re.sub(r"G=\[\[.*?\]\],E=\[.*?\];",lambda _:f"G={json.dumps(G)},E={json.dumps(ends)};",h,count=1,flags=re.S);assert json.dumps(ends) in h
    open(D+"/index.html","w").write(h);print(v,"ok")
