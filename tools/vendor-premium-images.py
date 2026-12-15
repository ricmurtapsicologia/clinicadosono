"""Vendor licensed editorial images once. No external requests at runtime."""
from pathlib import Path
from urllib.request import Request, urlopen
from io import BytesIO
from PIL import Image, ImageOps
root=Path("assets/premium")
root.mkdir(parents=True,exist_ok=True)
sources={
 "night":("https://upload.wikimedia.org/wikipedia/commons/b/b6/Lake_Dal_on_a_moonlit_night.jpg",[640,1280]),
 "morning":("https://upload.wikimedia.org/wikipedia/commons/d/d1/Watch_the_beautiful_morning_sun_from_the_bed.jpg",[640]),
 "book":("https://upload.wikimedia.org/wikipedia/commons/b/b0/An_open_book_is_placed_in_front_of_a_library_shelf.jpg",[640])
}
for name,(url,widths) in sources.items():
 if all((root/f"{name}-{w}.webp").exists() for w in widths): continue
 req=Request(url,headers={"User-Agent":"ClinicaDoSonoEditorial/1.2 (https://github.com/ricmurtapsicologia/clinicadosono)"})
 with urlopen(req,timeout=60) as response:
  data=response.read(24*1024*1024+1)
 if len(data)>24*1024*1024: raise ValueError("Image exceeds source limit")
 with Image.open(BytesIO(data)) as source:
  image=ImageOps.exif_transpose(source).convert("RGB")
  for width in widths:
   copy=image.copy()
   copy.thumbnail((width,width),Image.Resampling.LANCZOS)
   dest=root/f"{name}-{width}.webp"
   copy.save(dest,format="WEBP",quality=78,method=6)
   print(dest, dest.stat().st_size,copy.size)
   assert dest.stat().st_size<300000
