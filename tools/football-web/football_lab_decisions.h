#ifndef FOOTBALL_LAB_DECISIONS_H
#define FOOTBALL_LAB_DECISIONS_H
#include "football_lab_tactical.h"

// Match-only decisions use geometry rather than a random roll each frame.
static inline float lab_scan_time(int iq, float pressure_distance) {
    if (pressure_distance < 26) return .22f;
    if (pressure_distance < 64) return .41f;
    return .98f - iq * .0035f;
}
static inline int lab_take_shot(float distance, float lane, float angle,
                               float offset, float pressure, float age) {
    return age >= lab_scan_time(78,pressure) && distance < 225 &&
           lane > 17 && angle < .50f && (offset < .19f || distance < 85);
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
