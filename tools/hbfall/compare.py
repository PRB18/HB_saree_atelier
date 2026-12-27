"""Stitch native WebGL frames from the two Draco/WebP models at 1:1."""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(os.environ['FIG'])
out = Path(__file__).resolve().parents[2]/'studies/hbfall'
font = os.getenv('HB_FONT', 'C:/Windows/Fonts/segoeui.ttf')
title = ImageFont.truetype(font, 33)
note = ImageFont.truetype(font, 24)
ink, paper = '#272424', '#faf9f6'
review = os.getenv('STUDY') == 'shoulders'
studies = [
    ('Shoulders', [('capFront','Front'),('capSide','Side'),('capBack','Back'),('capAbove','Above')]),
    ('Pin', [('pin','Pinned silk'),('bare','Shoulders with pallu hidden')]),
    ('Silhouette', [('front','Front'),('side','Side'),('back','Back')]),
] if review else [
    ('Drape', [('front','Front'),('back','Back')]),
    ('Waist', [('left','Left waist'),('right','Right waist'),('leftOblique','Under the bent arm')]),
    ('Collar', [('collar','Mandarin collar'),('shoulder','Left shoulder')]),
    ('Sleeve', [('arm','Left arm'),('cuff','Turned cuff')]),
    ('Border', [('hem','Front pleat hem'),('zari','Zari detail')]),
]
first = 'restored' if review else 'before'
for name, rows in studies:
    with Image.open(root/(first+'-'+rows[0][0]+'.png')) as im:
        w,h = im.size
    gap, strip = 12, 82
    sheet = Image.new('RGB',(w*2+gap,len(rows)*(h+strip)+gap),paper)
    draw = ImageDraw.Draw(sheet)
    for row,(key,caption) in enumerate(rows):
        y = row*(h+strip)
        for col,version in enumerate([first,'after']):
            x = col*(w+gap)
            draw.text((x+22,y+strip//2),caption,font=title,fill=ink,anchor='lm')
            label = 'BEFORE   /   9dfa665' if not col else 'AFTER   /   NIVI'
            if review:
                label = 'RESTORED   /   3d9c924' if not col else 'NEW   /   SHOULDER FIT'
            draw.text((x+w-22,y+strip//2),label,font=note,anchor='rm',
                      fill='#756861' if not col else '#822b3d')
            with Image.open(root/(version+'-'+key+'.png')) as im:
                assert im.size==(w,h)
                sheet.paste(im,(x,y+strip))
    sheet.save(out/('Nivi-Compare-'+name+'.png'))
    print(name,sheet.size)
