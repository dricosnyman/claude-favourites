import sys
from PIL import Image
out,cols,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=sys.argv[4:]
ims=[Image.open(f).convert('RGB') for f in fs]
w=int(ims[0].width*H/ims[0].height); rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(cols*(w+6),rows*(H+6)),(60,60,60))
for i,im in enumerate(ims): S.paste(im.resize((w,H),Image.LANCZOS),((i%cols)*(w+6),(i//cols)*(H+6)))
S.save(out,quality=88)
