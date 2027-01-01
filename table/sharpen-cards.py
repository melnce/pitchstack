# Sharpens freshly downloaded card pictures (546 px wide) in cards/, in place: enlarged, black margin cut off, 990x1422.
# Finished pictures are skipped. Needs torch, numpy, Pillow and the model file (path in $MODEL):
#   https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth
# Run: python3 sharpen-cards.py [part parts]   e.g. four copies "0 4" .. "3 4" in parallel. About 4 s a card.
import sys,os,glob,time,torch,numpy as np
from torch import nn
from torch.nn import functional as F
from PIL import Image
torch.set_num_threads(1)
class N(nn.Module):
    def __init__(s):
        super().__init__();b=[nn.Conv2d(3,64,3,1,1),nn.PReLU(64)]
        for _ in range(32): b+=[nn.Conv2d(64,64,3,1,1),nn.PReLU(64)]
        b.append(nn.Conv2d(64,48,3,1,1));s.body=nn.ModuleList(b);s.up=nn.PixelShuffle(4)
    def forward(s,x):
        o=x
        for l in s.body:o=l(o)
        return s.up(o)+F.interpolate(x,scale_factor=4,mode='nearest')
n=N();n.load_state_dict(torch.load(os.environ.get('MODEL','/tmp/realesr-general-x4v3.pth'),weights_only=True,map_location='cpu')['params']);n.eval();n.to(memory_format=torch.channels_last)
k,m=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (0,1)
fs=sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cards','*.webp')))
for f in fs[k::m]:
    o=f
    if Image.open(f).width>=990:continue
    t=time.time();im=Image.open(f).convert('RGBA');al=im.split()[3];im=im.convert('RGB');w,h=im.size
    with torch.inference_mode(),torch.autocast('cpu',torch.bfloat16): y=n((torch.from_numpy(np.array(im)).permute(2,0,1)[None].float()/255).to(memory_format=torch.channels_last)).float()[0].clamp(0,1)
    y=Image.fromarray((y.permute(1,2,0).numpy()*255).round().astype('uint8'))
    src=im.resize(y.size,Image.BICUBIC);y=Image.blend(src,y,.8)   # keep a little of the original grain
    y=y.resize((w*2,h*2),Image.LANCZOS).crop((51,52,1041,1474))
    y.save(o,quality=82,method=4);print(os.path.basename(f),w,h,round(time.time()-t,1),os.path.getsize(o)//1024,flush=True)
