#ifndef FOOTBALL_LAB_TACTICAL_H
#define FOOTBALL_LAB_TACTICAL_H
#include <math.h>

enum { LAB_SHAPES = 8 };
enum lab_style { LAB_SACCHI, LAB_CHIVU, LAB_ZACCHERONI, LAB_AMORIM, LAB_TIKI,
    LAB_MOURINHO, LAB_ZIDANE, LAB_ALLEGRI, LAB_BIANCHI, LAB_CAPELLO, LAB_STYLE_COUNT };
struct lab_style_profile {
    float block, width, overlap, triangles, runs, press, search, range, vertical, patience, channel;
};
// Unitless football preferences, not player attributes. Positive block raises the
// defensive line; width and overlap govern the flanks, triangles governs local support.
static inline struct lab_style_profile lab_style_profile(int style) {
    static const struct lab_style_profile profiles[LAB_STYLE_COUNT] = {
        [LAB_SACCHI]     ={ .074f,-.08f, .14f,.38f,.58f,1.30f,.84f,244,1.03f,1.04f,.04f},
        [LAB_CHIVU]      ={ .015f, .18f, .49f,.40f,.60f,1.04f,.65f,269,1.02f, .98f,.15f},
        [LAB_ZACCHERONI] ={ .035f, .24f, .67f,.23f,.69f,1.10f,.55f,283,1.25f, .82f,.25f},
        [LAB_AMORIM]     ={ .007f,-.12f, .38f,.55f,.49f,1.04f,.59f,230, .87f,1.14f,.03f},
        [LAB_TIKI]       ={ .063f, .07f, .28f,1.0f,.26f,1.26f,1.0f, 142, .22f, .72f,.06f},
        [LAB_MOURINHO]   ={-.105f,-.30f,-.44f,.13f,.96f, .67f,.15f,320,1.43f,1.17f,.17f},
        [LAB_ZIDANE]     ={ .000f, .18f, .34f,.28f,.94f,1.01f,.43f,320,1.45f, .88f,.30f},
        [LAB_ALLEGRI]    ={-.048f,-.13f,-.06f,.27f,.74f, .88f,.30f,285,1.24f,1.27f,.00f},
        [LAB_BIANCHI]    ={-.028f,-.10f, .04f,.69f,.58f, .93f,.35f,228, .86f,1.03f,-.10f},
        [LAB_CAPELLO]    ={-.045f, .13f, .32f,.39f,.79f, .84f,.30f,262,1.15f,1.14f,.03f},
    };
    return profiles[style>=0&&style<LAB_STYLE_COUNT?style:LAB_CHIVU];
}
static inline float lab_level_press(int difficulty){
    return difficulty==0?.79f:difficulty==2?1.19f:1.f;
}
enum lab_role { LAB_GK, LAB_CB, LAB_FB, LAB_WB, LAB_HOLD, LAB_CM, LAB_AM, LAB_WING, LAB_ST };
struct lab_pos { float x,z; };
struct lab_role_slot { enum lab_role role; float lane; int row,col,count; };
struct lab_shape_context {
    struct lab_pos ball;
    float attacking, front, cover_depth, cover_lane;
    int plan, runner, support, wing_go;
    const struct lab_style_profile *identity;
    float transition, support_side;
    int false_nine;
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
    const struct lab_style_profile neutral={0};
    const struct lab_style_profile *id=c.identity?c.identity:&neutral;
    const float line=(c.plan==1?.065f:c.plan==2?-.06f:0) + id->block;
    const float d=lab_clamp(.092f+b*.42f+line*(.8f-.42f*a),.072f,.58f);
    const float compress=(c.plan==2?.59f:.76f)+id->width*.62f;
    float x=.5f+(p.lane-.5f)*lab_mix(compress,1.08f+id->width,a);
    x+=w*lab_mix(.30f+.10f*id->search,.14f,a);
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
        const float depth=(p.role==LAB_WB?.134f:.102f)*(1+id->overlap);
        x=lab_mix(x,.5f+side*((p.role==LAB_WB?.40f:.37f)+id->width*.15f),a*.82f);
        z=d+.023f+depth*a*(c.wing_go?1:.31f+id->overlap*.24f)+line*.22f;
        if(c.cover_depth>=0&&!c.wing_go)
            z=lab_mix(z,fminf(d+.065f,c.cover_depth-.038f),.52f*(1-a));
        break;
    }
    case LAB_HOLD:
        z=d+.104f+line*.11f;
        if(c.support){
            z=lab_mix(z,lab_clamp(b-.115f+id->triangles*.045f,d+.075f,.70f),a*.61f);
            x=lab_mix(x,bx,.24f*a);
        }
        break;
    case LAB_CM:
    case LAB_AM:{
        const float advanced=p.role==LAB_AM?.072f:0;
        z=d+.145f+advanced+line*.31f;
        if(c.support){
            // Short diagonal outlet. The other midfielders stay staggered.
            const float side=c.support_side!=0?c.support_side:(p.lane<bx?-1:1);
            const float gap=.155f-.062f*id->triangles;
            const float depth=c.support==2?.074f:(b<.48f?.069f:-.074f);
            x=lab_mix(x,lab_clamp(bx+side*gap,.10f,.90f),a*(.58f+.23f*id->triangles));
            z=lab_mix(z,lab_clamp(b+depth,d+.077f,.85f),a*(.72f+.19f*id->triangles));
        }else z+=a*.050f+(p.col%2?.021f:0);
        break;
    }
    case LAB_WING:
    case LAB_ST:{
        const int wide=p.role==LAB_WING;
        const float side=p.lane<.5f?-1:1;
        z=d+(wide?.218f:.254f)+line*.56f+a*.07f-(1-a)*.05f*fmaxf(0,-id->block/.105f);
        if(wide)x=lab_mix(x,.5f+side*(c.runner?.28f+id->width*.16f:.41f+id->width*.05f),a*.80f);
        if(c.false_nine){
            z=lab_mix(z,lab_clamp(b+.055f,d+.142f,.81f),a*.87f);
            x=lab_mix(x,bx,a*.30f);
        }else if(c.runner){
            const float into_space=lab_clamp(fmaxf(b+.16f+id->runs*c.transition*.087f,c.front+.075f),.47f,.94f);
            z=lab_mix(z,into_space,lab_unit(a*.95f+id->runs*c.transition*.35f));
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
