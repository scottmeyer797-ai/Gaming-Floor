import numpy as np,json,subprocess as sp,os
J=json.load(open('w.json'));os.makedirs('/tmp/pick2',exist_ok=True);O={}
P=["d_friend_2","d_dry_2","d_raspy_2","q_aiden_1","d_brit_2","d_girl_1","c_default_1","c_hypo_1","c_cicada_1","c_wizard_1","c_greggy_1","c_f4b70_1","k_am_liam_1","k_am_eric_1"]
for i,n in enumerate(P,1):
    w=J[n+'.wav'];x=np.frombuffer(sp.run(['ffmpeg','-v','error','-i',n+'.wav','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
    r=np.sqrt(np.add.reduceat(x**2,np.arange(0,len(x),160))/160);on=np.where(r>r.max()*.012)[0]/100
    segs=[];cur=max(0,on[0]-.05)
    # shorten only truly silent stretches, to .42 s
    for p,q in zip(on,on[1:]):
        if q-p>.47: segs.append((cur,p+.21));cur=q-.21
    segs.append((cur,min(len(x)/16000,on[-1]+.15)))
    segs=[(round(float(a),3),round(float(b),3)) for a,b in segs]
    f=''.join(f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={b-a-.01:.3f}:d=0.01[s{k}];" for k,(a,b) in enumerate(segs))
    f+=''.join(f"[s{k}]" for k in range(len(segs)))+f"concat=n={len(segs)}:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100[o]"
    sp.check_call(['ffmpeg','-v','error','-y','-i',n+'.wav','-filter_complex',f,'-map','[o]','-b:a','128k',f'/tmp/pick2/v{i}.mp3'])
    def mp(t):
        o=0
        for a,b in segs:
            if t<=b: return round(o+max(0,t-a),2)
            o+=b-a
        return round(o,2)
    O[i]=[mp(x[1]) for x in w]+[mp(w[-1][2])];print(i,n,len(segs),O[i][-1],len(w))
json.dump(O,open('t.json','w'))
