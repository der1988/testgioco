#ifndef FOOTBALL_LAB_DIRECTION_H
#define FOOTBALL_LAB_DIRECTION_H
#include <math.h>

struct lab_switch_pick {
    float distance2, alignment;
    int band;
};
static inline struct lab_switch_pick lab_switch_score(float dx, float dy, float x, float y) {
    const float d2=dx*dx+dy*dy, a2=x*x+y*y, dot=dx*x+dy*y;
    if(d2<1.f||a2<.04f||dot<=0) return (struct lab_switch_pick){0};
    const float align=dot/sqrtf(d2*a2);
    // Prefer the cone the player actually points at. A wider fallback forgives
    // normal stick inaccuracies without ever wrapping to an unrelated player.
    return (struct lab_switch_pick){d2,align,align>=.97437f?2:align>=.89879f?1:0};
}
static inline int lab_switch_better(struct lab_switch_pick a, struct lab_switch_pick b) {
    return a.band>0&&(a.band>b.band||(a.band==b.band&&
        (a.distance2<b.distance2||(a.distance2==b.distance2&&a.alignment>b.alignment))));
}
#endif
