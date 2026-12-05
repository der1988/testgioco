#include "football_lab_sandbox_restart.h"
#include "football_lab_guided.h"
#include "asset.h"
#include "entity.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "football.h"
#include "game.h"
#include "gameplay.h"
#include "memory.h"
#include "sprite.h"
#include <raymath.h>

struct sandbox_restart {
    enum state_machine_football_state kind;
    enum team_side side;
    entity_id_t taker;
    v2 spot, from, base;
    struct lab_restart_aim aim;
    float elapsed;
    int armed, suppress;
};

/* The rewind buffer copies this allocation with the rest of MAL_LEVEL. */
static struct game_state *owner;
static struct sandbox_restart *restart;

void lab_sandbox_restart_reset(struct game_state *g){
    owner=g;
    restart=NULL;
    if(!g||g->gameplay.mode!=GPM_SANDBOX)return;
    restart=memory_arena_push(g->memory_by_lifetime[MAL_LEVEL],sizeof *restart);
    if(restart)*restart=(struct sandbox_restart){0};
}

static struct sandbox_restart *saved(const struct game_state *g){
    return g&&g==owner&&g->gameplay.mode==GPM_SANDBOX?restart:NULL;
}

static int is_restart(enum state_machine_football_state kind){
    return kind==FS_KICKOFF||kind==FS_THROW_IN||kind==FS_CORNER_KICK||kind==FS_GOAL_KICK;
}

int lab_sandbox_restart_active(const struct game_state *g){
    const struct sandbox_restart *r=saved(g);
    return r&&r->kind!=FS_NONE&&r->kind==g->gameplay.state_machine.current_state&&r->side==TS_HOME;
}

int lab_sandbox_restart_consumes_fire(const struct game_state *g){
    const struct sandbox_restart *r=saved(g);
    return r&&r->suppress;
}

static enum team_side defending(const struct game_state *g,enum pitch_side side){
    return g->vars.teams[TS_HOME].play_context.pitch_side==side?TS_HOME:TS_AWAY;
}

static enum team_side taking_team(struct game_state *g,enum state_machine_football_state kind,v2 spot){
    if(kind==FS_THROW_IN)
        return 1-entity_ball_team_in_possession(g->vars.ball.entity,g);
    if(kind==FS_KICKOFF){
        for(int i=0;i<PSI_COUNT;i++)
            if(g->vars.pitch.goal[i].entity->goal.scored)return defending(g,(enum pitch_side)i);
        return TS_HOME;
    }
    const enum pitch_side end=spot.y<g->vars.pitch.midfield_spot.y?PSI_NORTH:PSI_SOUTH;
    const enum team_side side=defending(g,end);
    return kind==FS_CORNER_KICK?1-side:side;
}

static struct entity *nearest(struct game_state *g,enum team_side side,v2 pos,
                              enum state_machine_football_state kind,entity_id_t excluded){
    struct entity *best=NULL;
    float score=1e20f;
    FOR_EACH_ENTITY(p,g->entity_repository){
        if(!p->header.alive||p->header.type!=ET_PLAYER||p->header.id==excluded||p->player.team_side!=side)continue;
        float cost=Vector2DistanceSqr(p->transform.position,pos);
        if(entity_player_is_goalie(p))cost+=kind==FS_GOAL_KICK?-2e6f:2e6f;
        else if(p->player.state_machine.current_state!=PS_NORMAL)cost+=1500000.f;
        if(cost<score){score=cost;best=p;}
    }
    return best;
}

static v2 direction(const struct game_state *g,const struct sandbox_restart *r){
    v2 d=lab_guided_direction(r->base,&r->aim);
    const v2 mid=g->vars.pitch.midfield_spot;
    if(r->kind==FS_THROW_IN||r->kind==FS_CORNER_KICK)
        d.x=r->spot.x<mid.x?fmaxf(.3f,d.x):fminf(-.3f,d.x);
    if(r->kind==FS_CORNER_KICK)
        d.y=r->spot.y<mid.y?fmaxf(.12f,d.y):fminf(-.12f,d.y);
    return Vector2Normalize(d);
}

