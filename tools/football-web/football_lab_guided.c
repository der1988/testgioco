#include "football_lab_guided.h"
#include "entity.h"
#include "entity_goal.h"
#include "football_lab_match.h"
#include "physics.h"
#include <emscripten/emscripten.h>
#include <raymath.h>
#include <math.h>

static float curve_input;
static const struct game_state *previewing;
// Strong positive curl is right of the kicker's line, negative is left.
EMSCRIPTEN_KEEPALIVE void football_lab_setpiece_input(float left,float right){
    left=isfinite(left)?Clamp(left,0.f,1.f):0.f;
    right=isfinite(right)?Clamp(right,0.f,1.f):0.f;
    curve_input=right-left;
}
static float stick(float v){
    if(!isfinite(v))return 0;
    const float a=Clamp(fabsf(v),0.f,1.f);
    return a<.17f?0.f:copysignf((a-.17f)/.83f,v);
}
void lab_guided_free_step(struct lab_restart_aim *a,float dt,float x,int view_sign){
    a->angle=Clamp(a->angle+stick(x)*view_sign*1.12f*dt,-1.27f,1.27f);
    a->loft=0.f;
    a->curve=curve_input;
}
void lab_guided_aim_step(struct lab_restart_aim *a,float dt,float x,float y){
    a->angle=Clamp(a->angle+stick(x)*1.12f*dt,-1.27f,1.27f);
    // Positive browser/gamepad Y is the stick pulled back toward the player.
    a->loft=Clamp(a->loft+stick(y)*1.24f*dt,-1.f,1.f);
    a->curve=curve_input;
}
v2 lab_guided_direction(v2 base,const struct lab_restart_aim *a){
    return Vector2Rotate(Vector2Normalize(base),a->angle);
}
float lab_guided_loft(float base,const struct lab_restart_aim *a){
    const float amount=a->loft;
    return amount>=0?base+(174.f-base)*amount:base*(1+amount);
}
static v3 curve_accel(float spin,v3 velocity,float y,float radius,float age,float dip){
    const float speed=hypotf(velocity.x,velocity.z);
    if((fabsf(spin)<.001f&&dip<=0.f)||age<0.f||age>=1.8f||speed<4.f)return (v3){0};
    const float t=1.f-age/1.8f;
    const float lift=y<=radius+.3f?.20f:1.f;
    // A small trigger pull still trims the line; the last third adds
    // substantially more swerve. Both forecast and live ball use this.
    const float shaped=spin*(.28f+.72f*spin*spin);
    const float gain=shaped*lift*(.55f*t+.45f*t*t)*Clamp(speed*1.35f,0.f,490.f)/speed;
    return (v3){-velocity.z*gain,y<=radius+.3f?0.f:-dip*t,velocity.x*gain};
}
void lab_guided_kick_spin(struct entity *b,float curve,float dip){
    struct component_ball *ball=&b->ball;
    // A restart uses pre-launch spin rather than the native, active
    // post-kick steering. Keep its scalar in that component's inactive
    // scratch vector so Training's entity rewind naturally preserves it.
    ball->after_touch.active=false;
    ball->after_touch.activation_direction=(v2){2.f+Clamp(dip,0.f,160.f)/200.f,Clamp(curve,-1.f,1.f)};
    ball->after_touch.activated_at=ball->last_play_time;
}
void lab_guided_spin(struct entity *b,float curve){lab_guided_kick_spin(b,curve,0.f);}
v3 lab_guided_ball_curve(const struct entity *b,v3 velocity,float y,fg_time_t time){
    const struct component_ball *ball=&b->ball;
    if(ball->after_touch.active||ball->after_touch.activation_direction.x<2.f||
       ball->after_touch.activated_at!=ball->last_play_time||
       ball->last_touch_entity_id!=ball->last_play_entity_id||
       ball->last_touch_time>ball->last_play_time+.0001)return (v3){0};
    const float radius=b->collider.colliders[0].props.circle.radius;
    return curve_accel(ball->after_touch.activation_direction.y,velocity,y,radius,
        (float)(time-ball->last_play_time),(ball->after_touch.activation_direction.x-2.f)*200.f);
}
int lab_guided_predicting(const struct game_state *g){return previewing==g;}

