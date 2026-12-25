# five original tunes, played with the MIT-licensed FluidR3 instruments
import mido,random,subprocess as sp
def song(name,bpm,progs,notes,drums,gain,fx,pans={}):
    r=random.Random(4);mf=mido.MidiFile(ticks_per_beat=480);ev=[]
    for ch,p in progs.items():ev+=[(0,0,mido.Message("program_change",channel=ch,program=p)),(0,0,mido.Message("control_change",channel=ch,control=10,value=pans.get(ch,64))),(0,0,mido.Message("control_change",channel=ch,control=91,value=70))]
    for ch,t,d,n,v in notes+[(9,t,.2,n,v) for t,n,v in drums]:
        for q in(n if isinstance(n,(list,tuple)) else [n]):
            j=r.randint(-4,6);a=max(0,int(t*480)+j);vv=max(1,min(127,v+r.randint(-6,6)))
            ev+=[(a,2,mido.Message("note_on",channel=ch,note=q,velocity=vv)),(a+int(d*480),1,mido.Message("note_off",channel=ch,note=q))]
    ev.sort(key=lambda e:(e[0],e[1]));tr=mido.MidiTrack();mf.tracks.append(tr);tr.append(mido.MetaMessage("set_tempo",tempo=mido.bpm2tempo(bpm)));l=0
    for t,_,m in ev:tr.append(m.copy(time=t-l));l=t
    mf.save(f"{name}.mid");sp.check_call(["fluidsynth","-ni","-q","-g",str(gain),"-r","48000","-F",f"{name}.wav","/usr/share/sounds/sf2/FluidR3_GM.sf2",f"{name}.mid"],stdout=sp.DEVNULL,stderr=sp.DEVNULL)
    sp.check_call(["ffmpeg","-v","error","-y","-i",f"{name}.wav","-t","20","-af",fx+",loudnorm=I=-15:TP=-1.5,afade=t=out:st=17:d=3,aresample=48000",f"{name}-f.wav"])
# A epic battle: string ostinato, low brass, choir, timpani, taiko. D minor, 140
N=[];D=[];ch=[(38,[62,65,69]),(34,[58,62,65]),(41,[60,65,69]),(36,[60,64,67])]
for b in range(12):
    r,c=ch[b%4];t=b*4
    for i in range(16):N.append((0,t+i/4,.2,(c[0],c[1],c[2],c[1])[i%4]+(0 if i%8<4 else 0),92 if i%4==0 else 70))
    for i in range(8):N.append((1,t+i/2,.4,[r,r+12],100 if i in(0,3,6) else 72))
    N+=[(2,t,1.4,[r+12,r+19],108),(2,t+1.5,1.4,[r+12,r+19],100),(2,t+3,.9,[r+12,r+19],108)]
    if b>=4:N.append((3,t,3.9,[x+12 for x in c],80))
    if b>=2:N+=[(4,t+x,y,c[z]+12,102) for x,y,z in((0,1.4,2),(1.5,.5,1),(2,1.9,0 if b%2 else 2))]
    D+=[(t+x,41 if x in(0,1.5,3) else 43,115) for x in(0,.75,1.5,2,2.75,3,3.5)]+([(t,49,95)] if b%4==0 else [])
    for x in(0,1.5,3):N.append((5,t+x,.6,r+0 if r>=36 else r+12,120))
    for x in(0,.5,1.5,2,3,3.25,3.5):N.append((6,t+x,.4,40,118))
song("a",140,{0:48,1:43,2:61,3:52,4:60,5:47,6:116},N,D,.55,"bass=g=3:f=90,acompressor=threshold=-18dB:ratio=3",{0:44,2:80,4:84})
# B dark trap: bells, 808-style bass, fast hats. F minor, 145 half time
N=[];D=[];mel=[(0,77),(.75,72),(1.5,73),(2,72),(3,68),(4,77),(4.75,72),(5.5,80),(6,79),(7,75)]
for b in range(6):
    t=b*8;R=(29,25)[b%2] if b%3 else 29
    for x,n in mel:N.append((0,t+x,1,n+(0 if R==29 else -4 if n==72 else 0),84));N.append((2,t+x,1.4,n-12,56))
    N.append((3,t,7.8,[R+24,R+31,R+36],56))
    for x,d in((0,1.4),(1.5,.9),(3.5,.45),(4,1.4),(6.5,1.2)):N.append((1,t+x,d,R+0,122));D.append((t+x,36,122))
    D+=[(t+2,39,115),(t+2,38,85),(t+6,39,115),(t+6,38,85)]
    for i in range(16):D.append((t+i/2,42,74 if i%2 else 92))
    for i in range(6):D.append((t+3+i/6,42,55+8*i));D.append((t+7+i/6,42,60+9*i))
    for x in(.5,2.75,4.5,6.75):D.append((t+x,56,70))
