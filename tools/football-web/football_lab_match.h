#ifndef FOOTBALL_LAB_MATCH_H
#define FOOTBALL_LAB_MATCH_H

#include "game.h"
#include "entity.h"

int lab_match_ground_mode(const struct game_state *g);
int lab_match_outfielders(const struct game_state *g);
void lab_match_ground_roll(struct game_state *g, v3 p,v3 v,f32 radius, f32 *resistance,f32 *cr,v3 *a);
void lab_match_ground_bounce(struct game_state *g,v3 *p,v3 *v, f32 radius);
void lab_match_ground_keep_in(struct game_state *g,struct entity *p);
double lab_match_local_step(int mode);
float lab_match_time_scale(const struct game_state *g);
void lab_match_begin(struct game_state *g);
int lab_match_is_running(struct game_state *g);
void lab_match_finish_goal_replay(struct game_state *g);
int lab_match_skip_native_motion(const struct game_state *g,const struct entity *p);
int lab_match_frame(struct game_state *g, float dt, float x, float y, int buttons);
int lab_match_radar(struct game_state *g,int i);
int lab_match_selected_slot(struct game_state *g);
int lab_match_selected(struct game_state *g);
int lab_match_cpu_player(struct game_state *g);
void lab_match_tick(struct game_state *g);
int lab_match_event(struct game_state *g, enum event_type event);
void lab_match_foul(struct game_state *g, struct entity *offender, struct entity *victim, int played_ball, int sliding);
void lab_match_collider(struct game_state *g, struct entity *p);
void lab_match_woodwork(struct game_state *g);
void lab_match_draw(struct game_state *g);
void lab_match_draw_setpiece(struct game_state *g);
int lab_match_setpiece_active(struct game_state *g);
int lab_match_setpiece_charge(struct game_state *g);
void lab_match_setpiece_cancel_charge(struct game_state *g);
void lab_match_prepare_shape(struct game_state *g);
int lab_match_master_auto_press(struct game_state *g,struct entity *p);
int lab_match_press(struct game_state *g, struct entity *p);
struct player_ai_decision;
int lab_match_on_ball(struct game_state *g, struct entity *p, v2 goal, struct player_ai_decision *out);
int lab_match_position(struct game_state *g, struct entity *p, v2 *target);
void lab_match_sprite_scale(const struct game_state *g,const struct entity *p,v2 *scale);
void lab_match_palette(struct game_state *g, struct entity *p, u32 *palette, Shader shader);
float lab_match_run_touch(struct game_state *g,entity_id_t id);
float lab_match_ground_pass_lift(struct game_state *g,const struct entity *p);
v2 lab_match_skill_direction(struct game_state *g,entity_id_t entity,v2 dir,int shot);
float lab_match_shot(struct game_state *g, entity_id_t player);

#endif
