#ifndef FOOTBALL_LAB_FIVE_H
#define FOOTBALL_LAB_FIVE_H

#include "football_lab_tactical.h"

enum lab_five_shape { LAB_FIVE_DIAMOND, LAB_FIVE_BOX, LAB_FIVE_PIVOT, LAB_FIVE_ROTATION, LAB_FIVE_TWO_UP,
    LAB_FIVE_SHAPES };
enum lab_five_plan { LAB_FIVE_BALANCED, LAB_FIVE_HIGH, LAB_FIVE_LOW };

static inline int lab_five_shape(int n) { return n>=0&&n<LAB_FIVE_SHAPES?n:LAB_FIVE_DIAMOND; }

static inline struct lab_role_slot lab_five_role(int shape,int slot){
    static const struct lab_role_slot roles[LAB_FIVE_SHAPES][5]={
      [LAB_FIVE_DIAMOND]={{LAB_GK,.5f,0,0,1},{LAB_HOLD,.5f,0,0,1},{LAB_CM,.24f,1,0,2},
        {LAB_CM,.76f,1,1,2},{LAB_ST,.5f,2,0,1}},
      [LAB_FIVE_BOX]={{LAB_GK,.5f,0,0,1},{LAB_CB,.26f,0,0,2},{LAB_CB,.74f,0,1,2},
        {LAB_ST,.27f,1,0,2},{LAB_ST,.73f,1,1,2}},
      [LAB_FIVE_PIVOT]={{LAB_GK,.5f,0,0,1},{LAB_CM,.23f,0,0,3},{LAB_HOLD,.50f,0,1,3},
        {LAB_CM,.77f,0,2,3},{LAB_ST,.5f,1,0,1}},
      [LAB_FIVE_ROTATION]={{LAB_GK,.5f,0,0,1},{LAB_CM,.28f,0,0,2},{LAB_CM,.72f,0,1,2},
        {LAB_CM,.28f,1,0,2},{LAB_CM,.72f,1,1,2}},
      [LAB_FIVE_TWO_UP]={{LAB_GK,.5f,0,0,1},{LAB_CB,.5f,0,0,1},{LAB_CM,.5f,1,0,1},
        {LAB_ST,.28f,2,0,2},{LAB_ST,.72f,2,1,2}},
    };
    return roles[lab_five_shape(shape)][slot>=0&&slot<5?slot:0];
}

static inline struct lab_pos lab_five_start(int shape,int i){
    const struct lab_role_slot role=lab_five_role(shape,i);
    if(!i)return (struct lab_pos){.5f,.028f};
    const float z=shape==LAB_FIVE_TWO_UP?.164f+role.row*.137f:
        shape==LAB_FIVE_DIAMOND?.165f+role.row*.145f:
        (shape==LAB_FIVE_PIVOT&&i!=4?.19f+(i==2?-.032f:.030f):
            .175f+role.row*.261f);
    const float stagger=shape==LAB_FIVE_ROTATION?(i==2||i==4?.043f:-.018f):0.f;
    return (struct lab_pos){role.lane,z+stagger};
}

static inline int lab_five_cpu_plan(int style){
    if(style==LAB_SACCHI||style==LAB_TIKI)return LAB_FIVE_HIGH;
    if(style==LAB_MOURINHO||style==LAB_ALLEGRI)return LAB_FIVE_LOW;
    return LAB_FIVE_BALANCED;
}

static inline struct lab_style_profile lab_five_identity(int style,int shape){
    struct lab_style_profile p=lab_style_profile(style);
    // Futsal passing distances and support angles take precedence over the
    // eleven-a-side national tendencies, which still differentiate the teams.
    p.range=lab_clamp(p.range*.70f,128.f,222.f);
    p.triangles=fmaxf(p.triangles,shape==LAB_FIVE_ROTATION?.87f:.58f);
    p.patience*=.87f;
    if(shape==LAB_FIVE_PIVOT){p.range+=17.f;p.vertical+=.22f;p.runs=fmaxf(.61f,p.runs);}
    if(shape==LAB_FIVE_BOX||shape==LAB_FIVE_TWO_UP){p.vertical+=.12f;p.width+=.055f;}
    if(shape==LAB_FIVE_ROTATION){p.range-=8.f;p.vertical*=.70f;p.runs*=.87f;}
    return p;
}