enum { GUIDE_DOTS=16 };
static struct guide_samples {
    const struct game_state *g;
    v3 launch, velocity, point[GUIDE_DOTS];
    float curve,dip,radius;
    double step;
    int ground,count;
} cache;
static int same(v3 a,v3 b){
    return a.x==b.x&&a.y==b.y&&a.z==b.z;
}
static void predict(struct game_state *g,v3 start,v3 velocity,float curve,float dip){
    const int ground=lab_match_ground_mode(g);
    const double step=lab_match_local_step(g->gameplay.mode);
    const float radius=g->vars.ball.entity->collider.colliders[0].props.circle.radius;
    if(cache.g==g&&cache.step==step&&cache.ground==ground&&cache.radius==radius&&
       same(cache.launch,start)&&same(cache.velocity,velocity)&&cache.curve==curve&&cache.dip==dip)return;
    cache.g=g;cache.launch=start;cache.velocity=velocity;cache.curve=curve;
    cache.dip=dip;cache.radius=radius;cache.ground=ground;cache.step=step;cache.count=0;
    const delta_time_t saved=g->dt;
    g->dt=step;
    previewing=g;
    const float initial_speed=hypotf(velocity.x,velocity.z);
    const float distance_limit=30.f+44.f*Clamp(initial_speed/450.f,0.f,1.f);
    const int last_tick=(int)ceil(.62/step);
    const Rectangle f=g->vars.pitch.field;
    const float mass=g->vars.ball.entity->physics3d.mass;
    float travelled=0.f,last_dot=0.f;
    for(int tick=0;tick<last_tick&&cache.count<GUIDE_DOTS;tick++){
        b32 on_ground,bounced;
        const v3 from=start;
        const v3 spin=curve_accel(curve,velocity,start.y,radius,(float)(tick*step),dip);
        physics_ball_simulation(&start,&velocity,(v3){0},mass,radius,spin,&on_ground,&bounced,g);
        int hit=0;
        for(int side=0;side<2&&!hit;side++){
            const struct goal_collision contact=entity_goal_ball_first_contact(
                g->vars.pitch.goal[side].entity,from,start,radius,g);
            if(contact.hit){start=contact.point;hit=1;}
        }
        if(start.x<f.x-radius||start.x>f.x+f.width+radius||
            start.z<f.y-radius||start.z>f.y+f.height+radius)hit=1;
        travelled+=hypotf(start.x-from.x,start.z-from.z);
        const int stop=hit||travelled>=distance_limit||tick+1==last_tick||hypotf(velocity.x,velocity.z)<6.f;
        if(travelled-last_dot>=6.f||(stop&&travelled-last_dot>2.f)){
            cache.point[cache.count++]=start;
            last_dot=travelled;
        }
        if(stop)break;
    }
    previewing=NULL;
    g->dt=saved;
}

void lab_guided_draw_kick(struct game_state *g,v3 start,v3 velocity,float curve,float dip){
    predict(g,start,velocity,curve,dip);
    const Color shade={23,31,37,206};
    for(int i=0;i<cache.count;i++){
        const v3 p=cache.point[i];
        const int x=(int)roundf(p.x), y=(int)roundf(p.z), z=(int)roundf(p.y);
        const unsigned char opacity=(unsigned char)(248-i*3);
        const Color tip={255,232,159,opacity}, grass={193,221,186,129};
        if(z>6&&i%3==2)DrawPixel(x,y,grass);
        DrawRectangle(x-1,y-z-1,4,4,shade);
        DrawRectangle(x,y-z,2,2,tip);
    }
}

void lab_guided_draw(struct game_state *g,v3 start,v3 velocity,float curve){
    lab_guided_draw_kick(g,start,velocity,curve,0.f);
}

#ifdef LAB_MATCH_QA
EMSCRIPTEN_KEEPALIVE double football_lab_setpiece_qa_guide(int component,int sample){
    if(component==0)return cache.count;
    if(sample<0||sample>=cache.count)return 0;
    const v3 p=cache.point[sample];
    return component==1?p.x:component==2?p.y:component==3?p.z:0;
}
#endif
