#ifndef FOOTBALL_LAB_GIVE_GO_H
#define FOOTBALL_LAB_GIVE_GO_H
#include "game.h"

void football_lab_give_go_reset(struct game_state *game);
b32 football_lab_give_go_request(struct game_state *game, struct entity *player,
                                struct game_controller *controller, v2 aim);
b32 football_lab_give_go_guards_switch(struct game_state *game, const struct human_player *human,
                                      const struct game_controller_state *input);
void football_lab_give_go_begin_tick(void);
void football_lab_give_go_passed(struct game_state *game, struct entity *passer,
                                struct entity *receiver);
void football_lab_give_go_run(struct game_state *game);
#endif
