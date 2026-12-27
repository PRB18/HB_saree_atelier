"""Convert the two GLB data maps, retaining Draco buffers byte for byte."""
import io,json,struct,sys
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter

def encode(data,name):
    src=Image.open(io.BytesIO(data)).convert('RGB')
    assert src.size==(2048,2048)
    dst=io.BytesIO()
    if name=='Relief':
        # No 4:2:0 chroma subsampling on tangent vectors. Quantize the
        # signed slopes, reconstruct Z, then losslessly store those RGB bytes.
        vec=np.array(src,dtype='f')-127.5
        xy=6*np.rint(vec[:,:,:2]/6)
        z=np.sqrt(np.maximum(0.,127.5**2-np.sum(xy*xy,axis=2)))
        rgb=np.dstack([xy,z])+128.
        Image.fromarray(np.clip(rgb,0,255).astype('uint8')).save(
            dst,format='WEBP',lossless=True,quality=95,method=5)
        decoded=np.asarray(Image.open(io.BytesIO(dst.getvalue())),dtype='f')-127.5
        cos=np.sum(vec*decoded,axis=2)/(np.linalg.norm(vec,axis=2)*np.linalg.norm(decoded,axis=2))
        angle=np.rad2deg(np.arccos(np.clip(cos,-1,1)))
        print('Normal angular error p95/max',np.percentile(angle,[95,100]),flush=True)
        assert angle.max()<2.5
    else:
        assert name=='AO'
        # Grain suppression confined to low-contrast AO regions.
        a=np.array(src,dtype='f')[:,:,0]
        smooth=gaussian_filter(a,.78)
        v=a+(smooth-a)*np.exp(-((smooth-a)/22)**2)
        Image.fromarray(np.rint(v).astype('uint8')).save(dst,format='WEBP',quality=81,method=6)
        decoded=np.asarray(Image.open(io.BytesIO(dst.getvalue())).convert('L'),dtype='f')
        error=np.sqrt(np.mean((decoded-a)**2))/255
        print('AO rms',error,flush=True)
        assert error<.045
    print(name,len(data),'->',dst.tell(),flush=True)
    return dst.getvalue()

def pack(source,target):
    raw=source.read_bytes()
    magic,version,size,chunk_size,kind=struct.unpack_from('<4sIII4s',raw)
    assert (magic,version,size,kind)==(b'glTF',2,len(raw),b'JSON')
    g=json.loads(raw[20:20+chunk_size])
    assert len(g['buffers'])==1 and len(g['images'])==2
    assert 'KHR_draco_mesh_compression' in g['extensionsRequired']
    assert raw[24+chunk_size:28+chunk_size]==b'BIN\0'
    binary=raw[28+chunk_size:]
    images={im['bufferView']:im for im in g['images']}
    buf=bytearray()
    for i,view in enumerate(g['bufferViews']):
        start=view.get('byteOffset',0)
        part=binary[start:start+view['byteLength']]
        if i in images:
            image=images[i]
            part=encode(part,image['name'])
            image['mimeType']='image/webp'
        view.update(byteOffset=len(buf),byteLength=len(part))
        buf.extend(part)
        buf.extend(b'\0'*(-len(buf)%4))
    ext='EXT_texture_webp'
    for tex in g['textures']:
        tex.setdefault('extensions',{})[ext]={'source':tex.pop('source')}
    for prop in ('extensionsUsed','extensionsRequired'):
        g[prop].append(ext)
    g['buffers'][0]['byteLength']=len(buf)
    head=json.dumps(g,separators=(',',':')).encode()
    head+=b' '*(-len(head)%4)
    target.write_bytes(struct.pack('<4sIII4s',magic,2,28+len(head)+len(buf),len(head),kind)
                       +head+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
if __name__=='__main__':pack(*map(Path,sys.argv[1:]))
