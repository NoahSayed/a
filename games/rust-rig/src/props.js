// Guns and small things. Placeholder until the prop module lands.
import {V} from './core.js';
const box=(w,h,d,y=0)=>{const g=new V.Group(),m=new V.Mesh(new V.BoxGeometry(w,h,d),new V.MeshStandardMaterial({color:'#444'}));m.position.y=y;g.add(m);return g};
export const gunMesh=()=>{const g=box(.04,.06,.6);g.userData={muzzle:new V.Vector3(0,0,-.4),eject:new V.Vector3(),hand2:new V.Vector3(0,0,-.2)};return g};
export const propMesh=()=>box(.3,.2,.2,.1),scrapPile=()=>box(.6,.2,.6,.1);