static void prepare(struct game_state *g,struct sandbox_restart *r,enum state_machine_football_state kind){
    struct entity *b=g->vars.ball.entity;
    const v2 spot=b->transform.position, mid=g->vars.pitch.midfield_spot;
    *r=(struct sandbox_restart){.kind=kind,.side=taking_team(g,kind,spot),.spot=spot,
        .taker=EID_NOT_VALID};
    struct entity *p=nearest(g,r->side,spot,kind,EID_NOT_VALID);
    if(!p)return;
    r->taker=p->header.id;
    r->from=p->transform.position;
    p->physics.velocity=Vector2Zero();
    p->physics.accel=Vector2Zero();
    if(!entity_player_is_goalie(p))p->player.state_machine.current_state=PS_NORMAL;

    const float sign=g->vars.teams[r->side].play_context.pitch_side==PSI_NORTH?1.f:-1.f;
    float distance=kind==FS_GOAL_KICK?175.f:72.f;
    v2 preferred={spot.x,spot.y+sign*distance};
    if(kind==FS_THROW_IN)preferred.x+=spot.x<mid.x?95.f:-95.f;
    if(kind==FS_CORNER_KICK){
        preferred=Vector2Lerp(spot,g->vars.pitch.goal[sign>0?PSI_SOUTH:PSI_NORTH].center,.83f);
        preferred.y-=sign*95.f;
    }
    struct entity *to=nearest(g,r->side,preferred,FS_NONE,r->taker);
    const v2 deliberate=(kind==FS_THROW_IN||kind==FS_CORNER_KICK||!to)?preferred:to->transform.position;
    v2 base=Vector2Subtract(deliberate,spot);
    r->base=Vector2LengthSqr(base)>20.f?Vector2Normalize(base):(v2){0,sign};
    if(r->side==TS_HOME){
        g->human_players[0].controlled_player.entity_id=p->header.id;
        g->human_players[0].controlled_player.last_switch_time=g->time;
    }
    entity_ball_end_possession(b,b->ball.last_touch_entity_id);
    b->ball.pass_target_entity_id=EID_NOT_VALID;
}

int lab_sandbox_restart_hold_tick(struct game_state *g){
    struct sandbox_restart *r=saved(g);
    const enum state_machine_football_state phase=g->gameplay.state_machine.current_state;
    if(!r||!is_restart(phase))return 0;
    if(r->kind!=phase)prepare(g,r,phase);
    return r->taker!=EID_NOT_VALID;
}

struct restart_launch {
    v3 start, velocity;
    float spin;
    enum ball_play_type play;
};

static struct restart_launch delivery(const struct game_state *g,const struct sandbox_restart *r){
    const v2 d=direction(g,r);
    const int kind=r->kind;
    float force=kind==FS_KICKOFF?93.f:kind==FS_THROW_IN?133.f:
        kind==FS_CORNER_KICK?226.f:kind==FS_GOAL_KICK?241.f:148.f;
    float height=kind==FS_THROW_IN?40.f:kind==FS_CORNER_KICK?60.f:kind==FS_GOAL_KICK?49.f:0.f;
    const float inset=kind==FS_THROW_IN?9.f:4.f;
    const struct entity *b=g->vars.ball.entity;
    const float radius=b->collider.colliders[0].props.circle.radius;
    const float h=kind==FS_THROW_IN?fmaxf(17.f,radius):radius;
    const float loft=lab_guided_loft(height,&r->aim);
    return (struct restart_launch){
        .start={r->spot.x+d.x*inset,h,r->spot.y+d.y*inset},
        .velocity={d.x*force,loft,d.y*force},
        .spin=r->aim.curve*(kind==FS_THROW_IN?.55f:1.f),
        .play=kind==FS_CORNER_KICK||kind==FS_GOAL_KICK?BPT_LONG_PASS:BPT_PASS,
    };
}

