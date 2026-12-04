#ifndef FOOTBALL_LAB_CARDS_H
#define FOOTBALL_LAB_CARDS_H
#include "football_lab_tactical.h"

enum lab_skill_card {
    LAB_CARD_DRIBBLE=1, LAB_CARD_LONG_SHOT=2, LAB_CARD_ANTICIPATE=4,
    LAB_CARD_PLAYMAKER=8, LAB_CARD_RUN=16, LAB_CARD_HOLD=32, LAB_CARD_REFLEX=64
};
#define LAB_CARD_ALL 127u

static inline float lab_card_long_force(unsigned cards,float distance){
    return cards&LAB_CARD_LONG_SHOT ? 1.f+.14f*lab_unit((distance-190.f)/115.f):1.f;
}
static inline int lab_card_long_chance(unsigned cards,float distance,float lane,float angle,
                                       float offset,float pressure,float age,float scan,float stamina){
    return (cards&LAB_CARD_LONG_SHOT)&&distance>=225&&distance<=370&&lane>24&&angle<.53f&&
           offset<.195f&&pressure>30&&age>=fmaxf(.40f,scan*.93f)&&stamina>.27f;
}
static inline int lab_card_dribble_chance(unsigned cards,float age,float pressure,float room,float stamina){
    return (cards&LAB_CARD_DRIBBLE)&&age>=.18f&&age<1.78f&&pressure>22&&pressure<111&&room>18&&stamina>.29f;
}
static inline float lab_card_running_touch(unsigned cards){
    return cards&LAB_CARD_DRIBBLE?.82f:1.f;
}
static inline float lab_card_pass_lift(unsigned cards){
    return cards&LAB_CARD_PLAYMAKER?.83f:1.f;
}
static inline float lab_card_def_reaction(unsigned cards){
    return cards&LAB_CARD_ANTICIPATE?.88f:1.f;
}
static inline float lab_card_gk_reaction(unsigned cards){
    return cards&LAB_CARD_REFLEX?.80f:1.f;
}
static inline float lab_card_shield(unsigned cards,int on_ball){
    return on_ball&&(cards&LAB_CARD_HOLD)?1.10f:1.f;
}

#endif
