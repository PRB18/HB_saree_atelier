import {Color, Group, Mesh, MeshPhysicalMaterial, RepeatWrapping, Texture} from 'three'

// The authored Loom atlas spans 5.5 by 2.2 metres. Only the repeating
// normal changes scale. AO, colour maps and uploaded artwork keep their UVs.
export function finishNivi(scene: Group) {
  if (scene.getObjectByName('Saree')?.userData.finish !== 'nivi-silk') return
  const seen = new Set<MeshPhysicalMaterial>()
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return
    for (const m of [object.material].flat()) {
      if (!(m instanceof MeshPhysicalMaterial) || seen.has(m) || !m.normalMap) continue
      seen.add(m)
      const trim = ['saree_pallu','saree_border','blouse_trim'].includes(m.name)
      m.roughness = trim ? .63 : .76
      m.specularIntensity = trim ? .52 : .34
      m.sheen = trim ? .18 : .31
      m.sheenRoughness = .78
      m.sheenColor.setRGB(.24,.215,.20)
      m.aoMapIntensity = m.name.startsWith('blouse') ? .52 : .86
      const yarn = m.normalMap
      yarn.wrapS = yarn.wrapT = RepeatWrapping
      yarn.repeat.set(18,7.2)
      yarn.anisotropy = 4
      yarn.needsUpdate = true
    }
  })
}

// One repeating coverage tile for each textile region. Border lanes are
// straight in the original Loom atlas and repeat an integer number of times.
const weaveUV: Record<string,string> = {
  saree_body: 'vec2 pick = uv / vec2(0.116,0.224);',
  saree_pallu: 'vec2 pick = (uv-vec2(.1,1.38)) / vec2(.52678035,.37570671)*vec2(7.,5.);',
  saree_border: `
    vec4 band = uv.y < 1.94 ? vec4(3.63,1.875,1.814052,.025402)
        : uv.y > 2.11 ? (uv.x < 1.88 ? vec4(.025,2.129,1.811440,.032553)
                                      : vec4(1.91,2.129,1.771096,.025501))
        : uv.x < 3.82 ? vec4(.025,1.99,3.746935,.094287)
                      : vec4(3.87,1.99,.587739,.035556);
    vec2 pick = (uv-band.xy)/band.zw;
    pick.x *= floor(band.z/min(.063,band.w*.92)+.5);
  `
}

const threadColours = new WeakMap<MeshPhysicalMaterial, Color>()
// Mix independently dyed threads in linear space. Passing null restores
// the standard Three map and checker path.
export function setWovenMotif(m: MeshPhysicalMaterial, tile: Texture | null, thread=0) {
  const coords = weaveUV[m.name]
  if (!coords) return
  m.map = tile
  if (tile) {
    const channel = m.name==='saree_body' ? 'r' : m.name==='saree_border' ? 'g' : 'b'
    const yarn = threadColours.get(m) ?? new Color()
    threadColours.set(m, yarn.setHex(thread))
    m.onBeforeCompile = shader => {
      shader.uniforms.threadColour = {value:yarn}
      shader.fragmentShader = 'uniform vec3 threadColour;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', `
        #ifdef USE_MAP
          vec2 uv = vMapUv * vec2(5.5,2.2);
          ${coords}
          float coverage = texture2D(map,pick).${channel};
          diffuseColor.rgb = mix(diffuseColor.rgb,threadColour,coverage);
          #ifdef USE_NORMALMAP
            vec2 yarn = texture2D(normalMap,vNormalMapUv).rg - .5;
            diffuseColor.rgb *= 1.0 + dot(yarn, vec2(2.1,5.6));
          #endif
        #endif
      `)
    }
    m.customProgramCacheKey = ()=>'nivi-weave-'+m.name
  } else {
    m.onBeforeCompile = MeshPhysicalMaterial.prototype.onBeforeCompile
    m.customProgramCacheKey = MeshPhysicalMaterial.prototype.customProgramCacheKey
  }
  m.needsUpdate=true
}
