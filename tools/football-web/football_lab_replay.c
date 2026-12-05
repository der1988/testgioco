#include "football_lab_replay.h"
#include "football_lab_history.h"
#include "entity.h"
#include "game.h"
#include "math_ext.h"
#include <raymath.h>
#ifdef LAB_MATCH_QA
#include <emscripten/emscripten.h>
static fg_time_t shown_time;
static v2 shown_ball;
#endif

enum { REPLAY_HZ=30, REPLAY_FRAMES=4*REPLAY_HZ+1, REPLAY_ACTORS=48 };
#define REPLAY_HOLD .26f

struct actor_pose {
    entity_id_t id;
    struct component_transform transform;
    struct component_sprite sprite;
    enum state_machine_player_state player;
    enum state_machine_goalie_state goalie;
};
struct replay_view {
    fg_time_t at;
    v2 camera;
    float zoom;
    enum state_machine_football_state phase;
    unsigned actors;
    struct actor_pose pose[REPLAY_ACTORS];
};

static struct {
    const struct game_state *game;
    unsigned first,count;
    int pending,playing;
    float delay,elapsed,duration;
    fg_time_t score,start,end;
    struct replay_view frames[REPLAY_FRAMES];
} replay;

static struct replay_view *frame_at(unsigned i){
    return &replay.frames[(replay.first+i)%REPLAY_FRAMES];
}

static void save_pose(const struct entity *entity,struct actor_pose *p){
    *p=(struct actor_pose){.id=entity->header.id,.transform=entity->transform,.sprite=entity->sprite};
    if(entity->header.type==ET_PLAYER){
        p->player=entity->player.state_machine.current_state;
        p->goalie=entity->goalie.state_machine.current_state;
    }
}
static void put_pose(struct entity *entity,const struct actor_pose *p){
    entity->transform=p->transform;
    entity->sprite=p->sprite;
    if(entity->header.type==ET_PLAYER){
        entity->player.state_machine.current_state=p->player;
        entity->goalie.state_machine.current_state=p->goalie;
    }
}

static void sample(struct game_state *g){
    if(replay.count&&frame_at(replay.count-1)->at==g->time)return;
    if(replay.count==REPLAY_FRAMES){
        replay.first=(replay.first+1)%REPLAY_FRAMES;
        replay.count--;
    }
    struct replay_view *f=frame_at(replay.count++);
    f->at=g->time;f->camera=g->vars.camera_entity->transform.position;
    f->zoom=g->virtual_camera.zoom;f->phase=g->gameplay.state_machine.current_state;f->actors=0;
    FOR_EACH_ENTITY(entity,g->entity_repository){
        if(!entity_is_alive_and_has_components(entity,2,C_TRANSFORM,C_SPRITE))continue;
        if(f->actors>=REPLAY_ACTORS)break;
        save_pose(entity,&f->pose[f->actors++]);
    }
}

void football_lab_replay_reset(struct game_state *g){
    replay.game=g;replay.first=replay.count=0;replay.pending=replay.playing=0;
    if(g)sample(g);
}
void football_lab_replay_capture_tick(struct game_state *g){
    if(g!=replay.game||replay.playing)return;
    if(!replay.count||g->time-frame_at(replay.count-1)->at>=1./REPLAY_HZ-1e-7)sample(g);
}
void football_lab_replay_goal(struct game_state *g){
    if(g!=replay.game||replay.pending||replay.playing)return;
    replay.pending=1;replay.delay=.36f;replay.score=g->time;
    // Keep the crossing even when it falls in between normal 30 Hz samples.
    sample(g);
}
void football_lab_replay_branch(struct game_state *g){
    if(g!=replay.game)return;
    while(replay.count&&frame_at(replay.count-1)->at>g->time)replay.count--;
}
int football_lab_replay_busy(const struct game_state *g){
    return g&&g==replay.game&&(replay.pending||replay.playing);
}
int football_lab_replay_running(const struct game_state *g){
    return g&&g==replay.game&&replay.playing;
}

