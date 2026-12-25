import json,subprocess as sp
D3,D2,D1="/tmp/s/d3hq.mov","/tmp/s/d2.mp4","/tmp/s/d1.mp4";W,H=1866,906;k=H/622
S=[("3",19.1,21.6,1,.42),("1",0,2.6,1,0),("2",56.6,59.4,1,0),("3",2.15,3.05,.75,.40),("3",35.2,36.7,1,.65),("3",37.3,38.4,1,.42),("3",38.4,41.9,1,.42),("3",10.9,12.75,1,.40),("3",11.9,12.9,.5,.39),("3",43.4,44.85,1,.42),("3",15.0,18.0,1,.42),("3",25.2,26.2,1,.42),("3",26.2,27.2,.5,.42),("3",27.65,29.5,1,.37),("3",30.15,31.6,1,.645)]
T=31.5;inp=[];f=[];lab="";t=0
for i,(s,a,b,v,c) in enumerate(S):
    d=b-a;print(i,round(t,2));t+=d/v
    inp+=["-ss",str(a),"-t",str(d),"-i",{"1":D1,"2":D2,"3":D3}[s]]
    if s=="3":
        w=round(424*k);f.append(f"[{i}:v]crop={w}:{550*k:.0f}:{c*W-w/2:.0f}:{72*k:.0f},scale=1080:1400:flags=lanczos,unsharp=5:5:0.3,setpts=(PTS-STARTPTS)/{v},fps=60,setsar=1,format=yuv420p[v{i}]")
        f.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo{'' if v==1 else f',atempo={v}'},apad,atrim=0:{d/v},afade=t=in:d=0.02,afade=t=out:st={d/v-.04}:d=0.04[a{i}]")
    else:
        cr="600:778:240:60" if s=="1" else "462:600:770:290"
        f.append(f"[{i}:v]crop={cr},scale=1080:1400:flags=lanczos,fps=60,setsar=1,format=yuv420p[v{i}]");f.append(f"anullsrc=r=48000:cl=stereo,atrim=0:{d/v}[a{i}]")
    lab+=f"[v{i}][a{i}]"
print("cuts end",round(t,2))
f.append(f"{lab}concat=n={len(S)}:v=1:a=1[V][A];[V]tpad=stop_mode=clone:stop_duration=5[O];[A]apad[AO]")
sp.check_call(["ffmpeg","-v","error","-y",*inp,"-filter_complex",";".join(f),"-map","[O]","-t",str(T),"-c:v","libx264","-preset","veryfast","-crf","10","-g","30","/tmp/hf/story/assets/plate.mp4","-map","[AO]","-t",str(T),"/tmp/s/game.wav"])
VO=[.1,2.75,5.3,7.95,9.7,11.5,15.35,18.9,23.4,28.45]
i2=[];g=[]
for i,x in enumerate(VO):i2+=["-i",f"/tmp/k/am_michael-{i}.wav"];g.append(f"[{i}:a]aresample=48000,adelay={int(x*1000)},apad,atrim=0:{T}[x{i}]")
g.append("".join(f"[x{i}]" for i in range(10))+"amix=10:normalize=0,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,loudnorm=I=-16:TP=-2,aresample=48000,aformat=channel_layouts=stereo,asplit=3[vo][k1][k2]")
g.append("[10:a]volume=-7dB[m];[m][k1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=250[md];[11:a]volume=-11dB[gm];[gm][k2]sidechaincompress=threshold=0.03:ratio=4:attack=10:release=200[gd];[vo][md][gd]amix=3:normalize=0,alimiter=limit=0.8,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]")
sp.check_call(["ffmpeg","-v","error","-y",*i2,"-i","/tmp/s/music.wav","-i","/tmp/s/game.wav","-filter_complex",";".join(g),"-map","[o]","-t",str(T),"-c:a","aac","-b:a","256k","/tmp/hf/story/assets/sound.m4a"])
