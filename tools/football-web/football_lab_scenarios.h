#ifndef FOOTBALL_LAB_SCENARIOS_H
#define FOOTBALL_LAB_SCENARIOS_H

struct game_state;

enum football_lab_drill {
	FOOTBALL_LAB_SHOOT = 0,
	FOOTBALL_LAB_ONE_TWO = 1,
	FOOTBALL_LAB_RECOVER = 2,
};

enum football_lab_outcome {
	FOOTBALL_LAB_PLAYING = 0,
	FOOTBALL_LAB_SUCCESS = 1,
	FOOTBALL_LAB_MISS = 2,
};

/* Called once per newly initialized GPM_SANDBOX game. */
void football_lab_setup(struct game_state *game, int mode, unsigned seed);

/* Sample once per browser frame. Terminal results stay latched until new setup. */
int football_lab_result(const struct game_state *game);

#endif
