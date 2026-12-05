#ifndef FOOTBALL_LAB_MASTER_TACTICS_H
#define FOOTBALL_LAB_MASTER_TACTICS_H
#include "football_lab_tactical.h"
#include "football_lab_cards.h"

enum lab_master_style { ML_BALANCED,ML_COUNTER,ML_GEGEN,ML_TIKI,ML_COMPACT,ML_STYLE_COUNT };
struct lab_master_plan { int style,line,intent; };
static inline struct lab_master_plan lab_master_plan(int style,int line,int intent){
    return (struct lab_master_plan){
        style>=0&&style<ML_STYLE_COUNT?style:ML_BALANCED,
        line>=-1&&line<=1?line:0,intent>=-1&&intent<=1?intent:0};
}
static inline struct lab_style_profile lab_master_identity(struct lab_master_plan p){
    static const struct lab_style_profile styles[ML_STYLE_COUNT]={
        [ML_BALANCED]={.012f,.02f,.22f,.53f,.52f,1.00f,.50f,238,1.f,1.f,.10f},
        [ML_COUNTER] ={-.025f,.14f,.22f,.32f,1.f,.81f,.35f,313,1.45f,.85f,.25f},
        [ML_GEGEN]   ={.043f,-.09f,.43f,.62f,.72f,1.36f,1.f,222,1.15f,.81f,.11f},
        [ML_TIKI]    ={.014f,-.03f,.20f,1.f,.25f,1.06f,.65f,153,.40f,1.13f,.02f},
        [ML_COMPACT] ={-.042f,-.26f,-.54f,.43f,.31f,.70f,.20f,213,.74f,1.20f,.02f}
    };
    struct lab_style_profile id=styles[p.style];
    id.block+=.079f*p.line;
    id.overlap+=.24f*p.intent;
    id.runs=lab_clamp(id.runs+.14f*p.intent,.12f,1.12f);
    id.press+=.10f*p.intent;
    return id;
}
static inline struct lab_pos lab_master_shape(struct lab_master_plan plan,struct lab_role_slot role,
    struct lab_shape_context c,struct lab_pos target,unsigned cards,float pace,float technique,float reading){
    const enum lab_role r=role.role;
    if(r==LAB_GK)return target;
    const int back=r==LAB_CB||r==LAB_FB||r==LAB_WB;
    const int middle=r==LAB_HOLD||r==LAB_CM||r==LAB_AM;
    const int forward=r==LAB_WING||r==LAB_ST;
    const float a=lab_unit(c.attacking), b=c.ball.z, bx=c.ball.x;
    const float recover=1-a;
    const float reader=(cards&LAB_CARD_ANTICIPATE)?.023f:0;
    const float run=(cards&LAB_CARD_RUN)?.076f:.017f;
    const float skill=lab_unit((technique-43.f)/55.f), tactical=lab_unit((reading-43.f)/56.f);
    const float speed=.67f+.33f*lab_unit((pace-49.f)/50.f);
    if(back){
        // The defensive height remains an independent anchor even with a
        // low block or marking duties, and never opens a goal-side marking lane.
        target.z+=plan.line*(.039f+.019f*recover);
        if(c.cover_depth>=0&&recover>.38f)
            target.z=fminf(target.z, c.cover_depth-(.021f+reader*.55f)*recover+.06f*(1-recover));
    }
    const float commit=plan.intent;
    target.z+=commit*(back?.017f:middle?.036f:.050f)*(.64f+.36f*a);
    if(plan.style==ML_COMPACT){
        target.x=lab_mix(target.x,.5f,.22f*recover+.08f*a);
        target.z-=recover*(back?.014f:middle?.034f:.045f);
        if(middle&&c.support)target.z=lab_mix(target.z,b-.08f,.50f*a);
    }
    if(middle&&c.support){
        const float side=c.support_side!=0?c.support_side:role.lane<bx?-1.f:1.f;
        const float gap=plan.style==ML_TIKI?.093f:plan.style==ML_COUNTER?.20f:.146f;
        const float play=(cards&LAB_CARD_PLAYMAKER)?(.12f+.09f*skill):0;
        const float step=(plan.style==ML_TIKI?.68f:plan.style==ML_COUNTER?.17f:.34f)+play;
        const float depth=c.support==2?(plan.style==ML_COUNTER?.12f:.051f):-.062f;
        target.x=lab_mix(target.x,bx+side*gap,a*step);
        target.z=lab_mix(target.z,b+depth+(.022f*commit),a*step*.86f);
    }
    if(plan.style==ML_GEGEN&&recover>.32f&&!back){
        const float pressure=(.08f+.10f*tactical)*recover;
        target.x=lab_mix(target.x,bx,pressure);
        target.z=lab_mix(target.z,b-.065f,pressure);
    }
    if(forward&&!c.false_nine){
        const float impulse=c.transition*(plan.style==ML_COUNTER?.119f:plan.style==ML_GEGEN?.053f:.025f);
        // The system creates lanes according to the formation, but players
        // with a forward-run card and the legs for it are more daring.
        target.z+=(c.runner?impulse+run:impulse*.39f+run*.26f)*a*speed*(.82f+.18f*commit);
        if(plan.style==ML_TIKI){
            // Even the wide outlet keeps a playable connection through
            // midfield instead of sprinting to the last line too early.
            if(c.runner)target.z=lab_mix(target.z,fminf(target.z,b+.204f+run*.48f),a*.87f);
            else target.z=lab_mix(target.z,b+.087f,a*.22f);
        }
        if(plan.intent<0&&a<.68f)target.z=lab_mix(target.z,b-.035f,(1-a)*.21f);
    }
    if((cards&LAB_CARD_HOLD)&&!back&&a>.50f&&!c.runner)
        target.z=lab_mix(target.z,b+.064f,.14f*a);
    return (struct lab_pos){lab_clamp(target.x,.067f,.933f),lab_clamp(target.z,.065f,.945f)};
}
static inline float lab_master_press_range(struct lab_master_plan p,int back,float ball_depth,float since_lost,unsigned cards){
    const float style[]={75.f,53.f,143.f,91.f,37.f};
    if(p.style==ML_COMPACT&&ball_depth>.44f)return 0;
    if(p.style==ML_COUNTER&&ball_depth>.59f)return 0;
    const float immediate=since_lost>=0&&since_lost<3.2f?1.f-since_lost/3.2f:0;
    if(p.style!=ML_GEGEN&&p.intent<0&&ball_depth>.45f)return 0;
    if(back&&ball_depth>.38f+p.line*.065f)return 0;
    const float anticipation=(cards&LAB_CARD_ANTICIPATE)?12.f:0;
    return (style[p.style]+p.intent*15.f+p.line*9.f+anticipation+
       immediate*(p.style==ML_GEGEN?75.f:p.style==ML_TIKI?24.f:8.f))*(back?.76f:1.f);
}
#endif
