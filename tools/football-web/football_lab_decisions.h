#ifndef FOOTBALL_LAB_DECISIONS_H
#define FOOTBALL_LAB_DECISIONS_H
#include "football_lab_tactical.h"

// Match-only decisions use geometry rather than a random roll each frame.
static inline float lab_scan_time(int iq, float pressure_distance) {
    if (pressure_distance < 26) return .22f;
    if (pressure_distance < 64) return .41f;
    return .98f - iq * .0035f;
}
static inline float lab_style_scan(struct lab_style_profile identity,int difficulty,int iq,
                                   float pressure,float transition){
    const float reaction=difficulty==0?1.31f:difficulty==2?.83f:1.f;
    const float attack=1-identity.runs*.43f*transition;
    return fmaxf(.14f,lab_scan_time(iq,pressure)*identity.patience*reaction*attack);
}
static inline float lab_style_pass_rating(struct lab_style_profile identity,int difficulty,
    float lane,float open,float advance,float displacement,float distance,int support,
    float pressure,float transition,int playmaker){
    const float choice=difficulty==0?.88f:difficulty==2?1.09f:1.f;
    const float forward=(pressure<55?66:132)*identity.vertical*(1+.36f*identity.runs*transition);
    const float quick_combination=identity.triangles*(26-distance*.24f);
    return choice*(lane*.59f+open*.52f)+advance*forward+displacement*(27+identity.channel*95)-
        distance*.074f+support*(7+11*identity.triangles)+quick_combination+playmaker*(identity.channel<0?14:0);
}
// Styles decide how to progress, not whether to attack. Shot range comes
// from the actual player; the long-shot card extends it instead of gating it.
static inline float lab_attacking_range(struct lab_style_profile identity,int shot,int technique,
                                       int long_shot,int local,int difficulty){
    const float range=155.f+1.85f*(shot-45)+.30f*(technique-70)+15.f*identity.vertical+
        (long_shot?66.f:0.f);
    return range*(local?.76f:1.f)*(difficulty==0?.93f:difficulty==2?1.06f:1.f);
}
static inline int lab_attacking_shot(float distance,float range,float lane,float facing,
                                    float offset,float pressure,float age,float scan,float stamina){
    const float stretch=lab_unit(distance/range);
    return distance<range&&age>=scan*(distance<90?.79f:stretch>.78f?1.13f:1.f)&&
           stamina>.19f&&lane>12.f+14.f*stretch&&pressure>(distance<90?16.f:24.f)&&
           facing<.87f-.25f*stretch&&offset<(distance<93?.40f:.28f-.08f*stretch);
}
static inline int lab_attacking_retreat(float advance,float pressure,float carry_room,
                                       float receiver_room,float switch_width){
    if(advance>=-.035f)return 1;
    // Prefer a shield or short exit pass only when direct progress is shut.
    return pressure<56.f&&carry_room<34.f&&receiver_room>pressure+14.f&&
           (advance>-.17f||switch_width>.24f);
}
static inline float lab_attacking_pass_utility(float advance,float displacement,float age,
    float pressure,float carry_room,struct lab_style_profile identity){
    const float gain=fmaxf(0,advance)*(158+84*identity.vertical);
    const float risk=advance<-.035f?41.f-17.f*identity.triangles:0;
    const float switch_gain=advance>-.045f&&displacement>.20f?(12+identity.triangles*8)*displacement:0;
    const float impatience=age>1.8f&&carry_room<35.f?7.f:0.f;
    return gain-risk+switch_gain+impatience+(pressure<37.f?8.f:0.f);
}
static inline int lab_illegal_contact(int defense, int slide, int played_ball,
                                      float rear, float impact, float miss) {
    // A ball-first challenge earns substantial credit, but still can't excuse
    // a high-speed slide from behind. A marginal standing brush can go either
    // way depending on how much control the defender has.
    const float severity = (slide ? .60f : .38f) +
        .27f*rear + .24f*impact + .17f*miss - (played_ball ? .46f : 0);
    return severity >= .43f + defense*.0028f;
}
#endif
