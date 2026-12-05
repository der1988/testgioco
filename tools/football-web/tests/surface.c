#include "../football_lab_surface.h"
#include <assert.h>

int main(void){
    const struct lab_ground_contact concrete=lab_surface(LAB_GROUND_CONCRETE,.68f,.51f);
    const struct lab_ground_contact turf=lab_surface(LAB_GROUND_TURF,.68f,.51f);
    const struct lab_ground_contact park=lab_surface(LAB_GROUND_PARK,.68f,.51f);
    const struct lab_ground_contact mud=lab_surface(LAB_GROUND_MUD,.68f,.51f);
    assert(concrete.roll<turf.roll&&turf.roll<park.roll&&park.roll<mud.roll);
    assert(concrete.bounce>.60f&&mud.bounce<.16f);
    assert(concrete.grip>turf.grip&&turf.grip>park.grip&&park.grip>mud.grip);
    assert(lab_surface(LAB_GROUND_MUD,.02f,.25f).brake>mud.brake+.35f);
    assert(fabsf(lab_surface(LAB_GROUND_PARK,.34f,.45f).roll-park.roll)>.05f);

    float x=26,y=4,z=212,vx=-75,vy=0,vz=20;
    assert(lab_ground_bank(LAB_GROUND_CONCRETE,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));
    assert(x>33&&vx>61&&vz<20);
    x=26;y=17;vx=-75;vy=3;vz=20;
    assert(lab_ground_bank(LAB_GROUND_TURF,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));
    assert(x>33&&vx>24&&vx<30&&vy<0&&vz<15);
    x=26;y=140;vx=-75;
    assert(!lab_ground_bank(LAB_GROUND_TURF,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));
    assert(x==26&&vx==-75);
    for(int mode=LAB_GROUND_PARK;mode<=LAB_GROUND_MUD;mode++)
        assert(!lab_ground_bank(mode,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));

    // The exact same run past a goal line may be a goal or bank shot.
    x=288;y=4;z=109;vz=-100;
    assert(!lab_ground_bank(LAB_GROUND_CONCRETE,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));
    assert(z==109&&vz==-100);
    x=370;z=109;vz=-100;
    assert(lab_ground_bank(LAB_GROUND_CONCRETE,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));
    assert(z>=113&&vz>80);
    x=288;y=40;z=109;vz=-100;
    assert(lab_ground_bank(LAB_GROUND_CONCRETE,30,550,110,850,100,24,3,&x,&y,&z,&vx,&vy,&vz));
    assert(z>=113&&vz>80);
    return 0;
}
