"""Draws the frames of one chapter: zoom, highlight, cursor, click, captions; pipes them to ffmpeg.  py render.py [chapter ...]"""
import json,sys,os,subprocess,numpy as np,cv2,imageio_ffmpeg
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw,ImageFont
import lesson as L
FF=imageio_ffmpeg.get_ffmpeg_exe(); FPS=25; W,SH,H=1920,960,1080; K=1920/1440
FB='C:/Windows/Fonts/seguisb.ttf'; F1=ImageFont.truetype(FB,40); F2=ImageFont.truetype(FB,22)
PRE,POST=.35,.45
def ease(t): t=min(1,max(0,t)); return t*t*(3-2*t)
def cursor():
    s=4; im=Image.new('RGBA',(48*s,60*s),(0,0,0,0)); d=ImageDraw.Draw(im); p=[(4,3),(4,42),(13,34),(20,50),(27,47),(20,32),(33,32)]
    d.polygon([(x*s+6,y*s+8) for x,y in p],fill=(0,0,0,70)); d.polygon([(x*s,y*s) for x,y in p],fill=(30,22,18,255),outline=(255,255,255,255),width=2*s+2)
    return np.array(im.resize((48,60),Image.LANCZOS))
CUR=cursor()
def put(fr,ov,x,y):
    x,y=int(x),int(y); h,w=ov.shape[:2]; x0,y0,x1,y1=max(x,0),max(y,0),min(x+w,fr.shape[1]),min(y+h,fr.shape[0])
    if x1<=x0 or y1<=y0: return
    o=ov[y0-y:y1-y,x0-x:x1-x]; a=o[...,3:4]/255.; fr[y0:y1,x0:x1]=(fr[y0:y1,x0:x1]*(1-a)+o[...,2::-1]*a).astype(np.uint8)
def chunks(cap,n=54):
    out=[]; cur=''
    for w in cap.split():
        if cur and len(cur)+1+len(w)>n: out.append(cur); cur=w
        else: cur=(cur+' '+w).strip()
        if len(cur)>26 and w[-1] in '.,:?': out.append(cur); cur=''
    if cur:
        if out and len(cur)<14 and len(out[-1])+len(cur)<n+8: out[-1]+=' '+cur
        else: out.append(cur)
    return out
def strip(ch,text,prog):
    im=Image.new('RGB',(W,H-SH),(38,27,21)); d=ImageDraw.Draw(im); d.rectangle([0,0,W,5],fill=(74,56,44)); d.rectangle([0,0,int(W*prog),5],fill=(214,170,92))
    lab=(f'{ch}. ' if ch else '')+L.CH[ch][0]; d.text((40,62),lab,font=F2,fill=(214,170,92),anchor='lm'); lw=40+d.textlength(lab,font=F2)
    tw=d.textlength(text,font=F1); x=max(lw+40,(W-tw)/2)
    assert x+tw<W-20,('caption too long',text); d.text((x,60),text,font=F1,fill=(255,250,242),anchor='lm'); return cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)
def load(b,i):
    a=cv2.imread(f'build/{i:03d}.png')
    if b['kind']=='print':
        ys,xs=np.where(a.min(2)<245); a=a[max(0,ys.min()-40):ys.max()+50,max(0,xs.min()-60):xs.max()+60]; k=min(3540/a.shape[1],1800/a.shape[0]); a=cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)
        c=np.full((1920,3840,3),(205,220,232),np.uint8); y,x=(1920-a.shape[0])//2,(3840-a.shape[1])//2; c[y:y+a.shape[0],x:x+a.shape[1]]=a; a=c
    return a
def view(b,r):
    if not r: return (720,360,1.)
    w,h=r[2]-r[0]+90,r[3]-r[1]+80; z=min(b['zoom'] or 1.75,1440/w,720/h); z=max(1.,z)
    cx=min(max((r[0]+r[2])/2,720/z),1440-720/z); cy=min(max((r[1]+r[3])/2,360/z),720-360/z); return (cx,cy,z)
def plan():
    V=json.load(open('build/voice.json')); S=json.load(open('build/shots.json')); T=0; out=[]
    for b,v,s in zip(L.B,V,S):
        n=round((PRE+v['d']+POST+(.45 if b['click'] else 0))*FPS); out.append(dict(b=b,v=v,i=s['i'],r=s['rect'],n=n,t=T/FPS)); T+=n
    return out,T
