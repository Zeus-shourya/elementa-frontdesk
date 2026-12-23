"""Joins the chapters, evens out the voice level, writes chapter times and subtitles."""
import subprocess,json,re,render as R,lesson as L
P,T=R.plan(); n=len(L.CH)
open('build/list.txt','w').write(''.join(f"file 'ch{c:02d}.mp4'\n" for c in range(n)))
OUT='out/Elementa_Front_Desk_Training.mp4'
subprocess.run([R.FF,'-y','-loglevel','error','-f','concat','-safe','0','-i','build/list.txt','-c:v','copy','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000','-c:a','aac','-b:a','128k','-movflags','+faststart',OUT],check=True)
ts=[]; 
for c in range(n):
    t=next(p['t'] for p in P if p['b']['ch']==c); ts.append(f"{int(t//60)}:{int(t%60):02d}  {L.CH[c][0]}")
open('out/chapters.txt','w',encoding='utf-8').write('\n'.join(ts)); print('\n'.join(ts))
f=lambda s:f"{int(s//3600):02d}:{int(s//60%60):02d}:{int(s%60):02d},{int(s%1*1000):03d}"; o=[]
for p in P:
    cs=R.chunks(p['b']['cap']); w=[len(x)+4 for x in cs]; a=p['t']+R.PRE
    for x,k in zip(cs,w): d=p['v']['d']*k/sum(w); o.append(f"{len(o)+1}\n{f(a)} --> {f(a+d)}\n{x}\n"); a+=d
open('out/Elementa_Front_Desk_Training.srt','w',encoding='utf-8').write('\n'.join(o))
e=subprocess.run([R.FF,'-i',OUT,'-af','volumedetect,silencedetect=n=-45dB:d=2.5','-f','null','-'],capture_output=True,text=True).stderr
print('planned',round(T/R.FPS,2),re.findall(r'Duration: \S+|Video: .*|Audio: .*|mean_volume.*|max_volume.*|silence_duration.*',e))
