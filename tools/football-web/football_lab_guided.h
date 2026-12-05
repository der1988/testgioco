#ifndef FOOTBALL_LAB_GUIDED_H
#define FOOTBALL_LAB_GUIDED_H

#include "game.h"

struct entity;
struct lab_restart_aim { float angle, loft, curve; };
void lab_guided_free_step(struct lab_restart_aim *aim,float dt,float lsx,int view_sign);
void lab_guided_aim_step(struct lab_restart_aim *aim,float dt,float lsx,float lsy);
v2 lab_guided_direction(v2 base,const struct lab_restart_aim *aim);
float lab_guided_loft(float base,const struct lab_restart_aim *aim);
void lab_guided_spin(struct entity *ball,float curve);
void lab_guided_kick_spin(struct entity *ball,float curve,float dip);
v3 lab_guided_ball_curve(const struct entity *ball,v3 velocity,float y,fg_time_t time);
void lab_guided_draw(struct game_state *g,v3 start,v3 velocity,float curve);
void lab_guided_draw_kick(struct game_state *g,v3 start,v3 velocity,float curve,float dip);
int lab_guided_predicting(const struct game_state *g);

#endif
