import re
B='/tmp/claude-0/s/935337507796/scratchpad/balance/'
def blocks(f):
    out=[];cur=None
    for l in open(B+f,encoding='utf-8'):
        if l.startswith('## --'): cur={'arg':l.strip()};out.append(cur)
        elif l.startswith('| H'):
            c=[x.strip() for x in l.strip().strip('|').split(' | ')]; cur[c[0]]=c[2]
        elif 'lanterntoad:mighty' in l: cur['toad']=l.split('|')[3].strip()
        elif l.startswith('| expert |'): cur['expert']=l.split('|')[4].strip()
        elif 'Timer budget' in l: cur['time']=re.findall(r'\*\*([\d.]+) min\*\*',l)
        elif 'total' in l: cur['total']=l.strip()
    return out
if __name__=='__main__':
    b=blocks('chain.txt'); names=['v2.0 numbers (audited engine)','+ Heart 6 per die','+ Dusk +2 per challenge','+ Warding (base by player count, Craven −1)','+ Beast clues','+ Keeper\'s Pride 1/2/3','+ Lanterntoad without the extra die']
    m=b[:7]; x=b[7:]
    print('| Step | Heart falls in toll 1 / 2 / 3 / survives | Experts: the same | Dusk at the finale (lowest–highest villain) | Ward holds, mixed / Experts | All give the same Light, Experts | Beast guesses right | Keeper wins (Mighty Lanterntoad) | Halfway leader wins |'); print('|---|'+'---|'*8)
    for i,n in enumerate(names):
        a=m[i]; e=x[i] if i<len(x) else {}
        d=[float(t) for t in re.findall(r'[\d.]+',a['H23'])]
        w=a['H6'].split('; '); we=e.get('H6','; ; ').split('; ')
        print('| '+' | '.join([n,a['H10'],e.get('H10','?'),'%.1f–%.1f'%(min(d),max(d)),w[0]+' / '+we[0],we[1],a['H7'].split('; ')[1],a['H22'].split(';')[0]+' ('+a.get('toad','?')+')',a['H12'].split(';')[0]])+' |')
    for y in m+x: print(y['arg'][:40],y.get('H14'))
