#ifndef FOOTBALL_LAB_BODY_H
#define FOOTBALL_LAB_BODY_H

struct lab_body {
    float wide, tall, mass, turn, radius;
};

static inline float lab_body_level(int value){
    return value < -2 ? -2.f : value > 2 ? 2.f : (float)value;
}

static inline struct lab_body lab_body_profile(int height,int build){
    const float h=lab_body_level(height),b=lab_body_level(build);
    // Independent from technical attributes: reach/width, centre of mass,
    // acceleration/braking, momentum in contacts.
    return (struct lab_body){
        1.f+.118f*b+.020f*h, 1.f+.092f*h+.009f*b,
        1.f+.089f*b+.046f*h, 1.f-.060f*b-.040f*h,
        1.f+.105f*b+.028f*h
    };
}

#endif
