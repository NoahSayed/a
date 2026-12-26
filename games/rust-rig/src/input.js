// Controllers first, then keyboard and mouse, then arrow keys for a second person.
import {G,T,abs,sign} from './core.js';
export const keys=new Set(),mouse={x:0,y:0,l:false,r:false};export const inp={padErr:false};
export const pads=()=>{try{return[...(navigator.getGamepads?.()||[])].filter(p=>p&&p.connected)}catch{inp.padErr=true;return[]}};
export const NAME={km:{use:'E',light:'F',alt:'V',fire:'Click',seat:'Q',move:'A and D',winch:'R',horn:'H'},ar:{use:'/',light:',',alt:"'",fire:'.',seat:';',move:'Left and right',winch:"'",horn:'.'},pad:{use:'A',light:'B',alt:'X',fire:'RT',seat:'Y',move:'Left stick',winch:'X',horn:'RB'}};
export const nm=(p,k)=>(NAME[p.src]||NAME.pad)[k];
export const none=()=>({mx:0,my:0,lx:0,ly:0,gas:0,fire:false,use:false,light:false,alt:false,seat:false,run:false,horn:false,hand:false,reload:false,winch:false});
export function read(src,d){const k=c=>keys.has(c),r=none();
 if(src==='km'){r.mx=k('KeyD')-k('KeyA');r.my=k('KeyW')-k('KeyS');r.gas=r.my;r.lx=-mouse.x*T.mouse;r.ly=-mouse.y*T.mouse;mouse.x=mouse.y=0;Object.assign(r,{fire:mouse.l,use:k('KeyE'),light:k('KeyF'),alt:mouse.r||k('KeyV'),seat:k('KeyQ'),run:k('ShiftLeft'),horn:k('KeyH'),hand:k('Space'),reload:k('KeyR'),winch:k('KeyR')});return r}
 if(src==='ar'){r.my=k('ArrowUp')-k('ArrowDown');r.gas=r.my;r.mx=k('ArrowRight')-k('ArrowLeft');r.lx=-r.mx*T.turn*.8*d;r.tank=true;Object.assign(r,{fire:k('Period'),use:k('Slash'),light:k('Comma'),alt:k('Quote'),seat:k('Semicolon'),run:k('KeyM'),horn:k('Period'),hand:k('KeyN'),reload:k('KeyL'),winch:k('Quote')});return r}
 const p=pads().find(q=>'p'+q.index===src);if(!p)return r;const z=v=>{v=v||0;const a=abs(v);return a<.16?0:sign(v)*(a-.16)/.84},c=v=>sign(v)*v*v,b=i=>!!p.buttons[i]?.pressed,a=i=>p.buttons[i]?.value||+b(i);
 r.mx=z(p.axes[0]);r.my=-z(p.axes[1]);r.lx=-c(z(p.axes[2]))*T.turn*d;r.ly=-c(z(p.axes[3]))*T.turn*.62*d;r.gas=a(7)-a(6);Object.assign(r,{fire:b(7),use:b(0),light:b(1),alt:b(2),seat:b(3),run:b(6)||b(10),horn:b(5),hand:b(4),reload:b(3),winch:b(2)});return r}
export function rumble(p,ms,s,w=s){const q=pads().find(k=>'p'+k.index===p.src);try{q?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,s),weakMagnitude:Math.min(1,w)})?.catch?.(()=>{})}catch{}}
