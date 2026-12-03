#ifndef FOOTBALL_LAB_SETPIECES_H
#define FOOTBALL_LAB_SETPIECES_H

struct game_state;

enum football_lab_setpiece {
	FOOTBALL_LAB_FK_POWER = 10,
	FOOTBALL_LAB_FK_CURVE,
	FOOTBALL_LAB_FK_DIP,
	FOOTBALL_LAB_FK_GROUND,
	FOOTBALL_LAB_FK_RUNUP,
};

void football_lab_setpieces_setup(struct game_state *game, int mode, unsigned seed);
int football_lab_setpieces_tick(struct game_state *game, float dt, float mx, float my,
							   float rx, float ry, float lt, float rt, int buttons);
int football_lab_setpieces_result(struct game_state *game);
float football_lab_setpieces_meter_value(void);

#endif
