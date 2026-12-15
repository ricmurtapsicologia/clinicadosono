"""Reframe the original approved Pexels images; do not crop an existing crop."""
from pathlib import Path
from urllib.request import Request,urlopen
from io import BytesIO
from PIL import Image,ImageOps
import json,hashlib
root=Path("assets/mobile")
manifest=json.loads((root/"manifest.json").read_text())
for name,id,center,sizes in [
 ("morning",10069258,(.40,.84),[(640,480),(960,540)]),
 ("study",6550408,(.50,.57),[(640,480),(960,540)])
]:
 url=f"https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?auto=compress&cs=tinysrgb&w=1800"
 with urlopen(Request(url,headers={"User-Agent":"Mozilla/5.0 (ClinicaDoSono editorial)"}),timeout=60) as r:
  data=r.read(20*1024*1024+1)
 assert len(data)<20*1024*1024
 with Image.open(BytesIO(data)) as im:
  src=ImageOps.exif_transpose(im).convert("RGB")
  print(name,"original",src.size)
  for w,h in sizes:
   dst=root/f"{name}-r2-{w}.webp"
   # Mobile receives a taller crop, biased toward the subject, not the ceiling.
   crop=ImageOps.fit(src,(w,h),method=Image.Resampling.LANCZOS,centering=center)
   crop.save(dst,"WEBP",quality=78,method=6)
   b=dst.read_bytes()
   assert len(b)<100000
   manifest[dst.name]={"pexels_id":id,"source":url,"size":[w,h],"sha256":hashlib.sha256(b).hexdigest(),"bytes":len(b),"centering":center,"revision":2}
(root/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
