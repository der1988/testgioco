#ifndef FOOTBALL_LAB_SURFACE_H
#define FOOTBALL_LAB_SURFACE_H

#include <math.h>

enum lab_ground { LAB_GROUND_STADIUM, LAB_GROUND_CONCRETE, LAB_GROUND_TURF,
    LAB_GROUND_PARK, LAB_GROUND_MUD };
struct lab_ground_contact {
    float roll, bounce, grip, brake, speed, drift;
};
static inline float lab_ground_mud(float x,float y) {
    // Broad, repeatable bogs near both goal mouths and across midfield.
    const float a=(x-.51f)*(x-.51f)*32.f+(y-.10f)*(y-.10f)*135.f;
    const float b=(x-.50f)*(x-.50f)*36.f+(y-.89f)*(y-.89f)*120.f;
    const float c=(x-.68f)*(x-.68f)*47.f+(y-.51f)*(y-.51f)*26.f;
    const float d=(x-.26f)*(x-.26f)*55.f+(y-.40f)*(y-.40f)*63.f;
    return fmaxf(0.f,1.f-fminf(fminf(a,b),fminf(c,d)));
}
static inline struct lab_ground_contact lab_surface(int ground,float x,float y) {
    switch(ground){
        case LAB_GROUND_CONCRETE:return (struct lab_ground_contact){.48f,.69f,1.14f,1.22f,1.03f,0.f};
        case LAB_GROUND_TURF:return (struct lab_ground_contact){.84f,.47f,1.07f,1.12f,1.f,0.f};
        case LAB_GROUND_PARK:{
            const float meadow=.50f+.25f*sinf(x*17.f+y*11.f)+.17f*sinf(y*31.f-x*12.f);
            return (struct lab_ground_contact){1.07f+meadow*.43f,.43f+meadow*.09f,.95f-meadow*.10f,.94f-meadow*.12f,.99f-meadow*.045f,1.f};
        }
        case LAB_GROUND_MUD:{
            const float mud=lab_ground_mud(x,y);
            return (struct lab_ground_contact){1.33f+mud*1.03f,.32f-mud*.19f,.89f-mud*.28f,.83f-mud*.43f,.95f-mud*.19f,.34f};
        }
        default:return (struct lab_ground_contact){1.f,.50f,1.f,1.f,1.f,0.f};
    }
}
static inline int lab_ground_reflect(float *pos,float *vel,float low,float high,float cr){
    if(*pos<low){*pos=low+fminf(low-*pos,1.5f);if(*vel<0)*vel*=-cr;return 1;}
    if(*pos>high){*pos=high-fminf(*pos-high,1.5f);if(*vel>0)*vel*=-cr;return 1;}
    return 0;
}
static inline int lab_ground_bank(int ground,float xlo,float xhi,float ylo,float yhi,float goal_width,
    float crossbar,float radius,float *x,float *y,float *z,float *vx,float *vy,float *vz){
    int hit=0;
    if(ground==LAB_GROUND_CONCRETE||
       (ground==LAB_GROUND_TURF&&*y<=118.f&&*z>=ylo-radius&&*z<=yhi+radius)){
        hit=lab_ground_reflect(x,vx,xlo+radius,xhi-radius,ground==LAB_GROUND_CONCRETE?.83f:.34f);
        if(hit){
            *vz*=ground==LAB_GROUND_CONCRETE?.92f:.63f;
            if(ground==LAB_GROUND_TURF&&*y>radius+1.f)*vy-=fminf(43.f,14.f+fabsf(*vy)*.17f);
        }
    }
    const float center=(xlo+xhi)*.5f;
    if(ground==LAB_GROUND_CONCRETE&&(fabsf(*x-center)>goal_width*.5f||*y>crossbar+radius)){
        if(lab_ground_reflect(z,vz,ylo+radius,yhi-radius,.83f)){*vx*=.92f;hit=1;}
    }
    return hit;
}

#endif
