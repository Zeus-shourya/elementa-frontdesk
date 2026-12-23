"""Voice lines (Swara). Each line is cached by its text, so only changed lines are made again."""
import asyncio,hashlib,json,subprocess,os,re,imageio_ffmpeg,edge_tts
import lesson as L
FF=imageio_ffmpeg.get_ffmpeg_exe(); os.makedirs('build/v',exist_ok=True)
def path(s): return 'build/v/'+hashlib.md5(s.encode()).hexdigest()[:12]+'.mp3'
async def one(sem,s):
    f=path(s)
    async with sem:
        for n in range(4):
            if os.path.exists(f) and os.path.getsize(f)>2000: return
            try: await edge_tts.Communicate(s,'hi-IN-SwaraNeural',rate='+10%').save(f)
            except Exception as e: err=e; await asyncio.sleep(2)
        if not(os.path.exists(f) and os.path.getsize(f)>2000): raise err
async def main():
    sem=asyncio.Semaphore(5); await asyncio.gather(*[one(sem,b['say']) for b in L.B])
def dur(f):
    t=subprocess.run([FF,'-i',f,'-f','null','-'],capture_output=True,text=True).stderr; h,m,s=re.findall(r'time=(\d+):(\d+):([\d.]+)',t)[-1]; return int(h)*3600+int(m)*60+float(s)
asyncio.run(main())
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(6) as ex: D=list(ex.map(lambda b:dur(path(b['say'])),L.B))
json.dump([dict(f=path(b['say']),d=d) for b,d in zip(L.B,D)],open('build/voice.json','w')); print(len(D),'lines',round(sum(D)/60,2),'min; longest',max(D))