song("b",145,{0:11,1:38,2:98,3:89},N,D,.6,"bass=g=8:f=60,acompressor=threshold=-16dB:ratio=4:makeup=2",{0:50,2:84})
# C samurai: shamisen, koto, shakuhachi, taiko. In scale on D, 112
N=[];D=[]
A=[62,63,67,69,70,74,75,79]
for b in range(10):
    t=b*4;ro=(38,38,43,38)[b%4]
    pat=[(0,5),(.5,5),(.75,4),(1,3),(1.5,4),(2,5),(2.5,6),(2.75,5),(3,4),(3.5,3)] if b%2==0 else [(0,2),(.5,3),(1,4),(1.25,3),(1.5,2),(2,1),(2.5,0),(3,2),(3.25,3),(3.5,4)]
    for x,i in pat:N.append((0,t+x,.45,A[i],108))
    for i in range(8):N.append((1,t+i/2,.8,[A[(0,2,3,5,3,2,1,2)[i]]+12],70))
    N.append((3,t,3.8,[ro,ro+12],66))
    if b>=2 and b%2==0:N+=[(2,t,2.4,A[5]+0,96),(2,t+2.5,.5,A[6],90),(2,t+3,2.8,A[4],96),(2,t+6,1.8,A[3],92)]
    for x,v in((0,125),(1,90),(1.5,112),(2.5,118),(3,92),(3.5,100),(3.75,104)):N.append((4,t+x,.5,38 if v>110 else 45,v))
    D+=[(t+x,76 if x%1 else 77,80) for x in(.5,1,2,2.75,3.25)]
song("c",112,{0:106,1:107,2:77,3:48,4:116},N,D,.7,"bass=g=4:f=80,aecho=0.8:0.5:60:0.2,acompressor=threshold=-18dB:ratio=2.5",{0:52,1:88,2:60})
# D synthwave: arpeggio, synth bass, lead. A minor, 118
N=[];D=[];ch=[(33,[57,60,64]),(29,[57,60,65]),(36,[55,60,64]),(31,[55,59,62])]
for b in range(10):
    r,c=ch[b%4];t=b*4;ar=[c[0],c[1],c[2],c[0]+12]
    for i in range(16):N.append((0,t+i/4,.22,ar[i%4]+12,74))
    for i in range(8):N.append((1,t+i/2,.42,r+(12 if i%2 else 0),112))
    N.append((2,t,3.9,c,66))
    if b>=2:N+=[(3,t+x,d,n,92) for x,d,n in(((0,1.4,76),(1.5,.5,74),(2,1.9,72)) if b%2==0 else ((0,.9,72),(1,.9,74),(2,1.9,79)))]
    D+=[(t+i,36,120) for i in range(4)]+[(t+1,40,115),(t+3,40,115),(t+1,39,80),(t+3,39,80)]+[(t+i/2+.25*0,42 if i%2==0 else 46,72) for i in range(8)]+([(t,49,90)] if b%4==0 else [])
song("d",118,{0:81,1:38,2:90,3:80},N,D,.45,"bass=g=4:f=80,aecho=0.8:0.6:254:0.25,acompressor=threshold=-18dB:ratio=3",{0:90,3:50})
# E anime rock: power chords, bass, drums, lead guitar. E minor, 160
N=[];D=[];ch=[(40,[76,79,83]),(36,[79,76,74]),(43,[78,74,71]),(38,[74,78,81])]
for b in range(14):
    r,c=ch[b%4];t=b*4
    for x,d in((0,.9),(1,.4),(1.5,.9),(2.5,.4),(3,.45),(3.5,.45)):N+=[(0,t+x,d,[r,r+7,r+12],108),(1,t+x,d,[r+12,r+7],96)]
    for i in range(8):N.append((2,t+i/2,.45,r-12,112))
    L=[(0,.7,c[0]),(.75,.7,c[1]),(1.5,.9,c[2]),(2.5,.5,c[1]),(3,.9,c[0])]
    if b>=2:N+=[(3,t+x,d,n,104) for x,d,n in L]
    D+=[(t+x,36,122) for x in(0,.5,1.5,2,2.5,3.5)]+[(t+1,38,122),(t+3,38,122)]+[(t+i/2,42 if b%4<2 else 51,86) for i in range(8)]+([(t,49,112)] if b%2==0 else [])
    if b%4==3:D+=[(t+3+i/4,(48,47,45,43)[i],115) for i in range(4)]
song("e",160,{0:30,1:29,2:34,3:30},N,D,.4,"bass=g=3:f=90,acompressor=threshold=-18dB:ratio=3",{0:30,1:98,3:64})
