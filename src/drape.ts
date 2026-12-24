import {Box3,Vector3,type Object3D} from 'three'

// Keep the Blender proportions and pivot around the display form, independent
// of the train's width. Only the parent transform changes for camera framing.
export function placeForm(form:Object3D){
 const bounds=new Box3().setFromObject(form)
 const height=bounds.getSize(new Vector3()).y
 if(!Number.isFinite(height)||height<=0)throw new Error('Missing fitting geometry')
 form.position.set(-.092,-(bounds.min.y+bounds.max.y)/2,0)
 return height
}
