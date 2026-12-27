import {LoadingManager} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {finishNivi} from './nivi'
export {setWovenMotif} from './nivi'

type DecoderSource = {path: string} | {files: Record<string,string>}

// GLTFLoader handles EXT_texture_webp through the browser image decoder.
// Use the same Draco setup for fetched GLBs and the offline embedded bytes.
export async function loadModel(source: string | ArrayBuffer, decoder: DecoderSource) {
  const resources = new LoadingManager()
  const draco = new DRACOLoader(resources).setWorkerLimit(2)
  if ('files' in decoder) resources.setURLModifier(url => decoder.files[url] ?? url)
  else draco.setDecoderPath(decoder.path)

  const loader = new GLTFLoader().setDRACOLoader(draco)
  try {
    const gltf = await (typeof source === 'string'
      ? loader.loadAsync(source)
      : loader.parseAsync(source, ''))
    finishNivi(gltf.scene)
    return gltf
  } finally {
    draco.dispose()
  }
}
