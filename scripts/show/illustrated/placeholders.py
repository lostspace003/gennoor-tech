import json,os,random,sys,glob
from PIL import Image, ImageDraw
film, work = sys.argv[1], sys.argv[2]
os.makedirs(f'{work}/art', exist_ok=True); os.makedirs(f'{work}/voice', exist_ok=True)
for f in sorted(glob.glob(f'/home/user/gennoor-tech/scripts/show/narration/{film}-full-*.json')):
    d=json.load(open(f)); name=d['film']
    if os.path.exists(f'{work}/voice/{name}.timing.json'): continue
    t=0.25; lines=[]
    for l in d['lines']:
        ws=[]
        for w in l['text'].split(): ws.append({'w':w,'start':round(t,3),'end':round(t+0.38,3)}); t+=0.41
        lines.append({'id':l['id'],'text':l['text'],'start':ws[0]['start'],'end':ws[-1]['end'],'words':ws}); t+=0.4
    json.dump({'film':name,'duration':t+0.5,'lines':lines},open(f'{work}/voice/{name}.timing.json','w'))
    import wave, numpy as np
    with wave.open(f'{work}/voice/{name}.voice.wav','wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes(np.zeros(int((t+0.5)*44100),dtype='<i2').tobytes())
    open(f'{work}/voice/{name}.FAKE','w').write('x'); print('fake',name)
for j in json.load(open(f'/home/user/gennoor-tech/scripts/show/illustrated/{film}/jobs.json'))['jobs']:
    p=f"{work}/art/{j['id']}.png"
    if os.path.exists(p): continue
    w,h=map(int,j['size'].split('x'))
    if j.get('transparent'):
        im=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(im); col=tuple(random.randint(60,240) for _ in range(3))
        d.rounded_rectangle((w*0.1,h*0.1,w*0.9,h*0.9),60,fill=col+(255,))
    else:
        im=Image.new('RGBA',(w,h),(random.randint(120,220),random.randint(120,220),random.randint(120,220),255))
    im.save(p); open(p+'.FAKE','w').write('x')