static void draw_clip(struct game_state *g){
    const fg_time_t at=replay.start+(replay.end-replay.start)*Clamp01(replay.elapsed/(replay.duration-REPLAY_HOLD));
    unsigned a=0;
    while(a+1<replay.count&&frame_at(a+1)->at<=at)a++;
    const struct replay_view *lo=frame_at(a),*hi=a+1<replay.count?frame_at(a+1):lo;
    const float t=lo!=hi?Clamp((float)((at-lo->at)/(hi->at-lo->at)),0.f,1.f):0.f;
    struct {struct entity *entity;struct actor_pose pose;} backup[REPLAY_ACTORS];
    unsigned count=0;
    const fg_time_t live_time=g->time;
    const enum state_machine_football_state live_phase=g->gameplay.state_machine.current_state;
    const camera2d_t live_camera=g->camera,live_virtual=g->virtual_camera;
    const v2 live_center=g->vars.camera_entity->transform.position;
    const b32 show_crosshair=g->vars.hud.show_crosshair;
    b32 human_enabled[MAX_HUMAN_PLAYERS];

    for(unsigned i=0;i<lo->actors;i++){
        struct actor_pose p=lo->pose[i];
        struct entity *e=entity_get(g->entity_repository,p.id);
        if(!e||!e->header.alive)continue;
        save_pose(e,&backup[count].pose);
        backup[count++].entity=e;
        if(i<hi->actors&&hi->pose[i].id==p.id){
            const struct actor_pose *q=&hi->pose[i];
            p.transform.position=Vector2Lerp(p.transform.position,q->transform.position,t);
            p.transform.virtual_height=Lerp(p.transform.virtual_height,q->transform.virtual_height,t);
        }
        put_pose(e,&p);
    }
    g->time=at;g->gameplay.state_machine.current_state=lo->phase;
    g->vars.camera_entity->transform.position=Vector2Lerp(lo->camera,hi->camera,t);
    g->virtual_camera.zoom=Lerp(lo->zoom,hi->zoom,t);
    g->vars.hud.show_crosshair=false;
    for(unsigned i=0;i<MAX_HUMAN_PLAYERS;i++){
        human_enabled[i]=g->human_players[i].enabled;
        g->human_players[i].enabled=false;
    }

#ifdef LAB_MATCH_QA
    shown_time=at;
    shown_ball=g->vars.ball.entity->transform.position;
#endif
    football_lab_draw(g);

    for(unsigned i=0;i<count;i++)put_pose(backup[i].entity,&backup[i].pose);
    for(unsigned i=0;i<MAX_HUMAN_PLAYERS;i++)g->human_players[i].enabled=human_enabled[i];
    g->vars.hud.show_crosshair=show_crosshair;
    g->vars.camera_entity->transform.position=live_center;
    g->camera=live_camera;g->virtual_camera=live_virtual;
    g->gameplay.state_machine.current_state=live_phase;g->time=live_time;
}

#ifdef LAB_MATCH_QA
EMSCRIPTEN_KEEPALIVE double football_lab_replay_qa_view(int key){
    if(key==0)return replay.count;
    if(!replay.playing)return -1;
    if(key==1)return shown_time;
    if(key==2)return shown_ball.x;
    if(key==3)return shown_ball.y;
    if(key==4)return replay.duration;
    return -1;
}
#endif

int football_lab_replay_step(struct game_state *g,float real_dt){
    if(g!=replay.game)return 0;
    if(replay.pending){
        replay.delay-=real_dt;
        if(replay.delay>0)return 0;
        replay.pending=0;
        if(replay.count<2)return 0;
        replay.start=fmax(frame_at(0)->at,replay.score-2.65);
        replay.end=frame_at(replay.count-1)->at;
        replay.duration=Clamp((float)((replay.end-replay.start)/.72),.79f,4.0f)+REPLAY_HOLD;
        replay.playing=1;replay.elapsed=0;
    }else if(!replay.playing)return 0;
    else replay.elapsed+=real_dt;
    if(replay.elapsed>=replay.duration){
        replay.playing=0;
        return 2;
    }
    draw_clip(g);
    return 1;
}