static void release(struct game_state *g,struct sandbox_restart *r){
    struct entity *b=g->vars.ball.entity;
    // Every confirm button launches the trajectory that the guide displayed.
    struct restart_launch shot=delivery(g,r);
    entity_ball_set_position_and_velocity(b,shot.start,shot.velocity);
    b->ball.last_play_entity_id=r->taker;
    b->ball.last_play_type=shot.play;
    b->ball.last_play_time=g->time;
    struct entity *kicker=entity_get(g->entity_repository,r->taker);
    if(kicker)kicker->player.last_kick_time=g->time;
    entity_ball_set_last_touch(b,r->taker,g);
    entity_ball_end_possession(b,r->taker);
    if(shot.spin)lab_guided_spin(b,shot.spin);
    const v2 target={shot.start.x+shot.velocity.x*.52f,shot.start.z+shot.velocity.z*.52f};
    struct entity *receiver=shot.play==BPT_SHOT?NULL:nearest(g,r->side,target,FS_NONE,r->taker);
    if(receiver){
        b->ball.pass_target_entity_id=receiver->header.id;
        if(r->side==TS_HOME)g->human_players[0].controlled_player.entity_id=receiver->header.id;
    }
    for(int i=0;i<PSI_COUNT;i++)g->vars.pitch.goal[i].entity->goal.scored=false;
    gameplay_fire(FT_PLAY_RESUMED,g);
    r->suppress=r->side==TS_HOME;
    r->kind=FS_NONE;
}

int lab_sandbox_restart_frame(struct game_state *g,float dt,float x,float y,int buttons){
    struct sandbox_restart *r=saved(g);
    if(!r)return 0;
    if(!(buttons&15)){r->armed=1;r->suppress=0;}
    if(!lab_sandbox_restart_hold_tick(g))return 0;
    r->elapsed+=dt;
    struct entity *p=entity_get(g->entity_repository,r->taker);
    if(r->side==TS_HOME)lab_guided_aim_step(&r->aim,dt,x,y);
    const v2 d=direction(g,r);
    const v2 stand=Vector2Subtract(r->spot,Vector2Scale(d,r->kind==FS_THROW_IN?14.f:11.f));
    const float t=Clamp(r->elapsed/.27f,0.f,1.f);
    p->transform.position=Vector2Lerp(r->from,stand,t*t*(3-2*t));
    p->sprite.orientation=sprite_calculate_orientation(d);
    p->sprite.frame_id=entity_player_is_goalie(p)?g->gfx.goalie.stand_frames[p->sprite.orientation]:
        g->gfx.player.stand_frames[p->sprite.orientation];
    if(r->kind==FS_THROW_IN&&r->elapsed>=.23f){
        const char *side=r->spot.x<g->vars.pitch.midfield_spot.x?"right":"left";
        const struct asset_sprite_frame *frame=asset_sprite_frame_get_by_name(
            g->assets.sprite_frame_cache,TextFormat("player_throwin_%s_0",side));
        if(frame)p->sprite.frame_id=frame->id;
    }
    if(g->vars.camera_entity){
        const Rectangle f=g->vars.pitch.field;
        v2 target={Clamp(r->spot.x+d.x*103.f,f.x,f.x+f.width),
            Clamp(r->spot.y+d.y*82.f,f.y,f.y+f.height)};
        struct entity *cam=g->vars.camera_entity;
        cam->transform.position=Vector2Lerp(cam->transform.position,target,1.f-expf(-dt*11.f));
        cam->physics.velocity=Vector2Zero();
    }
    if(r->side==TS_AWAY?r->elapsed>.82f:r->elapsed>.25f&&r->armed&&(buttons&15))
        release(g,r);
    else if(buttons&15)r->armed=0;
    return 1;
}

void lab_sandbox_restart_draw(struct game_state *g){
    if(!lab_sandbox_restart_active(g))return;
    const struct sandbox_restart *r=saved(g);
    if(r->elapsed<.20f)return;
    const struct restart_launch shot=delivery(g,r);
    lab_guided_draw(g,shot.start,shot.velocity,shot.spin);
}
