#ifndef FOOTBALL_LAB_REPLAY_H
#define FOOTBALL_LAB_REPLAY_H

struct game_state;
void football_lab_replay_reset(struct game_state *g);
void football_lab_replay_capture_tick(struct game_state *g);
void football_lab_replay_goal(struct game_state *g);
void football_lab_replay_branch(struct game_state *g);
int football_lab_replay_busy(const struct game_state *g);
int football_lab_replay_running(const struct game_state *g);
/* 0 = continue live; 1 = just drew a replay; 2 = replay ended this frame. */
int football_lab_replay_step(struct game_state *g,float real_dt);

#endif