def chapter(c,only=None):
    P,T=plan(); me=[p for p in P if p['b']['ch']==c]; out=f'build/ch{c:02d}.mp4'
    aud=[]
    for p in me: aud+=['-i',p['v']['f']]
    fl=''.join(f"[{k+1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(PRE*1000)}:all=1,apad,atrim=0:{p['n']/FPS}[a{k}];" for k,p in enumerate(me))+''.join(f'[a{k}]' for k in range(len(me)))+f'concat=n={len(me)}:v=0:a=1[a]'
    pr=subprocess.Popen([FF,'-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',*aud,'-filter_complex',fl,'-map','0:v','-map','[a]','-c:v','libx264','-preset','veryfast','-tune','stillimage','-crf','21','-pix_fmt','yuv420p','-g','125','-threads','3','-c:a','aac','-b:a','128k',out],stdin=subprocess.PIPE)
    prev=(720,360,1.); cp=(900,560)
    for p in me:
        b,r=p['b'],p['r']; a=load(b,p['i']); to=view(b,r); fr0=prev; tp=((r[0]+r[2])/2,(r[1]+r[3])/2) if r else None
        if r and not b['click'] and (r[2]-r[0]>300 or r[3]-r[1]>120): tp=(min(r[2]-30,(r[0]+r[2])/2+80),min(r[3]-24,(r[1]+r[3])/2+30))
        cs=chunks(b['cap']); ln=np.cumsum([len(x)+4 for x in cs]); ln=ln/ln[-1]; st=None; key=None; last=None
        for f in range(p['n']):
            t=f/FPS; e=ease((t-.1)/.8); z=fr0[2]+(to[2]-fr0[2])*e; cx=fr0[0]+(to[0]-fr0[0])*e; cy=fr0[1]+(to[1]-fr0[1])*e
            ci=int(np.searchsorted(ln,min(.999,max(0,(t-PRE)/p['v']['d'])),side='right')); ci=min(ci,len(cs)-1)
            hl=ease((t-.5)/.5) if r else 0; m=ease((t-.3)/.8); clk=(t-(p['n']/FPS-.7))/.5 if b['click'] else -1
            sk=(ci,int((p['t']*FPS+f)/T*W/3)); fk=(round(z,4),round(cx,2),round(cy,2),round(hl,3),round(m,3),round(clk,2) if 0<=clk<=1.1 else -1)
            if fk!=key:
                x0,y0=(cx-720/z)*8/3,(cy-360/z)*8/3; sc=.5*z   # source is 3840 wide
                M=np.float32([[sc,0,-x0*sc],[0,sc,-y0*sc]]); img=cv2.warpAffine(a,M,(W,SH),flags=cv2.INTER_AREA if sc<.99 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) if sc!=.5 else cv2.resize(a,(W,SH),interpolation=cv2.INTER_AREA)
                if .5<sc<.99: 
                    X0,Y0=int(round(x0)),int(round(y0)); wv,hv=int(round(3840/z)),int(round(1920/z)); X0=min(max(X0,0),3840-wv); Y0=min(max(Y0,0),1920-hv); img=cv2.resize(a[Y0:Y0+hv,X0:X0+wv],(W,SH),interpolation=cv2.INTER_AREA)
                P2=lambda x,y:((x-cx+720/z)*z*K,(y-cy+360/z)*z*K)
                if r and hl>0:
                    q0,q1=P2(r[0]-5,r[1]-5),P2(r[2]+5,r[3]+5); X,Y,XX,YY=[int(v) for v in (max(4,q0[0]),max(4,q0[1]),min(W-5,q1[0]),min(SH-5,q1[1]))]
                    big=(XX-X)*(YY-Y)>.62*W*SH; keep=img[Y:YY,X:XX].copy()
                    if not big: img=cv2.convertScaleAbs(img,alpha=1-.24*hl); img[Y:YY,X:XX]=keep
                    ov=img.copy(); cv2.rectangle(ov,(X,Y),(XX,YY),(40,120,235),5,cv2.LINE_AA); img=cv2.addWeighted(ov,hl,img,1-hl,0)
                if tp:
                    x,y=P2(cp[0]+(tp[0]-cp[0])*m,cp[1]+(tp[1]-cp[1])*m)
                    if 0<=clk<=1: ov=img.copy(); cv2.circle(ov,(int(x),int(y)),int(14+46*clk),(40,120,235),6,cv2.LINE_AA); img=cv2.addWeighted(ov,1-clk*.8,img,clk*.8,0)
                    put(img,CUR,x-4,y-3)
                key=fk; last=img
            if sk!=st: bar=strip(c,cs[ci],(p['t']*FPS+f)/T); st=sk
            pr.stdin.write(np.vstack([last,bar]).tobytes())
        prev=to if r else (720,360,1.); cp=tp or cp
    pr.stdin.close(); assert pr.wait()==0; return c
if __name__=='__main__':
    P,T=plan(); print('length',T/FPS/60)
    cs=[int(x) for x in sys.argv[1:]] or list(range(len(L.CH)))
    with ProcessPoolExecutor(5) as ex: print(list(ex.map(chapter,cs)))
