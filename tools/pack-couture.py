"""Reuse the source GLB's baked WebP maps. Keep morph deltas in original vertex order."""
from pathlib import Path
import struct,json
def read(path):
    b=Path(path).read_bytes()
    n=struct.unpack_from('<I',b,12)[0]
    return json.loads(b[20:20+n]),b[28+n:]
src,original=read('studies/hbfall/Nivi.glb')
g,data=read('qa-output/raw.glb')
maps={}
for im in src['images']:
    view=src['bufferViews'][im['bufferView']]
    start=view.get('byteOffset',0)
    maps[im['name']]=original[start:start+view['byteLength']]
images={im['bufferView']:im for im in g['images']}
buf=bytearray()
for i,view in enumerate(g['bufferViews']):
    start=view.get('byteOffset',0)
    part=data[start:start+view['byteLength']]
    if i in images:
        im=images[i]
        part=maps[im['name']]
        im['mimeType']='image/webp'
    view.update(byteOffset=len(buf),byteLength=len(part))
    buf+=part+b'\0'*(-len(part)%4)
for tex in g['textures']:tex.setdefault('extensions',{})['EXT_texture_webp']={'source':tex.pop('source')}
for prop in ('extensionsUsed','extensionsRequired'):g.setdefault(prop,[]).append('EXT_texture_webp')
g['buffers'][0]['byteLength']=len(buf)
head=json.dumps(g,separators=(',',':')).encode()
head+=b' '*(-len(head)%4)
for m in g['meshes']:print(m['name'],m.get('extras',{}).get('targetNames'))
Path('studies/hbfall/Couture.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(head)+len(buf),len(head),b'JSON')+head+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
