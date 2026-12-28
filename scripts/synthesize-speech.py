# SPDX-FileCopyrightText: 2026 Standard Pro (original contributions)
# SPDX-License-Identifier: GPL-3.0-or-later
import json,sys,os,subprocess,tempfile,wave,math,pathlib,collections,struct,bisect,unicodedata
ROOT=pathlib.Path(__file__).resolve().parent.parent
RATE=24000
RUNTIME=ROOT/"voice-runtime"
CATALOG=json.loads((ROOT/"studio"/"voice-catalog.json").read_text(encoding="utf-8"))
FFMPEG=str(RUNTIME/"bin"/"ffmpeg.exe") if (RUNTIME/"bin"/"ffmpeg.exe").is_file() else "ffmpeg"
def run(args, **kwargs):
    p=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=120,check=False,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),**kwargs)
    if p.returncode: raise RuntimeError(p.stderr.decode("utf8","replace")[-1200:] or "Local voice tool failed")
def silence(w,n):
    while n:
        chunk=min(n,RATE*10);w.writeframesraw(b"\0"*(chunk*2));n-=chunk
def pcm(src,dst,filters):
    args=[FFMPEG,"-nostdin","-v","error","-y","-i",str(src),"-ac","1","-ar",str(RATE),"-c:a","pcm_s16le"]
    if filters: args+=["-af",filters]
    run(args+[str(dst)])

# Model-returned sample counts, mapped to visual mouth families. Unknown sounds use
# explicit acoustic fallback; no timing is inferred from spelling.
def phoneme_pose(symbol):
    if symbol in ('_','^','$',' ','','.',',','?','!',':',';'):return 0
    # IPA stress, nasalisation, aspiration and length are modifiers, not poses.
    chars=[c for c in unicodedata.normalize('NFD',symbol) if not unicodedata.combining(c) and c not in 'ˈˌːˑʰʱʷʲ']
    if not chars:return 255
    c=chars[0]
    if c in 'pbmɓʘ':return 0
    if c in 'ouʊɔɵøɞwɒʉyʏœɶ':return 2
    if c in 'ieɪɛæjɨɯ':return 3
    if c in 'fvszʃʒθðtdkgɡxɣʈɖɽɾrɹlŋnɲʎɬʂʐʧʤqχɸβ':return 4
    if c in 'aɑɐəʌɜɚɝɘɤɞhɦʔ':return 1
    return 255
