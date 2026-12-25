import torch,soundfile as sf,time,sys
from qwen_tts import Qwen3TTSModel as M
torch.set_num_threads(4)
T="So, I've been making a sword fighting game with AI. This was the first version... it's literally two circles. And this is what it looks like now."
p="/root/.cache/huggingface/hub/models--Qwen--Qwen3-TTS-12Hz-1.7B-%s"
import glob
g=lambda n:glob.glob(p%n+"/snapshots/*")[0]
def go(n,f):
    for s in (1,2):
        import os
        if os.path.exists(f'/tmp/sv/{n}_{s}.wav'): continue
        torch.manual_seed(s);t=time.time();w,sr=f();sf.write(f"/tmp/sv/{n}_{s}.wav",w[0],sr);print(n,s,round(len(w[0])/sr,1),round(time.time()-t),flush=True)
c="Talking casually to a friend, relaxed and natural, slightly amused, not like an announcer or an advert."
m=M.from_pretrained(g("CustomVoice"),device_map="cpu",dtype=torch.float32)
for v in ("Ryan","Aiden"): go("q_"+v.lower(),lambda:m.generate_custom_voice(text=T,language="English",speaker=v,instruct=c))
del m
m=M.from_pretrained(g("VoiceDesign"),device_map="cpu",dtype=torch.float32)
D=dict(
 friend="Young American man, mid twenties, relaxed medium-pitched voice. Talks like he is showing a friend something on his phone. Natural pauses, a small smile in the voice, conversational, not an announcer.",
 dry="American man around thirty, slightly low and dry voice, calm and understated, deadpan humor. Speaks close to the mic in a quiet room, casual vlog narration, never dramatic.",
 raspy="American man, late twenties, slightly raspy warm voice, easygoing and laid back, unhurried, like chatting late at night with friends.",
 bright="Young man, about twenty, bright and curious voice, a little excited but natural, fast casual speech like a gaming YouTuber talking off the cuff, no shouting.",
 brit="Young British man, mid twenties, soft southern English accent, friendly, casual and a bit self-deprecating, conversational vlog voice.",
 girl="Young American woman, mid twenties, warm and slightly husky voice, relaxed, casual and playful, talking to a friend, not an announcer.")
for k,d in D.items(): go("d_"+k,lambda:m.generate_voice_design(text=T,language="English",instruct=d))
