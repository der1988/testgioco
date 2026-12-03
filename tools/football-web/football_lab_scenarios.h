#ifndef FOOTBALL_LAB_SCENARIOS_H
#define FOOTBALL_LAB_SCENARIOS_H

struct game_state;

enum football_lab_drill {
	FOOTBALL_LAB_SHOOT = 0,
	FOOTBALL_LAB_ONE_TWO = 1,
	FOOTBALL_LAB_RECOVER = 2,
	FOOTBALL_LAB_TRAINING = 3,
	FOOTBALL_LAB_FORMATION = 4,
};

enum football_lab_outcome {
	FOOTBALL_LAB_PLAYING = 0,
	FOOTBALL_LAB_SUCCESS = 1,
	FOOTBALL_LAB_MISS = 2,
};

/* Called once per newly initialized GPM_SANDBOX game. */
void football_lab_setup(struct game_state *game, int mode, unsigned seed);

/* Free training uses the chosen count and difficulty (0 easy, 1 normal, 2 hard).
 * Formation mode uses up to 5 placements per side. Positions are normalized
 * from the top-left touch line; each bit identifies a supplied player slot. */
void football_lab_free_setup(struct game_state *game, int mode, int home_count, int away_count,
							   int difficulty, const float positions[2][10][2],
							   unsigned home_mask, unsigned away_mask, unsigned seed);

/* Sample once per browser frame. Terminal results stay latched until new setup. */
int football_lab_result(const struct game_state *game);

#endif
