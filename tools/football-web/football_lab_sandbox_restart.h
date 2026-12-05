#ifndef FOOTBALL_LAB_SANDBOX_RESTART_H
#define FOOTBALL_LAB_SANDBOX_RESTART_H

struct game_state;

void lab_sandbox_restart_reset(struct game_state *g);
int lab_sandbox_restart_hold_tick(struct game_state *g);
int lab_sandbox_restart_frame(struct game_state *g,float dt,float x,float y,int buttons);
int lab_sandbox_restart_active(const struct game_state *g);
int lab_sandbox_restart_consumes_fire(const struct game_state *g);
void lab_sandbox_restart_draw(struct game_state *g);

#endif
