import type { Pixels } from "../pixels";
import type { SkyCamera } from "./flock-sunset";

type Art = Pick<Pixels,"rect">;
type Skimmer = {x:number; z:number; vx:number; vy:number; vz:number};
type Crest={x:number;z:number;age:number;strength:number;side:number};
export function createFlockWake(){
  const crests:Crest[]=[];
  let last=0;
  return {
    step(dt:number, bird:Skimmer, clearance:number){
      last=Math.max(0,last-dt);
      for(let i=crests.length-1;i>=0;i--){
        crests[i].age+=dt;
        if(crests[i].age>=.53)crests.splice(i,1);
      }
      const speed=Math.hypot(bird.vx,bird.vy,bird.vz*.55);
      if(last>0||speed<14||clearance>=14)return;
      const strength=Math.min(1,Math.max(0,(14-clearance)/12)*Math.min(1,speed/44));
      if(strength<.12)return;
      last=.076;
      crests.push({x:bird.x,z:bird.z,age:0,strength,side:Math.sign(bird.vx)||1});
    },
    draw(d:Art,camera:SkyCamera,horizon:number,surfaceAt:(horizon:number,z:number)=>number = h=>h){
      for(const {x,z,age,strength,side} of crests){
        const scale=132/(112+z), surface=surfaceAt(horizon,z);
        const u=age/.53, at=160+(x-camera.x)*scale;
        const row=surface+2+Math.floor(strength*2+u*5);
        const reach=1+u*7*strength;
        const ink=u<.34?"#e9c2a8":u<.68?"#c39b9f":"#ae8393";
        d.rect(at-reach-side*u*3,row,reach*2+1,1,ink);
        if(u>.16)d.rect(at-reach*.7,row+2,reach*1.4+1,1,"#b58ea2");
        // A tiny airborne crest, followed by two surface ripples that fade.
        if(age<.24){
          const rise=Math.sin(age/.24*Math.PI)*(1+strength*3);
          d.rect(at+side*rise*.6,surface+1-rise,1,1,"#f1ceb2");
          if(strength>.55)d.rect(at-side*(1+rise*.6),surface+1-rise*.65,1,1,"#efd1b8");
        }
      }
    },
  };
}
