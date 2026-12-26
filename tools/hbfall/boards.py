"""Lay out the unmodified 50 mm Cycles frames at native resolution."""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root=Path(os.environ['FIG'])
dest=Path(__file__).resolve().parents[2]/'studies/hbfall'
font=os.getenv('HB_FONT','C:/Windows/Fonts/segoeui.ttf')
def board(name,panels):
    width,height=Image.open(root/(panels[0][0]+'.png')).size
    assert height>=1500
    margin=round(height*.006)
    caption=round(height*.057)
    band='#f4f3f0'
    sheet=Image.new('RGB',((width+margin)*len(panels)-margin,height+caption),band)
    draw=ImageDraw.Draw(sheet)
    face=ImageFont.truetype(font,round(height*.0175))
    for i,(frame,title) in enumerate(panels):
        x=i*(width+margin)
        with Image.open(root/(frame+'.png')) as im:
            assert im.size==(width,height)
            sheet.paste(im,(x,0))
        gap=height*.0014
        advance=[draw.textlength(c,font=face) for c in title]
        cursor=x+(width-sum(advance)-gap*(len(title)-1))/2
        for c,step in zip(title,advance):
            draw.text((cursor,height+caption*.485),c,font=face,fill='#363433',anchor='lm')
            cursor+=step+gap
    sheet.save(dest/(name+'.png'))
    print(name,sheet.size)
board('Nivi-Clay',[('clay0','FRONT'),('clay45','45°'),('clay90','LEFT'),
                   ('clay-90','RIGHT'),('clay180','BACK')])
board('Nivi-UV',[('check0','FRONT   /   50 mm'),('check180','BACK   /   50 mm')])
board('Nivi-Silk',[('noir30','BLACK & MAROON   /   ¾ VIEW'),('noir180','BLACK & MAROON   /   BACK'),
                   ('ivory30','IVORY & GOLD   /   ¾ VIEW'),('ivory180','IVORY & GOLD   /   BACK')])
