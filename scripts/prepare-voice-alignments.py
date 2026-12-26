# SPDX-License-Identifier: GPL-3.0-or-later
"""Developer-only pack preparation. Original voice checkpoints are never overwritten."""
import sys, pathlib, json, hashlib, wave, io, gc, shutil
ROOT=pathlib.Path(__file__).resolve().parent.parent
RUNTIME=ROOT/'voice-runtime'
sys.path[:0]=[str(RUNTIME/'alignment-tools'),str(RUNTIME/'packages')]
import onnx
from piper_tts import PiperVoice
from piper_tts.patch_voice_with_alignment import add_alignment_output
catalog=json.loads((ROOT/'studio/voice-catalog.json').read_text(encoding='utf-8'))
pack=RUNTIME/'aligned-models'
pack.mkdir(exist_ok=True)
report=[]
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
for locale,models in catalog.items():
    for gender,name in models.items():
        source=RUNTIME/name;dest=pack/name;config=RUNTIME/(name+'.json');target_config=pack/(name+'.json')
        temp=pack/(name+'.part')
        try:
            model=onnx.load(str(source))
            output=add_alignment_output(model)
            onnx.save(model,str(temp))
            del model;gc.collect()
            voice=PiperVoice.load(temp,config_path=config,use_cuda=False)
            text='Hello, my friend. Welcome!' if locale!='ur-PK' else '\u0622\u067e \u06a9\u06cc\u0633\u06d2 \u06c1\u06cc\u06ba\u061f'
            buffer=io.BytesIO()
            with wave.open(buffer,'wb') as wf:alignment=voice.synthesize_wav(text,wf,include_alignments=True)
            buffer.seek(0)
            with wave.open(buffer,'rb') as wf:samples=wf.getnframes();rate=wf.getframerate()
            if not alignment or not any(a.num_samples>0 and a.phoneme not in ('_','^','$') for a in alignment) or sum(a.num_samples for a in alignment)!=samples:
                raise RuntimeError('Model did not provide complete sample-aligned timing')
            dest_stage_hash=sha(temp)
            del voice;gc.collect()
            # Only publish a locally verified derivative; source checkpoint is unchanged.
            temp.replace(dest);shutil.copyfile(config,target_config)
            row={'locale':locale,'gender':gender,'model':name,'sourceSha256':sha(source),'alignedSha256':dest_stage_hash,'output':output,'sampleRate':rate,'sampleCount':samples,'phonemeCount':len(alignment),'alignmentSamples':int(sum(a.num_samples for a in alignment)),'status':'PASS'}
        except Exception as e:
            row={'locale':locale,'gender':gender,'model':name,'status':'BLOCKED','error':str(e)[:600]}
            if temp.exists():temp.unlink()
        report.append(row);print(json.dumps(row,ensure_ascii=True),flush=True)
        gc.collect()
(pack/'alignment-manifest.json').write_text(json.dumps({'tools':{'onnx':'1.24.0','ml_dtypes':'0.5.4'},'models':report},indent=2),encoding='utf-8')
if not any(r['status']=='PASS' for r in report):sys.exit(1)


