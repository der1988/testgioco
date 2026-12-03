#ifndef FOOTBALL_LAB_HISTORY_H
#define FOOTBALL_LAB_HISTORY_H

struct game_state;

/* Called by the original fixed-step loop; inactive outside Allenamento libero. */
void football_lab_record_tick(struct game_state *game);
void football_lab_history_reset(struct game_state *game, int enabled);

/* A scrub session preserves its exact starting frame until it is committed. */
int football_lab_history_begin(struct game_state *game);
int football_lab_history_span(const struct game_state *game);
int football_lab_history_seek(struct game_state *game, int delta_samples);
int football_lab_history_viewing(const struct game_state *game);
void football_lab_history_branch(struct game_state *game);

/* Present a restored state using the original renderer, without taking a tick. */
void football_lab_draw(struct game_state *game);

#endif