struct lab_five_context {
    struct lab_pos ball;
    float attacking, counter, rotation, width, cover_depth, cover_lane;
    int plan, support; // Two diagonal outlets, one on either side of the carrier.
};

static inline struct lab_pos lab_five_target(int shape,int i,struct lab_five_context c){
    static const float d[LAB_FIVE_SHAPES][4]={
        {.000f,.126f,.126f,.252f}, {.000f,.000f,.202f,.202f},
        {.064f,.000f,.064f,.285f}, {.000f,.043f,.175f,.218f},
        {.000f,.117f,.228f,.242f}
    };
    static const float a[LAB_FIVE_SHAPES][4]={
        {-.152f,.052f,.052f,.273f}, {-.112f,-.112f,.208f,.208f},
        {-.090f,-.160f,-.090f,.290f}, {-.105f,-.105f,.141f,.141f},
        {-.167f,-.032f,.230f,.264f}
    };
    shape=lab_five_shape(shape);
    if(i<1||i>4)return lab_five_start(shape,0);
    const struct lab_role_slot role=lab_five_role(shape,i);
    const float bx=c.ball.x,bz=c.ball.z,w=bx-.5f;
    const float tilt=c.plan==LAB_FIVE_HIGH?.087f:c.plan==LAB_FIVE_LOW?-.078f:0;
    const float base=lab_clamp(.055f+.43f*bz+tilt,.050f,.520f);
    const float compact=c.plan==LAB_FIVE_LOW?.54f:c.plan==LAB_FIVE_HIGH?.74f:.69f;
    float dx=.5f+(role.lane-.5f)*compact + w*.34f;
    float dz=base+d[shape][i-1];
    if(c.cover_depth>=0.f){
        dx=lab_mix(dx,c.cover_lane,.27f);
        dz=lab_mix(dz,fmaxf(.067f,c.cover_depth-.041f),.30f);
    }
    const float width=lab_clamp(1.09f+c.width*.38f,.94f,1.22f);
    float ax=.5f+(role.lane-.5f)*width+w*.16f;
    const float carry=lab_clamp(bz,.23f,.815f);
    float az=carry+a[shape][i-1]+c.counter*(role.role==LAB_ST?.062f:.025f);
    if(shape==LAB_FIVE_ROTATION){
        // No designated pivot: the four outfield players pass through the
        // width and deep support lanes as the possession develops.
        const float corners[4]={-2.35619f,-.785398f,2.35619f,.785398f};
        const float angle=corners[i-1]+c.rotation;
        ax=.5f+.31f*width*sinf(angle)+w*.14f;
        az=carry+.176f*cosf(angle);
    }
    if(c.support && !(shape==LAB_FIVE_PIVOT&&i==4)){
        const float side=c.support==1?-1.f:1.f;
        const float outlet=lab_clamp(bx+side*.238f,.088f,.912f);
        const int front_pair=shape==LAB_FIVE_TWO_UP&&role.role==LAB_ST;
        ax=lab_mix(ax,outlet,shape==LAB_FIVE_ROTATION?.29f:front_pair?.31f:.56f);
        // Keep at least one backward outlet to recycle while the opposite
        // teammate offers a short forward or square pass.
        az=lab_mix(az,bz+(c.support==1?-.083f:.065f),shape==LAB_FIVE_ROTATION?.28f:front_pair?.24f:.56f);
    }
    return (struct lab_pos){lab_clamp(lab_mix(dx,ax,c.attacking),.075f,.925f),
        lab_clamp(lab_mix(dz,az,c.attacking),.053f,.926f)};
}

static inline int lab_five_press(int plan,float depth,float distance,float lost,
    float identity_press,int anticipation,int difficulty,int has_cover){
    // One ball-side presser; the remaining three preserve the block. The
    // deep plan only jumps when the carrier approaches the defending half.
    float limit=plan==LAB_FIVE_HIGH?168.f:plan==LAB_FIVE_LOW?97.f:126.f;
    if(plan==LAB_FIVE_LOW && depth>.55f && distance>31.f)return 0;
    if(plan==LAB_FIVE_HIGH && has_cover && lost>=0 && lost<2.1f)
        limit+=48.f*(1.f-lost/2.1f);
    if(!has_cover)limit*=.66f;
    if(anticipation&&depth<.38f)limit+=13.f;
    return distance<limit*(.83f+.17f*identity_press)*lab_level_press(difficulty);
}
#endif
