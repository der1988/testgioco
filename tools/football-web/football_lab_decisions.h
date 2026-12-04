#ifndef FOOTBALL_LAB_DECISIONS_H
#define FOOTBALL_LAB_DECISIONS_H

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
