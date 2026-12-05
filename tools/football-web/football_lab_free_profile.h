#ifndef FOOTBALL_LAB_FREE_PROFILE_H
#define FOOTBALL_LAB_FREE_PROFILE_H

#include <math.h>

#define LAB_FREE_SHOT_CHARGE_TIME 1.06f
static inline float lab_free_unit(float value) {
    return isfinite(value)?fminf(1.f,fmaxf(0.f,value)):0.f;
}
static inline float lab_free_charge(float hold) {
    const float u=lab_free_unit(hold/LAB_FREE_SHOT_CHARGE_TIME);
    return u*(1.12f-.12f*u);
}
static inline float lab_free_loft(float power) {
    const float u=lab_free_unit(power);
    // Flat shots can travel under the wall. The upper end intentionally
    // overshoots, rather than always putting maximum charge on target.
    if(u<.28f)return 3.f+12.f*u/.28f;
    if(u<.60f)return 15.f+70.f*(u-.28f)/.32f;
    if(u<.80f)return 85.f+45.f*(u-.60f)/.20f;
    return 130.f+74.f*(u-.80f)/.20f;
}
#endif
