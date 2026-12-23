import json
from PIL import Image,ImageDraw,ImageFont
S=[s for s in json.load(open('build/shots.json')) if s['rect']]; f=ImageFont.truetype('arialbd.ttf',26)
for pg in range(0,len(S),18):
    im=Image.new('RGB',(3*640,6*325),'#333')
    for j,s in enumerate(S[pg:pg+18]):
        a=Image.open(f"build/{s['i']:03d}.png").convert('RGB').resize((640,320),Image.LANCZOS); d=ImageDraw.Draw(a)
        d.rectangle([v*640/1440 for v in s['rect']],outline='red',width=3); d.text((4,4),str(s['i']),fill='blue',font=f); im.paste(a,(j%3*640,j//3*325))
    im.save(f'build/sheet{pg//18}.jpg',quality=88)