def mark_alignment(pose_frames,start,output_samples,raw_samples,alignment):
    if not output_samples:return
    first=max(0,start//480);last=min(len(pose_frames),(start+output_samples+479)//480)
    if not alignment or raw_samples<=0 or sum(int(a.num_samples) for a in alignment)!=raw_samples:
        for i in range(first,last):pose_frames[i]=255
        return
    ends=[];symbols=[];cursor=0
    for a in alignment:
        length=int(a.num_samples)
        if length<=0:continue
        cursor+=length;ends.append(cursor);symbols.append(a.phoneme)
    for i in range(first,last):
        local=max(0,min(output_samples-1,i*480+240-start))
        source=min(raw_samples-1,math.floor((local+.5)*raw_samples/output_samples))
        j=min(len(ends)-1,bisect.bisect_right(ends,source))
        symbol=symbols[j]
        pose=phoneme_pose(symbol)
        # A model-aligned diphthong may change its visual shape halfway through.
        if len(symbol)>1:
            base=[c for c in unicodedata.normalize('NFD',symbol) if not unicodedata.combining(c) and c not in 'ˈˌːˑʰʱʷʲ']
            if len(base)>1 and pose in (1,2,3) and phoneme_pose(base[-1]) in (1,2,3):
                left=ends[j-1] if j else 0
                if source-left>(ends[j]-left)*.55:pose=phoneme_pose(base[-1])
        pose_frames[i]=pose
def aligned_models():
    try:
        manifest=json.loads((RUNTIME/'aligned-models'/'alignment-manifest.json').read_text(encoding='utf-8'))
        return {m['model'] for m in manifest['models'] if m.get('status')=='PASS'}
    except (OSError,KeyError,ValueError,TypeError):return set()

def main():
    plan=json.loads(sys.stdin.buffer.read().decode("utf8"))
    target=pathlib.Path(sys.argv[1]); cursor=0; voices=collections.OrderedDict(); sys.path.insert(0,str(RUNTIME/"packages"))
    total_samples=round(plan['duration']*RATE);pose_frames=bytearray((total_samples+479)//480);verified=aligned_models()
    from piper_tts import PiperVoice, SynthesisConfig
    with tempfile.TemporaryDirectory(prefix="spvs-speech-") as td, wave.open(str(target),"wb") as output:
        output.setnchannels(1);output.setsampwidth(2);output.setframerate(RATE)
        td=pathlib.Path(td)
        for i,cue in enumerate(plan["cues"]):
            raw=td/"raw.wav"; normalized=td/"normalized.wav"; fit=td/"fit.wav"
            voice=cue["voice"]
            model=CATALOG.get(cue["language"],{}).get(cue["gender"])
            if not model:raise RuntimeError("No built-in voice for "+cue["language"]+" "+cue["gender"])
            candidate=RUNTIME/'aligned-models'/model
            has_alignment=model in verified and candidate.is_file() and (candidate.parent/(model+'.json')).is_file()
            model_path=candidate if has_alignment else RUNTIME/model
            if not model_path.is_file():raise RuntimeError("Studio built-in voice pack is incomplete. Repair the Studio installation.")
            if model not in voices:
                if len(voices)>=2:voices.popitem(last=False)
                voices[model]=PiperVoice.load(model_path,use_cuda=False)
            voices.move_to_end(model)
            pitch=float(cue.get("pitch",1.25 if "cartoon" in voice else 1.0))
            rate=float(cue.get("rate",1.0))
            emotion=cue.get("emotion","neutral")
            # Native phoneme duration and variation, not an emotion-trained model.
            profiles={"happy":(.70,.85,.16),"sad":(.55,.72,.30),"angry":(.63,.75,.10),"surprised":(.73,.88,.18),"curious":(.67,.83,.22)}
            noise,width,pause=profiles.get(emotion,(None,None,.18))
            syn=SynthesisConfig(length_scale=(1/rate if rate!=1.0 else None),noise_scale=noise,noise_w_scale=width,sentence_silence=pause)
            with wave.open(str(raw),"wb") as stream:alignment=voices[model].synthesize_wav(cue["text"],stream,syn_config=syn,include_alignments=has_alignment and not plan.get('natural'))
            with wave.open(str(raw),'rb') as stream:raw_samples=stream.getnframes()
            pcm(raw,normalized,"")
            audio=normalized
            if pitch!=1.0:
                pcm(normalized,fit,"asetrate="+str(round(RATE*pitch))+",aresample=24000,atempo="+str(1/pitch))
                audio=fit
            start=round(cue["start"]*RATE); end=round(cue["end"]*RATE); slot=end-start
            with wave.open(str(audio),"rb") as w:frames=w.readframes(w.getnframes());count=w.getnframes()
            if plan.get("natural"):
                if count>RATE*30:raise RuntimeError("Voice line exceeds 30 seconds; shorten the dialogue.")
                output.writeframesraw(frames);return
            if count>slot:
                speed=count/slot*1.01
                if speed>1.35:raise RuntimeError("Dialogue "+str(i+1)+" needs more time; give it a longer slot or shorten its text.")
                fast=td/"fast.wav"
                pcm(audio,fast,"atempo="+str(speed))
                with wave.open(str(fast),"rb") as w:frames=w.readframes(w.getnframes());count=w.getnframes()
                if count>slot:raise RuntimeError("Dialogue "+str(i+1)+" does not fit the slot.")
            mark_alignment(pose_frames,start,count,raw_samples,alignment)
            silence(output,start-cursor)
            output.writeframesraw(frames);cursor=start+count
            print("Dialogue "+str(i+1)+" rendered",flush=True)
        silence(output,total_samples-cursor)
    if not plan.get('natural'):
        pathlib.Path(str(target)+'.vis').write_bytes(b'SPVSALN1'+struct.pack('<I',len(pose_frames))+pose_frames)
if __name__=="__main__":main()

