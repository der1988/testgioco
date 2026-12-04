#ifndef FOOTBALL_LAB_TACTICAL_H
#define FOOTBALL_LAB_TACTICAL_H
#include <math.h>

enum { LAB_SHAPES = 8 };
enum lab_role { LAB_GK, LAB_CB, LAB_FB, LAB_WB, LAB_HOLD, LAB_CM, LAB_AM, LAB_WING, LAB_ST };
struct lab_pos { float x,z; };
struct lab_role_slot { enum lab_role role; float lane; int row,col,count; };
struct lab_shape_context {
    struct lab_pos ball;
    float attacking, front, cover_depth, cover_lane;
    int plan, runner, support, wing_go;
};
static inline float lab_clamp(float x,float lo,float hi){return fminf(hi,fmaxf(lo,x));}
static inline float lab_unit(float x){return lab_clamp(x,0,1);}
static inline float lab_mix(float a,float b,float w){return a+(b-a)*w;}

// Coordinates are canonical: x = team left to right, z = our goal toward their goal.
// Rotating both axes prevents a left-back becoming a right-back after half-time.
static inline struct lab_pos lab_orient(struct lab_pos p,int attack_south){
    return attack_south?(struct lab_pos){1-p.x,p.z}:(struct lab_pos){p.x,1-p.z};
}
static inline struct lab_role_slot lab_role_for(int shape,int slot){
    static const int lines[LAB_SHAPES][4]={{4,4,2,0},{4,3,3,0},{3,5,2,0},{4,2,3,1},
        {3,4,3,0},{4,3,1,2},{3,4,2,1},{3,4,1,2}};
    if(shape<0||shape>=LAB_SHAPES)shape=0;
    if(!slot)return (struct lab_role_slot){LAB_GK,.5f,0,0,1};
    int col=slot-1,row=0,n=lines[shape][0];
    while(col>=n&&row<3){col-=n;n=lines[shape][++row];}
    float lane=(col+1.f)/(n+1.f);
    enum lab_role role=LAB_CM;
    if(row==0){
        role=n==4&&(col==0||col==3)?LAB_FB:LAB_CB;
        if(n==3)lane=.29f+col*.21f;
    }else if((shape==2||shape==4||shape==6||shape==7)&&row==1){
        if(col==0||col==n-1){role=LAB_WB;lane=col==0?.09f:.91f;}
        else if(shape==2&&col==2)role=LAB_HOLD;
    }else if(shape==3){
        if(row==1)role=LAB_HOLD;
        else if(row==2)role=col==1?LAB_AM:LAB_WING;
        else role=LAB_ST;
    }else if(row==3)role=LAB_ST;
    else if(row==2){
        if(shape>=5)role=LAB_AM;
        else role=n==3&&col!=1?LAB_WING:LAB_ST;
    }else if((shape==1||shape==5)&&col==1)role=LAB_HOLD;
    return (struct lab_role_slot){role,lane,row,col,n};
}
static inline struct lab_pos lab_restart_spot(int shape,int slot){
    if(!slot)return (struct lab_pos){.5f,.024f};
    struct lab_role_slot r=lab_role_for(shape,slot);
    return (struct lab_pos){r.lane,.15f+r.row*((shape==3||shape>=5)?.097f:.143f)};
}
static inline struct lab_pos lab_shape_target(struct lab_role_slot p,struct lab_shape_context c){
    const float b=c.ball.z,bx=c.ball.x,a=c.attacking,w=bx-.5f;
    const float line=c.plan==1?.065f:c.plan==2?-.06f:0;
    const float d=lab_clamp(.092f+b*.42f+line*(.8f-.42f*a),.095f,.58f);
    const float compress=c.plan==2?.59f:.76f;
    float x=.5f+(p.lane-.5f)*lab_mix(compress,1.08f,a);
    x+=w*lab_mix(.30f,.14f,a);
    float z=d;
    switch(p.role){
    case LAB_GK:
        return (struct lab_pos){.5f,.024f};
    case LAB_CB:
        // Control central space, balancing ball-side marking with cover behind.
        z=d+p.row*.022f+(p.col%2==0?-.009f:.009f);
        if(c.cover_depth>=0){
            x=lab_mix(x,lab_clamp(c.cover_lane,.25f,.75f),.30f*(1-a));
            z=lab_mix(z,fminf(d+.055f,c.cover_depth-.041f),.54f*(1-a));
        }
        z=fminf(z,b+.055f);
        break;
    case LAB_FB:
    case LAB_WB:{
        const float side=p.lane<.5f?-1:1;
        const float depth=p.role==LAB_WB?.134f:.102f;
        x=lab_mix(x,.5f+side*(p.role==LAB_WB?.40f:.37f),a*.82f);
        z=d+.023f+depth*a*(c.wing_go?1:.27f)+line*.22f;
        if(c.cover_depth>=0&&!c.wing_go)
            z=lab_mix(z,fminf(d+.065f,c.cover_depth-.038f),.52f*(1-a));
        break;
    }
    case LAB_HOLD:
        z=d+.104f+line*.11f;
        if(c.support){
            z=lab_mix(z,lab_clamp(b-.115f,d+.075f,.70f),a*.61f);
            x=lab_mix(x,bx,.24f*a);
        }
        break;
    case LAB_CM:
    case LAB_AM:{
        const float advanced=p.role==LAB_AM?.072f:0;
        z=d+.145f+advanced+line*.31f;
        if(c.support){
            // Short diagonal outlet. The other midfielders stay staggered.
            const float side=p.lane<bx?-1:1;
            x=lab_mix(x,lab_clamp(bx+side*.155f,.10f,.90f),a*.58f);
            z=lab_mix(z,lab_clamp(b+(b<.48f?.069f:-.074f),d+.09f,.83f),a*.72f);
        }else z+=a*.050f+(p.col%2?.021f:0);
        break;
    }
    case LAB_WING:
    case LAB_ST:{
        const int wide=p.role==LAB_WING;
        const float side=p.lane<.5f?-1:1;
        z=d+(wide?.218f:.254f)+line*.56f+a*.07f;
        if(wide)x=lab_mix(x,.5f+side*(c.runner?.28f:.41f),a*.80f);
        if(c.runner){
            const float into_space=lab_clamp(fmaxf(b+.16f,c.front+.075f),.47f,.92f);
            z=lab_mix(z,into_space,a*.95f);
            if(!wide)x=lab_mix(x,.5f+side*.17f,.29f*a);
        }else{
            // The partner checks short, or stays wide if a forward is already attacking the gap.
            z=lab_mix(z,lab_clamp(b+.103f,d+.17f,.79f),a*.67f);
            if(!wide)x=lab_mix(x,bx,.19f*a);
        }
        break;
    }}
    return (struct lab_pos){lab_clamp(x,.067f,.933f),lab_clamp(z,.058f,.943f)};
}
#endif
