#include "football_lab_guided.h"
#include "entity.h"
#include "entity_goal.h"
#include "football_lab_match.h"
#include "physics.h"
#include <emscripten/emscripten.h>
#include <raymath.h>
#include <math.h>

static float curve_input;
static int curve_selected;
static const struct game_state *previewing;
// Strong positive curl is right of the kicker's line, negative is left.
EMSCRIPTEN_KEEPALIVE void football_lab_setpiece_input(float left,float right){
    left=isfinite(left)?Clamp(left,0.f,1.f):0.f;
    right=isfinite(right)?Clamp(right,0.f,1.f):0.f;
    curve_input=right-left;
    curve_selected=left>.015f||right>.015f;
}
int lab_guided_curve_selected(void){return curve_selected;}
static float stick(float v){
    if(!isfinite(v))return 0;
    const float a=Clamp(fabsf(v),0.f,1.f);
    return a<.17f?0.f:copysignf((a-.17f)/.83f,v);
}
void lab_guided_aim_step(struct lab_restart_aim *a,float dt,float x,float y){
    a->angle=Clamp(a->angle+stick(x)*1.12f*dt,-1.27f,1.27f);
    a->loft=Clamp(a->loft-stick(y)*1.24f*dt,-1.f,1.f);
    a->curve=curve_input;
}
v2 lab_guided_direction(v2 base,const struct lab_restart_aim *a){
    return Vector2Rotate(Vector2Normalize(base),a->angle);
}
float lab_guided_loft(float base,const struct lab_restart_aim *a){
    const float amount=a->loft;
    return amount>=0?base+(174.f-base)*amount:base*(1+amount);
}
static v3 curve_accel(float spin,v3 velocity,float y,float radius,float age){
    const float speed=hypotf(velocity.x,velocity.z);
    if(fabsf(spin)<.001f||age<0.f||age>=1.8f||speed<4.f)return (v3){0};
    const float t=1.f-age/1.8f;
    const float lift=y<=radius+.3f?.22f:1.f;
    // At 300 px/s an airborne ball can initially curl at ~110 px/s².
    // Spin dissipates more quickly into the ground than through the air.
    const float gain=spin*lift*(.55f*t+.45f*t*t)*Clamp(speed*.45f,0.f,155.f)/speed;
    return (v3){-velocity.z*gain,0,velocity.x*gain};
}
void lab_guided_spin(struct entity *b,float curve){
    struct component_ball *ball=&b->ball;
    // A restart uses pre-launch spin rather than the native, active
    // post-kick steering. Keep its scalar in that component's inactive
    // scratch vector so Training's entity rewind naturally preserves it.
    ball->after_touch.active=false;
    ball->after_touch.activation_direction=(v2){2.f,Clamp(curve,-1.f,1.f)};
    ball->after_touch.activated_at=ball->last_play_time;
}
v3 lab_guided_ball_curve(const struct entity *b,v3 velocity,float y,fg_time_t time){
    const struct component_ball *ball=&b->ball;
    if(ball->after_touch.active||ball->after_touch.activation_direction.x!=2.f||
       ball->after_touch.activated_at!=ball->last_play_time||
       ball->last_touch_entity_id!=ball->last_play_entity_id||
       ball->last_touch_time>ball->last_play_time+.0001)return (v3){0};
    const float radius=b->collider.colliders[0].props.circle.radius;
    return curve_accel(ball->after_touch.activation_direction.y,velocity,y,radius,
        (float)(time-ball->last_play_time));
}
int lab_guided_predicting(const struct game_state *g){return previewing==g;}

enum { GUIDE_DOTS=26 };
static struct guide_samples {
    const struct game_state *g;
    v3 launch, velocity, point[GUIDE_DOTS];
    float curve,radius;
    double step;
    int ground,count;
} cache;
static int same(v3 a,v3 b){
    return a.x==b.x&&a.y==b.y&&a.z==b.z;
}
static void predict(struct game_state *g,v3 start,v3 velocity,float curve){
    const int ground=lab_match_ground_mode(g);
    const double step=lab_match_local_step(g->gameplay.mode);
    const float radius=g->vars.ball.entity->collider.colliders[0].props.circle.radius;
    if(cache.g==g&&cache.step==step&&cache.ground==ground&&cache.radius==radius&&
       same(cache.launch,start)&&same(cache.velocity,velocity)&&cache.curve==curve)return;
    cache.g=g;cache.launch=start;cache.velocity=velocity;cache.curve=curve;
    cache.radius=radius;cache.ground=ground;cache.step=step;cache.count=0;
    const delta_time_t saved=g->dt;
    g->dt=step;
    previewing=g;
    const int skip=(int)fmax(1.0,round(.063/step));
    const Rectangle f=g->vars.pitch.field;
    const float mass=g->vars.ball.entity->physics3d.mass;
    for(int tick=0;cache.count<GUIDE_DOTS;tick++){
        b32 on_ground,bounced;
        const v3 from=start;
        const v3 spin=curve_accel(curve,velocity,start.y,radius,(float)(tick*step));
        physics_ball_simulation(&start,&velocity,(v3){0},mass,radius,spin,&on_ground,&bounced,g);
        int hit=0;
        for(int side=0;side<2&&!hit;side++){
            const struct goal_collision contact=entity_goal_ball_first_contact(
                g->vars.pitch.goal[side].entity,from,start,radius,g);
            if(contact.hit){start=contact.point;hit=1;}
        }
        if(start.x<f.x-radius||start.x>f.x+f.width+radius||
            start.z<f.y-radius||start.z>f.y+f.height+radius)hit=1;
        if(tick%skip==skip-1||hit)cache.point[cache.count++]=start;
        if(hit||hypotf(velocity.x,velocity.z)<6.f)break;
    }
    previewing=NULL;
    g->dt=saved;
}

void lab_guided_draw(struct game_state *g,v3 start,v3 velocity,float curve){
    predict(g,start,velocity,curve);
    const Color shadow={28,45,43,202}, ground={191,232,218,156}, lift={255,220,117,247};
    for(int i=0;i<cache.count;i++){
        const v3 p=cache.point[i];
        const int x=(int)roundf(p.x), y=(int)roundf(p.z), z=(int)roundf(p.y);
        if(z>6) {
            DrawRectangle(x-2,y-1,4,2,shadow);
            DrawRectangle(x-1,y,2,1,ground);
            // Sparing vertical samples distinguish loft from a change of heading.
            if(i%5==4)for(int j=y-z+4;j<y-3;j+=6)DrawRectangle(x,j,1,2,ground);
        }
        DrawRectangle(x-2,y-z-2,5,5,shadow);
        DrawRectangle(x-1,y-z-1,3,3,z>6?lift:ground);
    }
    if(!cache.count)return;
    const v3 end=cache.point[cache.count-1];
    const v2 mark={(int)roundf(end.x),(int)roundf(end.z-end.y)};
    if(cache.count>2) {
        DrawCircleLines((int)mark.x,(int)mark.y,6,shadow);
        DrawCircleLines((int)mark.x,(int)mark.y,5,lift);
    }
}

#ifdef LAB_MATCH_QA
EMSCRIPTEN_KEEPALIVE double football_lab_setpiece_qa_guide(int component,int sample){
    if(component==0)return cache.count;
    if(sample<0||sample>=cache.count)return 0;
    const v3 p=cache.point[sample];
    return component==1?p.x:component==2?p.y:component==3?p.z:0;
}
#endif
