"""Runs the lesson in a separate Chrome with sample guests (never the reception's data) and saves one screenshot per beat."""
import json,datetime,sys
from playwright.sync_api import sync_playwright
import lesson as L
W,Hh=1440,720
CSS='''body{background:#FFFCF7}.tc{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:radial-gradient(circle at 50% 30%,#fffdf9,#f6ecdb)}
.tc img{height:58px;margin-bottom:34px}.tc .n{font:600 17px Jost;letter-spacing:.26em;text-transform:uppercase;color:#8A6224}.tc h1{font-size:82px;margin:12px 0}.tc p{font:400 26px Jost;color:#6d6058}
.ck{display:grid;gap:9px;width:980px;text-align:left}.ck div{display:grid;grid-template-columns:250px 1fr;background:#fff;border:1px solid #eadfcd;border-radius:14px;padding:11px 24px;font:400 22px Jost;color:#3a2e27}.ck b{color:#8A6224}'''
def html(i,b):
    t,s=L.CH[b['ch']]
    if b['kind']=='check': body='<h1 style="font-size:46px;margin:0 0 18px">Daily <em>routine</em></h1><div class="ck">'+''.join(f'<div><b>{a}</b><span>{x}</span></div>' for a,x in L.CHECK)+'</div>'
    else: body=f'<img src="img/elementa-logo.png"><div class="n">{"Training video" if b["ch"]==0 else "Chapter "+str(b["ch"])}</div><h1>{t}</h1><p>{s}</p>'
    return f'<style>{CSS}</style><div class="tc">{body}</div>'
def main():
    out=[]; errs=[]
    with sync_playwright() as p:
        br=p.chromium.launch(channel='chrome')
        c=br.new_context(viewport={'width':W,'height':Hh},device_scale_factor=8/3,timezone_id='Asia/Kolkata',locale='en-IN')
        c.add_init_script("window.print=()=>{};window.open=()=>null;addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}.toasts{display:none!important}';document.head.append(s)})")
        g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        g.clock.install(time=datetime.datetime(2026,12,24,6,50,tzinfo=datetime.timezone.utc))
        g.goto('http://localhost:4671/'); g.wait_for_timeout(1200)
        g.evaluate('''async()=>{H.sample();H.settings().askPin=false;H.state.backupAt=Date.now();
          const d=H.state.bookings.find(b=>b.status==='in'&&b.roomId==='dx2');d.to=H.today();d.payments=[];H.block('dx8',H.addDays(H.today(),1),H.addDays(H.today(),2),'AC repair');H.state.log.length=0;await H.flush();}''')
        g.reload(); g.wait_for_timeout(1500)
        g.evaluate('''()=>{window.APP_LOCK=()=>document.querySelector('[data-act=lock]').click();window.APP_UNLOCK=()=>{const l=document.querySelector('#lock');l.hidden=true;l.innerHTML=''}}''')
        k=c.new_page(); k.goto('http://localhost:4671/'); k.wait_for_timeout(800)
        for i,b in enumerate(L.B):
            f=f'build/{i:03d}.png'; r=None
            try:
                if b['pre']: b['pre'](g); g.wait_for_timeout(180)
                if b['kind'] in('card','check'):
                    k.evaluate('h=>{document.body.innerHTML=h}',html(i,b)); k.wait_for_timeout(250); k.screenshot(path=f)
                elif b['kind']=='print':
                    g.emulate_media(media='print'); g.wait_for_timeout(200); g.locator('#print').screenshot(path=f); g.emulate_media(media='screen'); g.wait_for_timeout(200)
                else:
                    ts=b['tgt'] if isinstance(b['tgt'],list) else [b['tgt']]
                    BOX="""e=>{if(e.matches('#modal .sheet'))return e;if(/INPUT|SELECT|TEXTAREA/.test(e.tagName))return e.closest('label')||e;return e}"""
                    if ts[0]!=L.M: g.locator(ts[0]).first.evaluate("e0=>{const e=("+BOX+")(e0);if(e.closest('.top')||e.closest('.sf'))return;e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect(),m=e.closest('#modal');if(q.height>(m?330:480)){e.scrollIntoView({block:'start'});let p=m?e.parentElement:document.scrollingElement;while(m&&p&&!(p.scrollHeight>p.clientHeight+2&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement;if(p)p.scrollTop-=100}}")
                    g.wait_for_timeout(120)
                    bx=[g.locator(t).first.evaluate("e0=>{const e=("+BOX+")(e0),q=e.getBoundingClientRect();let t=q.top,b=q.bottom;const m=e.closest('#modal .sheet');if(m&&e!==m&&!e.closest('.sf')){const h=m.querySelector('.sh'),f=m.querySelector('.sf');if(h)t=Math.max(t,h.getBoundingClientRect().bottom);if(f)b=Math.min(b,f.getBoundingClientRect().top)}else if(!m&&!e.closest('.top')&&!e.closest('#lock'))t=Math.max(t,72);return [q.left,t,q.right,b]}") for t in ts]
                    x0=max(0,min(q[0] for q in bx)); y0=max(0,min(q[1] for q in bx)); x1=min(W,max(q[2] for q in bx)); y1=min(Hh,max(q[3] for q in bx))
                    r=[x0,y0,x1,y1]; assert x1>x0+4 and y1>y0+4,('off screen',r)
                    g.screenshot(path=f)
            except Exception as e:
                g.screenshot(path=f'build/FAIL{i:03d}.png'); print('FAIL',i,b['cap'][:60],str(e)[:500]); br.close(); sys.exit(1)
            out.append(dict(i=i,rect=r))
        br.close()
    json.dump(out,open('build/shots.json','w')); print(len(out),'beats ok; page errors:',errs)
if __name__=='__main__': main()
