"""gap inside each AI: the sound level between the two vowels"""
import numpy as np, soundfile as sf
def level(y,sr,w=.010,h=.002):
    n=int(w*sr); return np.arange(0,len(y)-n,int(h*sr))/sr+w/2, np.array([20*np.log10(np.sqrt((y[i:i+n]**2).mean())+1e-6) for i in range(0,len(y)-n,int(h*sr))])
def ais(y,sr,ph):
    """ph: [[phone,time]..]; each eɪ directly followed by aɪ, and also merged forms (aɪ alone is listed as joined by phones)"""
    t,l=level(y,sr); out=[]
    for (p,a),(q,b) in zip(ph,ph[1:]):
        if p in('eɪ','æ','ɛ','e','ɪ','iː') and q in('aɪ','ɑː','a') and b-a<.7:
            i=(t>a-.04)&(t<a+.12); pk1=l[i].max(); t1=t[i][l[i].argmax()]
            j=(t>b-.02)&(t<b+.14); pk2=l[j].max(); t2=t[j][l[j].argmax()]
            if t2<=t1: out.append((p+q,a,round(b-a,2),0,0,round(pk2-pk1,1))); continue
            m=(t>=t1)&(t<=t2); dip=l[m].min(); quiet=(l[m]<min(pk1,pk2)-20).sum()*2; sil=(l[m]<min(pk1,pk2)-30).sum()*2
            out.append((p+q,a,round(b-a,2),round(min(pk1,pk2)-dip,1),int(quiet),round(pk2-pk1,1)))
    return out     # phones, time, start-to-start s, dip dB, ms at least 20 dB down, second minus first peak dB
