"""Canonical Pexels photographic assets. Exact IDs, no substitutions.
Pexels license https://www.pexels.com/license/ — illustrative models, not actual patients.
"""
from pathlib import Path
from urllib.request import Request,urlopen
from io import BytesIO
from PIL import Image,ImageOps
import json,hashlib
root=Path("assets/mobile")
root.mkdir(parents=True,exist_ok=True)
sources={
 "night":(28500445,(.50,.50),[(640,400),(1280,800)]),
 "morning":(10069258,(.50,.40),[(640,360),(960,540)]),
 "study":(6550408,(.50,.50),[(640,360),(960,540)]),
 "care":(3958372,(.50,.50),[(640,480),(960,720)])
}
manifest={}
for name,(id,center,sizes) in sources.items():
 url=f"https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?auto=compress&cs=tinysrgb&w=1800"
 req=Request(url,headers={"User-Agent":"Mozilla/5.0 (ClinicaDoSono editorial)"})
 with urlopen(req,timeout=60) as r: data=r.read(20*1024*1024+1)
 assert len(data)<20*1024*1024
 with Image.open(BytesIO(data)) as im:
  src=ImageOps.exif_transpose(im).convert("RGB")
  for w,h in sizes:
   dest=root/f"{name}-{w}.webp"
   crop=ImageOps.fit(src,(w,h),method=Image.Resampling.LANCZOS,centering=center)
   crop.save(dest,"WEBP",quality=76,method=6)
   b=dest.read_bytes()
   assert len(b)<240000
   manifest[dest.name]={"pexels_id":id,"source":url,"size":[w,h],"sha256":hashlib.sha256(b).hexdigest(),"bytes":len(b)}
(root/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
print(json.dumps(manifest,indent=2))
