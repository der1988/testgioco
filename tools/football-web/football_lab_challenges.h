#ifndef FOOTBALL_LAB_CHALLENGES_H
#define FOOTBALL_LAB_CHALLENGES_H

struct game_state;

enum football_lab_challenge {
    FOOTBALL_LAB_CROSS = 20,
    FOOTBALL_LAB_HOLD = 21,
    FOOTBALL_LAB_FLANK = 22,
    FOOTBALL_LAB_INTERCEPT = 23,
    FOOTBALL_LAB_LAST = 24,
};

void football_lab_challenges_setup(struct game_state *game, int mode, unsigned seed);
/* 0 ongoing, 1 complete, 2 retry. The native match stays the source of truth. */
int football_lab_challenges_result(struct game_state *game);

#endif
