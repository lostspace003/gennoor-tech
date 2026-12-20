import json,sys,glob,os
film=sys.argv[1]; src='/home/user/gennoor-tech/illustrated-out/%s/voice'%film
for f in sorted(glob.glob(f'/home/user/gennoor-tech/scripts/show/narration/{film}-full-*.json')):
    d=json.load(open(f)); name=d['film']; p=f'{src}/{name}.timing.json'
    if not os.path.exists(p): print(name,'MISSING'); continue
    tm=json.load(open(p)); ok=[l['text'] for l in d['lines']]==[l['text'] for l in tm['lines']]
    rep=json.load(open(f'{src}/{name}.voice.report.json'))
    print(name,'ok' if ok else 'STALE', [(i['line'],i['heard'][:80]) for i in rep['imperfect']])
