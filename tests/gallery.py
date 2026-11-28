"""Typeset eight unretouched, UI-free Chrome overview photographs."""
from PIL import Image, ImageDraw, ImageFont, ImageStat


def make_sheet(plates, dest):
    editions = [
        ('maquette','Architectural maquette','Cast plaster  /  survey model'),
        ('lego','Brick campus','Studded ABS  /  collector edition'),
        ('holo','Telemetry table','Titanium  /  LiDAR projection'),
        ('papercut','Bayu shadowbox','Walnut  /  layered cardstock'),
        ('shanshui','Blue-green landscape','Brocade  /  mounted handscroll'),
        ('anime','Summer sky','Cel clouds  /  flowering cherry'),
        ('snow','Snowglass','Mahogany  /  crystal dome'),
        ('autumn','Ginkgo avenues','Cedar  /  botanical diorama'),
    ]
    margin,gap,w,h=48,24,790,535
    width=2*(w+margin)+gap
    header,caption=150,84
    sheet=Image.new('RGB',(width,header+4*(h+caption+gap)+42),'#f1ede4')
    d=ImageDraw.Draw(sheet)
    serif=lambda n: ImageFont.truetype('DejaVuSerif.ttf',n)
    mono=lambda n: ImageFont.truetype('DejaVuSansMono.ttf',n)
    ink,muted='#242823','#4c5a52'
    d.text((margin,25),'CAMPUS COLLECTION     /     CHONGQING UNIVERSITY',font=mono(18),fill=muted)
    d.text((margin,51),'Huxi in eight materials',font=serif(56),fill=ink)
    d.text((width-margin,83),'MODEL STUDIES     01—08',font=mono(20),anchor='ra',fill=muted)
    d.line((margin,129,width-margin,129),fill=ink,width=2)
    seen=set()
    for i,(key,title,medium) in enumerate(editions):
        with Image.open(plates/(key+'.png')) as src:
            src.load()
            # Keep the entire horizontal mounting in wide collector editions.
            sw,sh=src.size
            if key in ('shanshui','holo'):
                crop_h=min(sh,round(sw*h/w))
                crop=src.crop((0,(sh-crop_h)//2,sw,(sh+crop_h)//2))
            else:
                crop_w=min(sw,round(sh*w/h))
                crop=src.crop(((sw-crop_w)//2,0,(sw+crop_w)//2,sh))
            img=crop.convert('RGB')
            img.thumbnail((w,h),getattr(Image, 'Resampling', Image).LANCZOS)
        thumb=img.resize((96,64))
        signature=thumb.tobytes()
        assert signature not in seen and max(ImageStat.Stat(thumb).stddev)>12,key
        seen.add(signature)
        x=margin+(i%2)*(w+gap); y=header+i//2*(h+caption+gap)
        sheet.paste(img,(x+(w-img.width)//2,y+(h-img.height)//2))
        d.text((x,y+h+15),f'{i+1:02}',font=mono(21),fill='#944734')
        d.text((x+50,y+h+9),title,font=serif(32),fill=ink)
        d.text((x+52,y+h+51),medium.upper(),font=mono(15),fill=muted)
        d.line((x,y+h+caption,x+w,y+h+caption),fill='#bdc1b5')
    d.text((margin,sheet.height-36),'HUXI  /  SCULPTURE STUDIO',font=mono(15),fill=muted)
    d.text((width-margin,sheet.height-36),'WEBGL 2     •     CC BY-NC-SA 4.0',font=mono(15),anchor='ra',fill=muted)
    dest.parent.mkdir(parents=True,exist_ok=True)
    sheet.save(dest)
