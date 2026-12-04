#ifndef FOOTBALL_LAB_BODY_H
#define FOOTBALL_LAB_BODY_H

struct lab_body {
    float wide, tall, mass, turn, radius;
};

static inline float lab_body_level(int value){
    return value < 0 ? -1.f : value > 0 ? 1.f : 0.f;
}

static inline struct lab_body lab_body_profile(int height,int build){
    const float h=lab_body_level(height),b=lab_body_level(build);
    // Independent from technical attributes: reach/width, centre of mass,
    // acceleration/braking, momentum in contacts.
    return (struct lab_body){
        1.f+.054f*b+.006f*h, 1.f+.050f*h+.004f*b,
        1.f+.038f*b+.016f*h, 1.f-.026f*b-.012f*h,
        1.f+.034f*b+.009f*h
    };
}

#endif
