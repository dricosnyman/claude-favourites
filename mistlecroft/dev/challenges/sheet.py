import sys
from PIL import Image
out,cols,hh=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=sys.argv[4:]
crop=None
if fs and fs[0].startswith('crop='): a=fs.pop(0)[5:].split(','); crop=[float(x) for x in a]
ims=[]
for f in fs:
    im=Image.open(f).convert('RGB')
    if crop: im=im.crop((0,int(im.height*crop[0]),im.width,int(im.height*crop[1])))
    w=int(im.width*hh/im.height); ims.append(im.resize((w,hh),Image.LANCZOS))
cw=max(i.width for i in ims); rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(min(cols,len(ims))*(cw+6),rows*(hh+6)),(40,40,40))
for k,i in enumerate(ims): s.paste(i,((k%cols)*(cw+6),(k//cols)*(hh+6)))
s.save(out,quality=88)
