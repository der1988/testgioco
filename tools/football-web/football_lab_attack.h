#ifndef FOOTBALL_LAB_ATTACK_H
#define FOOTBALL_LAB_ATTACK_H

struct game_state;

/* Zero-based ordering: 5v1, 4v1, 4v2, 3v1, 3v2, 2v2, 1v2.
 * Run setup once for each freshly initialized stock sandbox. */
void football_lab_attack_setup(struct game_state *game, int stage, unsigned seed);

/* 0: play; 1: home goal (advance); 2: retry this stage. */
int football_lab_attack_result(struct game_state *game);

/* Remaining active game seconds, rounded up. */
int football_lab_attack_seconds_remaining(const struct game_state *game);

#endif
