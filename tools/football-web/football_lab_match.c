#include "football_lab_match.h"
#include "football_lab_tactical.h"
#include "football_lab_five.h"
#include "football_lab_guided.h"
#include "football_lab_free_profile.h"
#include "football_lab_decisions.h"
#include "football_lab_body.h"
#include "football_lab_surface.h"
#include "football_lab_cards.h"
#include "football_lab_master_tactics.h"
#include "ai.h"
#include "entity_ball.h"
#include "sprite.h"
#include "system.h"
#include <stdlib.h>
#include "entity_player.h"
#include "asset_animation.h"
#include "asset_sprite_frame.h"
#include <emscripten/emscripten.h>
#include <raymath.h>
#include <math.h>
#include <string.h>

// The browser-side scout sheet configures the very same players the C engine moves.
enum { RUN, ENTRY, KICKOFF, GOAL, THROW, CORNER, GOALKICK, FREEKICK, PENALTY, HALF, FULL };
enum { WHISTLE, KICK, POST, CHEER };
enum { FK_SHORT=1, FK_LONG, FK_SHOT };
#define FK_CHARGE_MAX .72f
static struct { int distance,angle,taker,wall; } free_practice;
EMSCRIPTEN_KEEPALIVE void football_lab_freekick_practice(int distance,int angle,int taker,int wall){
    free_practice.distance=distance>0?(int)Clamp(distance,16,42):0;
    free_practice.angle=(int)Clamp(angle,-48,48);
    free_practice.taker=(int)Clamp(taker,1,10);
    free_practice.wall=(int)Clamp(wall,0,6);
}
enum { SLOTS=11, MAX_GOALS=64 };
static int ground_mode;
EMSCRIPTEN_KEEPALIVE void football_lab_match_ground(int ground){
    ground_mode=ground>=LAB_GROUND_STADIUM&&ground<=LAB_GROUND_PARK?ground:LAB_GROUND_STADIUM;
}
int lab_match_ground_mode(const struct game_state *g) {
    return g->config.gameplay_mode==GPM_MATCH ? ground_mode : LAB_GROUND_STADIUM;
}
static int slots(void){return ground_mode?5:SLOTS;}
int lab_match_outfielders(const struct game_state *g) { return lab_match_ground_mode(g)?4:10; }
#ifndef LAB_MATCH_HALF_SECONDS
#define LAB_MATCH_HALF_SECONDS 180
#define LAB_MATCH_SELECTABLE_DURATION
#endif
static int configured_half_seconds=LAB_MATCH_HALF_SECONDS;
EMSCRIPTEN_KEEPALIVE void football_lab_match_duration(int seconds){
#ifdef LAB_MATCH_SELECTABLE_DURATION
    // Restrict the input to the choices offered in the match setup.
    switch(seconds){
        case 60: case 120: case 180: case 300: case 480: case 600:
            configured_half_seconds=seconds;
            break;
        default: break;
    }
#else
    // A fixed test clock remains an explicit build-time override.
    (void)seconds;
#endif
}
static struct match_profile { int id, pace, strength, shot, defense, technique, iq, skin, hair, style, height, build; unsigned cards; } profile[2][SLOTS];
static int formation[2]={0,2}, tactic, kits[2]={0,1};
static struct lab_role_slot role_at(int team,int i){
    if(!ground_mode)return lab_role_for(formation[team],i);
    return lab_five_role(formation[team],i);
}
static struct lab_pos starting_spot(int team,int i){
    return ground_mode?lab_five_start(formation[team],i):lab_restart_spot(formation[team],i);
}


static int styles[2]={LAB_SACCHI,LAB_CHIVU}, difficulty=1;
static int master_plan_enabled;
static struct lab_master_plan master_plan;
EMSCRIPTEN_KEEPALIVE void football_lab_master_tactics(int enabled,int style,int line,int intent){
    master_plan_enabled=!!enabled;
    master_plan=lab_master_plan(style,line,intent);
}
static int master_side(int t){return master_plan_enabled&&!ground_mode&&t==TS_HOME;}
static struct lab_style_profile tactical_identity(int t){
    return master_side(t)?lab_master_identity(master_plan):lab_style_profile(styles[t]);
}
static int false_nine_style(int t){return master_side(t)?master_plan.style==ML_TIKI:styles[t]==LAB_TIKI;}

EMSCRIPTEN_KEEPALIVE void football_lab_match_style(int home,int away,int level){
    styles[0]=home>=0&&home<LAB_STYLE_COUNT?home:LAB_SACCHI;
    styles[1]=away>=0&&away<LAB_STYLE_COUNT?away:LAB_CHIVU;
    difficulty=(int)Clamp(level,0,2);
}
enum { LAB_LOCAL_HZ=240, LAB_REGULAR_HZ=480 };
#define LAB_LOCAL_ZOOM .96f
double lab_match_local_step(int mode){
    return 1.0/(mode==GPM_MATCH&&ground_mode?LAB_LOCAL_HZ:LAB_REGULAR_HZ);
}
static float match_speed=.90f;
float lab_match_time_scale(const struct game_state *g) {
    (void)g;
    return match_speed;
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_speed(int tenths) {
    match_speed=Clamp(tenths,1,20)*.05f;
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_kits(int home,int away){
    kits[0]=(int)Clamp(home,0,18);
    kits[1]=(int)Clamp(away,0,18);
}
static unsigned player_bit(int id) {
    return id>=0 && id%100<32 ? 1u<<(id%100) : 0;
}
static struct match_session {
    struct entity *players[2][SLOTS], *taker, *outlet;
    v2 marks[2][SLOTS], target[2][SLOTS], desired[2][SLOTS], spot, restart_camera;
    float momentum[2], next_shape;
    int runner[2], support[2], support2[2], shape_ready, possession;
    double regained[2], lost[2];
    int half, phase, side, score[2], previous, count, audio[4], responsible, scorer, goal_side;
    struct goal_record { int side, id, second, own; } goals[MAX_GOALS];
    float clock, hold, stride, foul_cooldown;
    int half_seconds;
    double last_kick;
    int clock_live, substitutions, last_in, last_out;
    unsigned queued, used;
    float stamina[2][SLOTS], sensor[2][SLOTS];
    struct player_constants base[2][SLOTS];
    struct match_profile bench[SLOTS];
    float release_at, free_charge;
    int free_button;
    unsigned free_wall;
    struct game_state *free_game;
    int practice, practice_attempts, practice_goals, practice_result, practice_running;
    float practice_time, practice_reset;
    struct lab_restart_aim restart_aim;
    int restart_buttons, restart_ready, whistle_done, native_settling;
    float staging_time, restart_zoom;
    int restart_camera_low_goal, master_presser;
    v2 staged_positions[2][SLOTS];
    struct entity *foul_offender, *foul_victim;
    int foul_slide, foul_played;
    float foul_rear, foul_impact, foul_miss;

#ifdef LAB_MATCH_QA
    int qa_cards;
    v3 qa_free_velocity;
    struct game_state *qa_game;
#endif
} m;
EMSCRIPTEN_KEEPALIVE int football_lab_match_half_seconds(void){
    return m.half_seconds?m.half_seconds:configured_half_seconds;
}
static int active(struct game_state *g) { return g->gameplay.mode==GPM_MATCH; }
int lab_match_is_running(struct game_state *g){ return active(g)&&m.phase==RUN; }
void lab_match_finish_goal_replay(struct game_state *g){
    if(active(g)&&m.phase==GOAL)m.hold=fmaxf(m.hold,2.65f);
}
static int slot(const struct entity *p) { return p->goalie.header.enabled ? 0 : p->player.team_formation_position_idx+1; }
static struct entity *find(struct game_state *g, entity_id_t id) {
    return id==EID_NOT_VALID ? NULL : entity_get(g->entity_repository,id);
}
static float timed(float x) { return Clamp(x,0,1); }
#include "football_lab_development.inc"
static int skin_colors[][3]={{247,208,171},{224,173,131},{184,128,91},{144,91,62},{95,58,43},{118,72,48}};
static int hair_colors[][3]={{29,22,22},{72,45,33},{121,77,44},{203,150,71},{60,55,49},{100,51,32}};

EMSCRIPTEN_KEEPALIVE void football_lab_match_config(int home, int away, int plan) {
    formation[0]=ground_mode?lab_five_shape(home):(home>=0&&home<LAB_SHAPES?home:0);
    formation[1]=ground_mode?lab_five_shape(away):(away>=0&&away<LAB_SHAPES?away:2);
    tactic=Clamp(plan,0,2);
}
static struct match_profile rated(int id,int pace,int strength,int shot,int defense,int technique,int iq,int skin,int hair,int style,int height,int build,unsigned cards){
    return (struct match_profile){id,(int)Clamp(pace,1,99),(int)Clamp(strength,1,99),
        (int)Clamp(shot,1,99),(int)Clamp(defense,1,99),(int)Clamp(technique,1,99),(int)Clamp(iq,1,99),
        (int)Clamp(skin,0,5),(int)Clamp(hair,0,5),(int)Clamp(style,0,5),
        (int)lab_body_level(height),(int)lab_body_level(build),cards&LAB_CARD_ALL};
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_player(int team,int i,int id,int pace,int strength,int shot,int defense,int technique,int iq,int skin,int hair,int style,int height,int build,unsigned cards) {
    if(team<0||team>1||i<0||i>=slots())return;
    profile[team][i]=rated(id,pace,strength,shot,defense,technique,iq,skin,hair,style,height,build,cards);
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_clear_queue(void){m.queued=0;}
EMSCRIPTEN_KEEPALIVE int football_lab_match_queue(int i,int id,int pace,int strength,int shot,int defense,int technique,int iq,int skin,int hair,int style,int height,int build,unsigned cards){
    if(i<0||i>=slots()||!player_bit(id)||m.phase==FULL||(m.used&player_bit(id)))return 0;
    int count=m.substitutions;
    for(int j=0;j<slots();j++)if(j!=i&&(m.queued&(1u<<j))){
        if(m.bench[j].id==id)return 0;
        count++;
    }
    if(count>=5)return 0;
    m.bench[i]=rated(id,pace,strength,shot,defense,technique,iq,skin,hair,style,height,build,cards);
    m.queued|=1u<<i;
    return 1;
}
static int rating(int n){return (int)Clamp((n-45)/11+1,1,5);}
static int attack_south(struct game_state *g,int team){
    return g->vars.teams[team].play_context.pitch_side==PSI_NORTH;
}
static struct lab_pos attack_space(struct game_state *g,int team,v2 p){
    Rectangle f=g->vars.pitch.field;
    float x=timed((p.x-f.x)/f.width),y=timed((p.y-f.y)/f.height);
    return attack_south(g,team)?(struct lab_pos){1-x,y}:(struct lab_pos){x,1-y};
}
static v2 world(struct game_state *g,int team,struct lab_pos p){
    p=lab_orient(p,attack_south(g,team));
    // The engine helper expects Cartesian y (up), while lab_orient returns screen y (down).
    const Rectangle f=g->vars.pitch.field;
    return (v2){f.x+p.x*f.width,f.y+p.z*f.height};
}
static v2 line_position(struct game_state *g,int team,int i){
    return world(g,team,starting_spot(team,i));
}
int lab_match_position(struct game_state *g, struct entity *p, v2 *target) {
    if(!active(g)||entity_player_is_goalie(p))return 0;
    int t=p->player.team_side,i=slot(p);
    *target=m.shape_ready?m.target[t][i]:line_position(g,t,i);
    return 1;
}
static unsigned cards_of(const struct entity *p){
    return profile[p->player.team_side][slot(p)].cards;
}
float lab_match_run_touch(struct game_state *g,entity_id_t id){
    const struct entity *p=active(g)?find(g,id):NULL;
    return p?lab_card_running_touch(cards_of(p)):1.f;
}
float lab_match_ground_pass_lift(struct game_state *g,const struct entity *p){
    return active(g)?lab_card_pass_lift(cards_of(p)):1.f;
}
static int is_forward(enum lab_role r){return r==LAB_WING||r==LAB_ST;}
static int is_mid(enum lab_role r){return r==LAB_CM||r==LAB_HOLD||r==LAB_AM;}
static int is_back(enum lab_role r){return r==LAB_CB||r==LAB_FB||r==LAB_WB;}

static float breakaway(struct game_state *g,int t){
    return m.possession==t ? timed(1.f-(float)(g->time-m.regained[t])/3.4f):0;
}
static int five_plan(int t){return t==TS_HOME?tactic:lab_five_cpu_plan(styles[t]);}
static void plan_five(struct game_state *g,int t,const struct entity *holder){
    const int shape=formation[t];
    const struct lab_style_profile identity=lab_five_identity(styles[t],shape);
    const struct lab_pos ball=attack_space(g,t,g->vars.ball.entity->transform.position);
    struct lab_pos opponents[5];
    float cost[2]={9.f,9.f};
    int left=0,right=0,runner=0;
    float runner_score=-9.f;
    const float spent=(m.possession==t)?fmaxf(0,(float)(g->time-m.regained[t])):0.f;
    const float rotation=spent*.38f;
    for(int i=1;i<5;i++){
        struct entity *p=m.players[t][i];
        opponents[i]=attack_space(g,t,m.players[1-t][i]->transform.position);
        if(p==holder)continue;
        const struct lab_pos pos=attack_space(g,t,p->transform.position);
        const struct lab_role_slot role=role_at(t,i);
        const float playmaker=(cards_of(p)&LAB_CARD_PLAYMAKER)?.05f:0.f;
        if(shape!=LAB_FIVE_PIVOT||i!=4){
            const float dx=fabsf(pos.x-lab_clamp(ball.x-.23f,.09f,.91f));
            const float v=dx+fabsf(pos.z-ball.z+.075f)*.74f-playmaker-(m.support[t]==i?.074f:0.f);
            if(v<cost[0]){cost[0]=v;left=i;}
        }
        const float run=pos.z+(role.role==LAB_ST?.19f:0)+((cards_of(p)&LAB_CARD_RUN)?.07f:0);
        if(run>runner_score){runner_score=run;runner=i;}
    }
    for(int i=1;i<5;i++){
        struct entity *p=m.players[t][i];
        if(i==left||p==holder||(shape==LAB_FIVE_PIVOT&&i==4))continue;
        const struct lab_pos pos=attack_space(g,t,p->transform.position);
        const float playmaker=(cards_of(p)&LAB_CARD_PLAYMAKER)?.05f:0.f;
        const float v=fabsf(pos.x-lab_clamp(ball.x+.23f,.09f,.91f))+
            fabsf(pos.z-ball.z-.065f)*.74f-playmaker-(m.support2[t]==i?.074f:0.f);
        if(v<cost[1]){cost[1]=v;right=i;}
    }
    m.support[t]=left;m.support2[t]=right;m.runner[t]=runner;
    unsigned marked=0;
    for(int i=1;i<5;i++){
        struct lab_five_context c={.ball=ball,.attacking=m.momentum[t],
            .counter=breakaway(g,t),.rotation=rotation,.width=identity.width,
            .cover_depth=-1.f,.cover_lane=.5f,.plan=five_plan(t),.support=i==left?1:i==right?2:0};
        const struct lab_role_slot role=role_at(t,i);
        if(m.momentum[t]<.55f&&role.row==0){
            float best=.44f;
            int threat=0;
            for(int j=1;j<5;j++){
                if(marked&(1u<<j)||opponents[j].z>.62f)continue;
                const float v=fabsf(opponents[j].x-role.lane)+.37f*opponents[j].z;
                if(v<best){best=v;threat=j;}
            }
            if(threat){
                marked|=1u<<threat;
                c.cover_depth=opponents[threat].z;c.cover_lane=opponents[threat].x;
            }
        }
        m.desired[t][i]=world(g,t,lab_five_target(shape,i,c));
    }
}
static void plan_team(struct game_state *g,int t,const struct entity *holder){
    if(ground_mode){plan_five(g,t,holder);return;}
    const int career=master_side(t);
    const struct lab_style_profile identity=tactical_identity(t);
    const float counter=breakaway(g,t);
    const struct lab_pos ball=attack_space(g,t,g->vars.ball.entity->transform.position);
    struct lab_pos opposition[SLOTS];
    float front=1;
    for(int i=1;i<slots();i++){
        struct entity *e=m.players[1-t][i];
        opposition[i]=attack_space(g,t,e->transform.position);
        if(is_back(role_at(1-t,i).role))front=fminf(front,opposition[i].z);
    }
    float support_cost=1e6f, extra_cost=1e6f, runner_cost=1e6f;
    int support=0, support2=0,runner=0;
    for(int i=1;i<slots();i++){
        struct entity *p=m.players[t][i];
        if(p==holder)continue;
        const struct lab_role_slot role=role_at(t,i);
        const struct lab_pos pos=attack_space(g,t,p->transform.position);
        if(is_mid(role.role)){
            float score=fabsf(pos.x-ball.x)*.65f+fabsf(pos.z-ball.z+.075f)+
                fabsf(fabsf(role.lane-ball.x)-.17f)*.38f;
            if(role.role==LAB_AM)score-=styles[t]==LAB_BIANCHI||styles[t]==LAB_CAPELLO?.085f:.019f;
            if(m.support[t]==i)score-=.043f;
            if(cards_of(p)&LAB_CARD_PLAYMAKER)score-=.051f;
            if(score<support_cost){
                extra_cost=support_cost;support2=support;
                support_cost=score;support=i;
            }else if(score<extra_cost){extra_cost=score;support2=i;}
        }
        if(is_forward(role.role)&&!(false_nine_style(t)&&role.role==LAB_ST)){
            const float separation=fabsf(role.lane-ball.x);
            float score=fabsf(separation-.32f-identity.channel*.14f)*.69f+
                fabsf(pos.z-fmaxf(front-.04f,ball.z))*.30f;
            score-=counter*identity.runs*.002f*profile[t][i].pace;
            if(m.runner[t]==i)score-=.047f;
            if(cards_of(p)&LAB_CARD_RUN)score-=.092f;
            score+=(1-m.stamina[t][i])*.17f;
            if(score<runner_cost){runner_cost=score;runner=i;}
        }
    }
    m.support[t]=support;m.support2[t]=identity.triangles>.78f?support2:0;m.runner[t]=runner;
    const float support_side=support&&role_at(t,support).lane>ball.x?1.f:-1.f;
    unsigned marked=0;
    for(int i=1;i<slots();i++){
        const struct lab_role_slot role=role_at(t,i);
        struct lab_shape_context c={.ball=ball,.attacking=m.momentum[t],.front=front,
            .cover_depth=-1,.cover_lane=.5f,.plan=t==TS_HOME&&!career?tactic:0,
            .runner=i==runner,.support=i==support?1:i==m.support2[t]?2:0,
            .wing_go=(role.lane<.5f)==(ball.x<.5f),.identity=&identity,.transition=counter,
            .support_side=i==m.support2[t]?-support_side:(identity.triangles>.78f?support_side:0),
            .false_nine=false_nine_style(t)&&role.role==LAB_ST};
        if(is_back(role.role)&&m.momentum[t]<.72f){
            int threat=0;float best=.51f;
            for(int j=1;j<slots();j++){
                if(marked&(1u<<j))continue;
                const struct lab_pos opp=opposition[j];
                if(opp.z>.52f||fabsf(opp.x-role.lane)>.24f)continue;
                float cost=fabsf(opp.x-role.lane)*.91f+opp.z*.41f+fabsf(opp.x-ball.x)*.17f;
                if(cost<best){best=cost;threat=j;}
            }
            if(threat){
                marked|=1u<<threat;
                c.cover_depth=opposition[threat].z;c.cover_lane=opposition[threat].x;
            }
        }
        const unsigned card=cards_of(m.players[t][i]);
        struct lab_pos target=lab_shape_target(role,c);
        if((card&LAB_CARD_RUN)&&c.runner&&c.attacking>.67f&&!c.false_nine){
            // A runner is chosen inside the club's shape, not sent forward when defending.
            target.z=fminf(.955f,target.z+.052f*c.attacking);
        }
        if((card&LAB_CARD_ANTICIPATE)&&is_back(role.role)&&m.momentum[t]<.5f&&c.cover_depth>=0){
            target.z=lab_mix(target.z,fmaxf(.11f,c.cover_depth-.023f),.21f);
        }
        if(career){
            const struct match_profile *p=&profile[t][i];
            target=lab_master_shape(master_plan,role,c,target,card,p->pace,p->technique,p->iq);
        }
        m.desired[t][i]=world(g,t,target);
    }
}
static int master_pick_presser(struct game_state *g);
void lab_match_prepare_shape(struct game_state *g){
    if(!active(g)||m.phase!=RUN)return;
    struct entity *ball=g->vars.ball.entity,*holder=find(g,g->vars.ball.possession_at_tick_start.entity_id);
    int poss=holder?(int)holder->player.team_side:(int)entity_ball_team_in_possession(ball,g);
    if(holder&&m.possession!=poss&&(poss==TS_HOME||poss==TS_AWAY)){
        if(m.possession>=0)m.lost[m.possession]=g->time;
        m.possession=poss;m.regained[poss]=g->time;
    }
    for(int t=0;t<2;t++){
        const float rate=holder?3.7f+breakaway(g,t)*tactical_identity(t).runs*2.7f:1.55f;
        m.momentum[t]=Lerp(m.momentum[t],t==poss?1.f:0.f,timed(rate*g->dt));
    }
    if(!m.shape_ready||g->time>=m.next_shape){
        for(int t=0;t<2;t++)plan_team(g,t,holder);
        m.master_presser=master_pick_presser(g);
        m.next_shape=g->time+.135;
        if(!m.shape_ready){
            memcpy(m.target,m.desired,sizeof m.target);
            m.shape_ready=1;
        }
    }
    for(int t=0;t<2;t++)for(int i=1;i<slots();i++)
        m.target[t][i]=Vector2Lerp(m.target[t][i],m.desired[t][i],timed(7.5f*g->dt));
}
int lab_match_master_auto_press(struct game_state *g,struct entity *p){
    if(!master_side(TS_HOME)||!active(g)||m.phase!=RUN||!p||
       p->player.team_side!=TS_HOME||entity_player_is_goalie(p)||m.possession!=TS_AWAY||
       p->header.id==g->human_players[0].controlled_player.entity_id)return 0;
    return m.master_presser==slot(p);
}
static int master_pick_presser(struct game_state *g){
    if(!master_side(TS_HOME)||m.possession!=TS_AWAY||
       g->vars.teams[TS_HOME].play_context.player_in_charge_of_pressing!=EID_NOT_VALID)return 0;
    const v2 ball=g->vars.ball.entity->transform.position;
    const float depth=attack_space(g,TS_HOME,ball).z;
    const float elapsed=(float)(g->time-m.lost[TS_HOME]);
    float best=1e6f;int result=0;
    for(int i=1;i<slots();i++){
        const struct entity *p=m.players[TS_HOME][i];
        if(p->header.id==g->human_players[0].controlled_player.entity_id||m.stamina[TS_HOME][i]<.23f)continue;
        const int back=is_back(role_at(TS_HOME,i).role);
        const float run=Vector2Distance(p->transform.position,ball);
        const unsigned card=cards_of(p);
        if(run>lab_master_press_range(master_plan,back,depth,elapsed,card))continue;
        const float cost=run+(back?26.f:0.f)+(1.f-m.stamina[TS_HOME][i])*36.f-
            ((card&LAB_CARD_ANTICIPATE)?10.f:0.f)-(m.master_presser==i?20.f:0.f);
        if(cost<best){best=cost;result=i;}
    }
    return result;
}
int lab_match_press(struct game_state *g,struct entity *p){
    if(!active(g))return 0;
    // The away team dispatches one presser; the rest cover the lanes. Milan's
    // extra presser is still sent with the human button, never taken from the user.
    if(p->player.team_side!=TS_AWAY||entity_player_is_goalie(p))return 0;
    struct entity *ball=g->vars.ball.entity;
    const struct lab_pos b=attack_space(g,TS_AWAY,ball->transform.position);
    const enum lab_role r=role_at(TS_AWAY,slot(p)).role;
    const float dist=Vector2Distance(p->transform.position,ball->transform.position);
    const struct lab_style_profile identity=lab_style_profile(styles[TS_AWAY]);
    if(ground_mode){
        int has_cover=0;
        for(int i=1;i<5;i++){
            const struct entity *spare=m.players[TS_AWAY][i];
            if(p!=spare&&attack_space(g,TS_AWAY,spare->transform.position).z<b.z-.05f){has_cover=1;break;}
        }
        const float lost=m.possession==TS_HOME?(float)(g->time-m.lost[TS_AWAY]):-1.f;
        return lab_five_press(five_plan(TS_AWAY),b.z,dist,lost,identity.press,
            (cards_of(p)&LAB_CARD_ANTICIPATE)!=0,difficulty,has_cover);
    }
    const float base=is_forward(r)&&b.z>.40f?176.f:is_back(r)?(b.z<.34f?136.f:82.f):146.f;
    // A compact block waits until the ball enters its half; a counterpress looks
    // for a quick recovery where possession was just lost, without dragging the entire line out.
    if(styles[TS_AWAY]==LAB_MOURINHO&&b.z>.58f&&dist>43.f)return 0;
    const float recovered=(float)(g->time-m.lost[TS_AWAY]);
    const float counterpress=m.possession==TS_HOME&&recovered>=0&&recovered<2.8f?
        identity.search*(1-recovered/2.8f)*48.f:0;
    const float anticipation=(cards_of(p)&LAB_CARD_ANTICIPATE)&&b.z<.48f ? 18.f:0.f;
    return dist<(base*identity.press+counterpress+anticipation)*lab_level_press(difficulty);
}
static float carry_lane(struct game_state *g,const v2 defenders[SLOTS],v2 from,v2 dir,float length){
    const Rectangle f=g->vars.pitch.field;
    const float x=dir.x>=0?f.x+f.width-11-from.x:f.x+11-from.x;
    const float y=dir.y>=0?f.y+f.height-10-from.y:f.y+10-from.y;
    if(fabsf(dir.x)>.01f)length=fminf(length,x/dir.x);
    if(fabsf(dir.y)>.01f)length=fminf(length,y/dir.y);
    if(length<15)return 0;
    float clearance=fminf(74.f,length+12.f);
    for(int k=0;k<slots();k++){
        const v2 relative=Vector2Subtract(defenders[k],from);
        const float u=Vector2DotProduct(relative,dir);
        if(u<-5.f||u>length+48.f)continue;
        clearance=fminf(clearance,Vector2Length(Vector2Subtract(relative,
            Vector2Scale(dir,Clamp(u,10,length)))));
    }
    return clearance;
}
static float shot_lane_to(const v2 defenders[SLOTS],v2 start,v2 goal){
    const v2 line=Vector2Subtract(goal,start);
    const float len=fmaxf(1,Vector2LengthSqr(line));
    float room=100.f;
    for(int k=1;k<slots();k++){
        const v2 d=Vector2Subtract(defenders[k],start);
        const float u=Vector2DotProduct(d,line)/len;
        if(u>.02f&&u<.95f)
            room=fminf(room,Vector2Length(Vector2Subtract(d,Vector2Scale(line,u))));
    }
    return room;
}
// Only the competitive CPU carrier uses this. All sides threaten goal,
// while team identity and actual player strengths decide how they get there.
int lab_match_on_ball(struct game_state *g,struct entity *p,v2 goal,struct player_ai_decision *out){
    if(!active(g)||m.phase!=RUN||p->player.team_side!=TS_AWAY||entity_player_is_goalie(p))return 0;
    const int i=slot(p), shape=formation[TS_AWAY];
    const struct match_profile *player=&profile[TS_AWAY][i];
    const unsigned cards=cards_of(p);
    const float energy=m.stamina[TS_AWAY][i], counter=breakaway(g,TS_AWAY);
    const struct lab_style_profile identity=ground_mode?lab_five_identity(styles[TS_AWAY],shape):lab_style_profile(styles[TS_AWAY]);
    const v2 here=p->transform.position;
    const struct lab_pos src=attack_space(g,TS_AWAY,here);
    const v2 toward=Vector2Subtract(goal,here), forward=Vector2Normalize(toward);
    const float distance=Vector2Length(toward), offset=fabsf(src.x-.5f);
    const struct entity *ball=g->vars.ball.entity;
    const float age=(float)(g->time-ball->ball.first_player_possession_time);
    const v2 velocity=p->physics.velocity;
    const v2 facing=Vector2LengthSqr(velocity)>100?Vector2Normalize(velocity):ORIENTATION_VECTORS[p->sprite.orientation];
    float pressure=260.f;
    v2 nearest=here, defenders[SLOTS];
    for(int k=0;k<slots();k++){
        const struct entity *opp=m.players[TS_HOME][k];
        defenders[k]=opp->transform.position;
        const float gap=Vector2Distance(here,defenders[k]);
        if(gap<pressure){pressure=gap;nearest=defenders[k];}
    }
    const float ready=lab_style_scan(identity,difficulty,player->iq,pressure,counter);
    const float range=lab_attacking_range(identity,player->shot,player->technique,
        !!(cards&LAB_CARD_LONG_SHOT),ground_mode,difficulty);
    out->state=PAS_SET_STEERING;
    out->action=PAAD_NO_ACTION;
    if(distance<range+18.f){
        // Compare both sides of the goal against defenders and keeper.
        v2 target=goal;
        float best=-1e9f, lane=0;
        for(int k=-1;k<=1;k++){
            const v2 aim={goal.x+k*g->vars.pitch.goal_width*.28f,goal.y};
            const float clear=shot_lane_to(defenders,ball->transform.position,aim);
            const float grade=fminf(clear,55.f)*.72f+
                fminf(47.f,fabsf(aim.x-defenders[0].x))*(distance<120?.75f:.51f)-(k==0?1.f:0);
            if(grade>best){best=grade;lane=clear;target=aim;}
        }
        const float angle=fabsf(Vector2Angle(facing,Vector2Subtract(target,here)));
        if(lab_attacking_shot(distance,range,lane,angle,offset,pressure,age,ready,energy)){
            out->action=PAAD_SHOOT;
            // Native charge starts overhitting the ball above 80%; a
            // controlled strike stays below that threshold.
            out->power=Clamp(.47f+distance*(ground_mode?.00165f:.00120f)+player->shot*.0017f,.59f,.80f);
            out->steering=Vector2Scale(Vector2Normalize(Vector2Subtract(target,ball->transform.position)),
                .49f+.13f*timed(distance/range));
            return 1;
        }
    }

    const float length=ground_mode?52.f:72.f;
    const float can_dribble=lab_unit((player->technique-57)*.022f+((cards&LAB_CARD_DRIBBLE)?.43f:0));
    const float wing=src.x>.5f?1.f:-1.f;
    const float depth=fminf(.982f,src.z+(ground_mode?.13f:.085f));
    const float width=Clamp(src.x+wing*identity.channel*.15f,.12f,.88f);
    const v2 channel=Vector2Normalize(Vector2Subtract(world(g,TS_AWAY,(struct lab_pos){width,depth}),here));
    const v2 preferred=src.z>.73f?forward:Vector2Normalize(Vector2Lerp(forward,channel,.36f));
    const float straight_room=carry_lane(g,defenders,here,forward,length);
    float carry_room=straight_room, best_carry=-1e9f;
    v2 move=forward;
    static const float options[]={0,-.32f,.32f,-.65f,.65f,-.91f,.91f};
    const int lanes=pressure<105.f?7:3;
    for(int k=0;k<lanes;k++){
        const v2 route=Vector2Rotate(preferred,options[k]);
        const float space=carry_lane(g,defenders,here,route,length);
        const float progress=Vector2DotProduct(route,forward);
        const float value=fminf(space,59.f)*(1.f+can_dribble*.17f)+progress*37.f+
            fmaxf(0,Vector2DotProduct(route,facing))*3.f-fabsf(options[k])*4.f;
        if(value>best_carry){best_carry=value;carry_room=space;move=route;}
    }
    const int take_on=pressure>19.f&&pressure<105.f&&energy>.25f&&carry_room>21.f&&
        carry_room>straight_room+7.f&&Vector2DotProduct(Vector2Subtract(nearest,here),forward)>1.f&&
        age>.16f&&(can_dribble>.52f||lab_card_dribble_chance(cards,age,pressure,carry_room,energy));
    const float release=ready*((cards&LAB_CARD_PLAYMAKER)?.87f:1.f)+
        (((cards&LAB_CARD_HOLD)&&pressure<40.f)?.11f:0.f);
    if(age>=release){
        // The safe open carry has real value, so a safe pass is not
        // automatically a better choice. A threatening runner can beat it.
        float best=(carry_room>33.f?112.f+fminf(carry_room,65.f)*.48f:54.f+carry_room*.78f)
            +take_on*(12.f+can_dribble*17.f)-identity.triangles*11.f
            -counter*identity.runs*9.f-(pressure<48.f?17.f:0.f);
        struct entity *pick=NULL;
        for(int j=1;j<slots();j++){
            struct entity *other=m.players[TS_AWAY][j];
            if(j==i||other->player.state_machine.current_state!=PS_NORMAL)continue;
            const v2 dest=other->transform.position, diff=Vector2Subtract(dest,here);
            const float len2=Vector2LengthSqr(diff);
            const float low=40.f-identity.triangles*12.f;
            if(len2<low*low||len2>identity.range*identity.range)continue;
            const float len=sqrtf(len2);
            const struct lab_pos pos=attack_space(g,TS_AWAY,dest);
            const float advance=pos.z-src.z, lateral=fabsf(pos.x-src.x);
            if(advance<-.035f&&(pressure>=56.f||carry_room>=34.f))continue;
            float open2=93.f*93.f,lane2=88.f*88.f;
            for(int k=1;k<slots();k++){
                const v2 d=Vector2Subtract(defenders[k],here);
                open2=fminf(open2,Vector2LengthSqr(Vector2Subtract(defenders[k],dest)));
                const float u=Vector2DotProduct(d,diff)/len2;
                if(u>.025f&&u<.975f)
                    lane2=fminf(lane2,Vector2LengthSqr(Vector2Subtract(d,Vector2Scale(diff,u))));
            }
            const float open=sqrtf(open2), lane=sqrtf(lane2);
            const float lane_min=difficulty==2?18.f:21.f;
            if(lane<lane_min||open<(difficulty==0?32:25)||
               !lab_attacking_retreat(advance,pressure,carry_room,open,lateral))continue;
            const int support=j==m.support[TS_AWAY]||j==m.support2[TS_AWAY];
            const int playmaker=role_at(TS_AWAY,j).role==LAB_AM;
            float score=lab_style_pass_rating(identity,difficulty,lane,open,advance,
                lateral,len,support,pressure,counter,playmaker)+
                lab_attacking_pass_utility(advance,lateral,age,pressure,carry_room,identity);
            if(cards&LAB_CARD_PLAYMAKER)score+=5.f+lane*.036f+fmaxf(0,advance)*18.f;
            if((cards_of(other)&LAB_CARD_RUN)&&j==m.runner[TS_AWAY]&&advance>.065f)score+=12.f;
            if((cards_of(other)&LAB_CARD_HOLD)&&len<146&&pressure<60)score+=7.f;
            if(ground_mode&&shape==LAB_FIVE_PIVOT&&j==4&&lane>28&&advance>.045f)score+=12.f;
            if(ground_mode&&shape==LAB_FIVE_ROTATION&&support)score+=6.f;
            if(other->header.id==ball->ball.last_play_entity_id&&advance<.025f&&pressure>32)
                score-=29.f; // don't give it straight back as the default next touch
            if(score>best){best=score;pick=other;}
        }
        if(pick){
            out->action=PAAD_PASS;
            out->target_entity_id=pick->header.id;
            out->power=.13f+.27f*timed(Vector2Distance(here,pick->transform.position)/270.f)+
                .045f*identity.runs*counter;
            out->steering=Vector2Normalize(Vector2Subtract(pick->transform.position,here));
            return 1;
        }
    }

    if(carry_room<19.f&&pressure<46.f){
        const v2 shield=Vector2Normalize(Vector2Subtract(here,nearest));
        move=Vector2Normalize(Vector2Lerp(move,shield,(cards&LAB_CARD_HOLD)?.64f:.43f));
    }
    const float pace=carry_room>43.f?.85f:take_on?.77f:carry_room>24.f?.64f:.46f;
    const float first=age<ready*.60f?.10f:0.f;
    out->steering=Vector2Scale(move,timed(pace-first+.13f*identity.runs*counter+
        player->technique*.00055f-(1.f-energy)*.14f));
    return 1;
}
float lab_match_shot(struct game_state *g, entity_id_t id){
    if(!active(g))return 1;
    struct entity *p=find(g,id);
    if(!p)return 1;
    const int t=p->player.team_side,i=slot(p);
    const v2 goal=g->vars.pitch.goal[g->vars.teams[1-t].play_context.pitch_side].center;
    const float distance=Vector2Distance(goal,p->transform.position);
    return (.70f+lab_dev_attr(profile[t][i].id,DA_SHOT,profile[t][i].shot)*.0041f)*(.92f+.08f*m.stamina[t][i])*
        lab_card_long_force(cards_of(p),distance);
}
static void set_pos(struct entity *e,v2 p) {
    e->transform.position=p;
    e->physics.velocity=(v2){0};
    e->physics.accel=(v2){0};
}
static struct entity *closest(int team, v2 pos, int keeper) {
    struct entity *best=NULL;
    float dist=1e12f;
    for(int i=keeper?0:1;i<slots();i++) {
        struct entity *p=m.players[team][i];
        float d=Vector2DistanceSqr(p->transform.position,pos);
        if(d<dist){best=p;dist=d;}
    }
    return best;
}
static void ball_at(struct game_state *g,v2 p,float h) {
    struct entity *b=g->vars.ball.entity;
    if(b->ball.state_machine.current_state==BS_GK_HANDS)
        state_machine_ball_fire(&b->ball.state_machine,BT_RELEASED,g);
    entity_ball_set_position_and_velocity(b,(v3){p.x,h,p.y},(v3){0});
    b->physics3d.accel=(v3){0};
    b->ball.after_touch.active=false;
    b->ball.last_touch_entity_id=b->ball.last_play_entity_id=b->ball.pass_target_entity_id=EID_NOT_VALID;
    b->ball.last_play_type=BPT_NONE;
    b->ball.not_pickable_by=0;
    b->ball.last_loose_time=g->time;
    g->vars.ball.future_goal.available=false;
    b->ball.previous_position=(v3){p.x,h,p.y};
    for(int j=0;j<2;j++)g->vars.pitch.goal[j].entity->goal.scored=false;
    g->gameplay.state_machine.current_state=FS_PLAY;
}
static void line_up(struct game_state *g){
    m.shape_ready=0;
    m.next_shape=0;
    m.possession=-1;
    for(int t=0;t<2;t++){
        m.momentum[t]=.5f;m.runner[t]=m.support[t]=m.support2[t]=0;
        m.regained[t]=m.lost[t]=g->time-10;
    }

    for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
        struct entity *p=m.players[t][i];
        m.marks[t][i]=line_position(g,t,i);
        set_pos(p,m.marks[t][i]);
        if(i==0){
            p->player.state_machine.current_state=PS_GOALIE;
            p->goalie.state_machine.current_state=GS_PROTECT_GOAL;
            memset(&p->goalie.state_machine.state_data,0,sizeof p->goalie.state_machine.state_data);
        }else{
            p->player.state_machine.current_state=PS_NORMAL;
            memset(&p->player.state_machine.state_data,0,sizeof p->player.state_machine.state_data);
        }
        p->sprite.orientation=g->vars.teams[t].play_context.pitch_side==PSI_NORTH?SO_DOWN:SO_UP;
    }
}
static v2 field_inset(Rectangle f,v2 p) {
    return (v2){Clamp(p.x,f.x+12,f.x+f.width-12),Clamp(p.y,f.y+12,f.y+f.height-12)};
}
static float restart_clearance(int kind) {
    if(ground_mode)return kind==THROW?20:kind==PENALTY?70:kind==KICKOFF||kind==FREEKICK||kind==CORNER||kind==GOALKICK?56:0;
    return kind==THROW?2.f*PIXELS_PER_METER:kind==KICKOFF||kind==FREEKICK||kind==CORNER||kind==GOALKICK?
        9.15f*PIXELS_PER_METER:kind==PENALTY?125:0;
}
static v2 outside_ball(Rectangle f,v2 x,v2 ball,float clearance) {
    x=field_inset(f,x);
    if(clearance<=0||Vector2DistanceSqr(x,ball)>=clearance*clearance)return x;
    v2 d=Vector2Subtract(x,ball);
    float base=Vector2LengthSqr(d)>1?atan2f(d.y,d.x):atan2f(f.y+f.height*.5f-ball.y,f.x+f.width*.5f-ball.x);
    // Near the lines, rotate a proposed spot *into* the pitch rather than
    // clamping someone back inside the excluded circle.
    for(int k=0;k<37;k++){
        float angle=base+(k%2?1:-1)*((k+1)/2)*.174533f;
        v2 p={ball.x+cosf(angle)*(clearance+1),ball.y+sinf(angle)*(clearance+1)};
        if(p.x>=f.x+12&&p.x<=f.x+f.width-12&&p.y>=f.y+12&&p.y<=f.y+f.height-12)return p;
    }
    return x;
}
struct restart_shape {
    v2 pos[2][SLOTS], camera;
    unsigned reserved[2], wall;
    int taker, outlet, count, sequence[2*SLOTS];
};
static void stage_spot(struct restart_shape *s,int side,int n,v2 p){
    if(!(s->reserved[side]&(1u<<n)))s->sequence[s->count++]=side*SLOTS+n;
    s->pos[side][n]=p;s->reserved[side]|=1u<<n;
}
static int ranked_slot(struct restart_shape *s,int side,int forward){
    float best=-1e9f;int result=0;
    for(int i=1;i<slots();i++)if(!(s->reserved[side]&(1u<<i))){
        struct lab_pos base=starting_spot(side,i);
        float score=(forward?base.z:-base.z)-.13f*fabsf(base.x-.5f);
        if(score>best){best=score;result=i;}
    }
    return result;
}
static int near_slot(struct restart_shape *s,int side,v2 target,int for_wall){
    float best=1e9f;int result=0;
    for(int i=1;i<slots();i++)if(!(s->reserved[side]&(1u<<i))){
        const enum lab_role role=role_at(side,i).role;
        float score=Vector2Distance(s->pos[side][i],target);
        if(for_wall)score+=is_back(role)?88:role==LAB_HOLD||role==LAB_CM?-28:0;
        if(score<best){best=score;result=i;}
    }
    return result;
}
static int skilled_taker(struct restart_shape *s,int side,v2 spot,int kind) {
    int result=0;float best=-1e9f;
    for(int i=1;i<slots();i++){
        struct match_profile *p=&profile[side][i];
        float score=.81f*p->technique+(kind==FREEKICK?.47f*p->shot:.25f*p->iq);
        score-=Vector2Distance(spot,s->pos[side][i])*.065f;
        if(score>best){best=score;result=i;}
    }
    return result;
}
static void restart_spacing(struct restart_shape *s,Rectangle f,int att,int kind,v2 ball){
    const int def=1-att;
    const float clearance=restart_clearance(kind);
    // Taker, wall and marked outlets keep their reserved positions. Reflow
    // any overlapping formation players around those anchors.
    v2 laid[2*SLOTS];int count=0, ordered[2*SLOTS];int total=0;
    for(int i=0;i<s->count;i++)ordered[total++]=s->sequence[i];
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++)if(!(s->reserved[t]&(1u<<i)))ordered[total++]=t*SLOTS+i;
    for(int ix=0;ix<total;ix++){
        const int t=ordered[ix]/SLOTS,i=ordered[ix]%SLOTS;
        if(t==att&&i==s->taker){
            laid[count++]=s->pos[t][i];continue; // a thrower stands off the touchline
        }
        const float gap=t==def?(i==0&&kind==PENALTY?0:clearance):i==s->outlet?20:23;
        v2 base=outside_ball(f,s->pos[t][i],ball,gap), result=base;
        for(int p=0;p<57;p++){
            v2 v=base;
            if(p){
                float angle=p*2.39996323f, radius=17.f+7.f*((p-1)/8);
                v=outside_ball(f,Vector2Add(base,(v2){cosf(angle)*radius,sinf(angle)*radius}),ball,gap);
            }
            if(kind==KICKOFF){
                // Players stay in their own half until the ball moves.
                float sign=s->pos[t][0].y>ball.y?1:-1;
                if((v.y-ball.y)*sign<7)continue;
            }
            int free=1;
            for(int j=0;j<count;j++)if(Vector2DistanceSqr(v,laid[j])<17*17){free=0;break;}
            if(free){result=v;break;}
        }
        laid[count++]=s->pos[t][i]=result;
    }
}

static struct restart_shape restart_layout(struct game_state *g,int kind,int att,v2 ball){
    const int def=1-att;
    Rectangle f=g->vars.pitch.field;
    v2 mid=g->vars.pitch.midfield_spot;
    const float dir=attack_south(g,att)?1.f:-1.f;
    const float flank=ball.x<mid.x?-1.f:1.f;
    const v2 goal=g->vars.pitch.goal[g->vars.teams[def].play_context.pitch_side].center;
    const float distance_to_goal=Vector2Distance(ball,goal);
    struct restart_shape s={.camera=ball};
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++)s.pos[t][i]=line_position(g,t,i);
    if(ground_mode&&kind!=KICKOFF){
        // Five-a-side set pieces reserve at most as many places as there
        // are players. A keeper is never staged in the defensive wall.
        s.taker=kind==GOALKICK?0:kind==THROW?near_slot(&s,att,ball,0):skilled_taker(&s,att,ball,kind);
        if(kind==THROW)stage_spot(&s,att,s.taker,(v2){ball.x+flank*9,ball.y});
        else if(kind==CORNER)stage_spot(&s,att,s.taker,(v2){ball.x,ball.y+dir*6});
        else stage_spot(&s,att,s.taker,(v2){ball.x,ball.y-dir*9});
        if(kind==PENALTY){
            stage_spot(&s,def,0,Vector2Add(goal,(v2){0,-dir*6}));
        }else{
            v2 outlet=field_inset(f,kind==CORNER?Vector2Add(goal,(v2){-flank*28,-dir*75}):
                Vector2Add(ball,(v2){-flank*63,dir*68}));
            s.outlet=near_slot(&s,att,outlet,0);
            stage_spot(&s,att,s.outlet,outlet);
            if(kind==FREEKICK&&distance_to_goal<240){
                const v2 toward=Vector2Normalize(Vector2Subtract(goal,ball));
                const v2 normal={-toward.y,toward.x};
                const v2 wall=Vector2Add(ball,Vector2Scale(toward,59));
                for(int j=0;j<2;j++){
                    v2 p=outside_ball(f,Vector2Add(wall,Vector2Scale(normal,j?10:-10)),ball,56);
                    const int marker=near_slot(&s,def,p,1);
                    s.wall|=1u<<marker;
                    stage_spot(&s,def,marker,p);
                }
            }else if(kind==CORNER){
                v2 near_post=Vector2Add(goal,(v2){flank*26,-dir*22});
                stage_spot(&s,def,0,near_post);
                v2 cover=Vector2Add(outlet,(v2){flank*17,dir*15});
                stage_spot(&s,def,near_slot(&s,def,cover,0),cover);
            }
        }
        s.camera=Vector2Lerp(ball,mid,.26f);
        restart_spacing(&s,f,att,kind,ball);
        return s;
    }
    if(kind==KICKOFF){
        s.taker=ranked_slot(&s,att,1);
        stage_spot(&s,att,s.taker,(v2){ball.x-5,ball.y-dir*8});
        s.outlet=ranked_slot(&s,att,1);
        stage_spot(&s,att,s.outlet,(v2){ball.x+27,ball.y-dir*11});
        for(int i=1;i<slots();i++){
            // Push the front line up from the dress rehearsal positions into
            // both halves, leaving just the two kickers inside the centre circle.
            const float p=(s.pos[att][i].y-ball.y)*-dir;
            if(!(s.reserved[att]&(1u<<i))&&p<(ground_mode?88.f:145.f)){
                s.pos[att][i].x=mid.x+(s.pos[att][i].x-mid.x)*1.12f;
                s.pos[att][i].y=ball.y-dir*(ground_mode?80.f:132.f);
            }
            float q=(s.pos[def][i].y-ball.y)*dir;
            if(q<(ground_mode?104:170))s.pos[def][i].y=ball.y+dir*fmaxf(ground_mode?64:104,q*.72f);
        }
    }else{
        // Rebuild every role around the relevant part of the pitch, even for
        // players far from the ball; never inherit the interrupted sprint.
        const float advance=Clamp((ball.y-mid.y)*dir/(f.height*.5f),-1.f,1.f);
        for(int t=0;t<2;t++)for(int i=1;i<slots();i++){
            const float y=s.pos[t][i].y;
            if(kind==CORNER)
                s.pos[t][i].y=y+dir*(t==att?226:55);
            else if(kind==THROW||kind==FREEKICK)
                s.pos[t][i].y=y+dir*(t==att?125+advance*231:-122+advance*192);
            else if(kind==GOALKICK)
                s.pos[t][i].y=y-dir*(t==att?62:93);
            s.pos[t][i].x=mid.x+(s.pos[t][i].x-mid.x)*(kind==THROW?.81f:.91f)
                +(kind==THROW?flank*97:kind==FREEKICK?Clamp(ball.x-mid.x,-240,240)*.20f:0);
            s.pos[t][i]=field_inset(f,s.pos[t][i]);
        }
        s.taker=kind==GOALKICK?0:kind==THROW?near_slot(&s,att,ball,0):skilled_taker(&s,att,ball,kind);
        if(kind==FREEKICK&&m.practice)s.taker=(int)Clamp(free_practice.taker,1,slots()-1);
        if(kind==THROW||kind==CORNER)stage_spot(&s,att,s.taker,(v2){ball.x+flank*10,ball.y-dir*(kind==CORNER?-4:0)});
        else stage_spot(&s,att,s.taker,(v2){ball.x,ball.y-dir*10});
        if(kind==THROW){
            // Short along the line, diagonal infield, and one safe option behind.
            const v2 offsets[3]={{-flank*43,dir*76},{-flank*103,dir*11},{-flank*50,-dir*68}};
            for(int j=0;j<3;j++){
                v2 p=field_inset(f,Vector2Add(ball,offsets[j]));
                int a=near_slot(&s,att,p,0);
                if(!j)s.outlet=a;
                stage_spot(&s,att,a,p);
                v2 d=outside_ball(f,Vector2Add(p,(v2){-flank*(j==2?23:16),dir*(j==2?17:24)}),ball,23);
                stage_spot(&s,def,near_slot(&s,def,d,0),d);
            }
            s.camera=Vector2Add(ball,(v2){-flank*81,dir*26});
        }else if(kind==CORNER){
            // Front post, penalty spot, far post, cut-back and edge of box.
            const v2 runs[5]={{flank*55,-dir*51},{flank*7,-dir*105},{-flank*110,-dir*70},
                {flank*173,-dir*122},{-flank*47,-dir*182}};
            for(int j=0;j<5;j++){
                v2 p=Vector2Add(goal,runs[j]);
                int i=ranked_slot(&s,att,1);
                if(j==1)s.outlet=i;
                stage_spot(&s,att,i,p);
                v2 d=Vector2Add(p,(v2){-flank*(j%2?16:21),dir*(j%2?16:23)});
                stage_spot(&s,def,ranked_slot(&s,def,0),d);
            }
            stage_spot(&s,def,0,Vector2Add(goal,(v2){flank*23,-dir*23}));
            s.camera=(v2){ball.x-flank*181,ball.y-dir*50};
        }else if(kind==FREEKICK){
            const int count=m.practice?free_practice.wall:distance_to_goal<255?5:distance_to_goal<370?4:distance_to_goal<580?3:2;
            const v2 towards=Vector2Normalize(Vector2Subtract(goal,ball)), normal={-towards.y,towards.x};
            const v2 wall=Vector2Add(ball,Vector2Scale(towards,9.3f*PIXELS_PER_METER));
            for(int j=0;j<count;j++){
                v2 p=Vector2Add(wall,Vector2Scale(normal,((float)j-(count-1)*.5f)*20.f));
                p=outside_ball(f,p,ball,restart_clearance(kind));
                const int marker=near_slot(&s,def,p,1);
                s.wall|=1u<<marker;
                stage_spot(&s,def,marker,p);
            }
            if(distance_to_goal<435){
                const v2 lanes[4]={{flank*127,-dir*120},{-flank*73,-dir*131},{-flank*146,-dir*87},{flank*22,-dir*184}};
                for(int j=0;j<4;j++){
                    v2 p=outside_ball(f,Vector2Add(goal,lanes[j]),ball,36);
                    int a=ranked_slot(&s,att,1);
                    stage_spot(&s,att,a,p);
                    v2 d=outside_ball(f,Vector2Add(p,(v2){j%2?14:-20,dir*28}),ball,restart_clearance(kind)+1);
                    stage_spot(&s,def,ranked_slot(&s,def,0),d);
                }
                stage_spot(&s,def,0,Vector2Add(goal,(v2){-flank*24,-dir*17}));
            }
            v2 support=field_inset(f,Vector2Add(ball,(v2){-flank*76,-dir*32}));
            s.outlet=near_slot(&s,att,support,0);
            stage_spot(&s,att,s.outlet,support);
            s.camera=Vector2Add(ball,Vector2Scale(towards,83));
        }else if(kind==PENALTY){
            stage_spot(&s,def,0,Vector2Add(goal,(v2){0,-dir*5}));
        }
    }
    restart_spacing(&s,f,att,kind,ball);
    return s;
}
static struct lab_body body_for(const struct match_profile *c){
    struct lab_body b=lab_body_profile(c->height,c->build);
    if(ground_mode){
        b.wide=1.f+(b.wide-1.f)*1.62f;b.tall=1.f+(b.tall-1.f)*1.52f;
        b.mass=1.f+(b.mass-1.f)*1.82f;b.turn=1.f+(b.turn-1.f)*1.64f;
        b.radius=1.f+(b.radius-1.f)*1.45f;
    }
    return b;
}
static struct lab_ground_contact contact_at(const struct game_state *g,v2 p) {
    const Rectangle f=g->vars.pitch.field;
    return lab_surface(lab_match_ground_mode(g),(p.x-f.x)/f.width,(p.y-f.y)/f.height);
}
void lab_match_ground_roll(struct game_state *g, v3 p,v3 v,f32 radius, f32 *resistance, f32 *cr,v3 *a){
    const int mode=lab_match_ground_mode(g);
    if(!mode)return;
    const struct lab_ground_contact s=contact_at(g,(v2){p.x,p.z});
    *resistance*=s.roll;*cr=s.bounce;
    if(s.drift>0&&p.y<=radius+.15f){
        // Small, spatially coherent deflections off ruts and longer grass.
        const Rectangle f=g->vars.pitch.field;
        const float u=(p.x-f.x)/f.width, w=(p.z-f.y)/f.height;
        const float speed=sqrtf(v.x*v.x+v.z*v.z);
        const float bump=s.drift*fminf(speed/34.f,4.4f);
        a->x+=bump*(sinf(w*32.f+u*7.f)+.48f*sinf(u*44.f-w*22.f));
        a->z+=bump*(sinf(u*31.f-w*13.f)+.42f*sinf(w*43.f+u*16.f));
    }
}
void lab_match_ground_bounce(struct game_state *g,v3 *p,v3 *v, f32 radius){
    const int mode=lab_match_ground_mode(g);
    if(mode!=LAB_GROUND_CONCRETE&&mode!=LAB_GROUND_TURF)return;
    if(!lab_guided_predicting(g)&&(g->gameplay.state_machine.current_state!=FS_PLAY || m.phase!=RUN))return;
    const Rectangle f=g->vars.pitch.field;
    lab_ground_bank(mode,f.x,f.x+f.width,f.y,f.y+f.height,g->vars.pitch.goal_width,
        g->vars.pitch.goal_height,radius,&p->x,&p->y,&p->z,&v->x,&v->y,&v->z);
}
void lab_match_ground_keep_in(struct game_state *g,struct entity *p){
    const int mode=lab_match_ground_mode(g);
    if(m.phase!=RUN || (mode!=LAB_GROUND_CONCRETE&&mode!=LAB_GROUND_TURF))return;
    entity_player_keep_inside_pitch(p,g);
}
static void match_condition(int t,int i,int on_ball){
    struct entity *p=m.players[t][i];
    const struct player_constants *base=&m.base[t][i];
    const float energy=m.stamina[t][i], tired=1-energy;
    p->player.constants.run_max_velocity=base->run_max_velocity*(1-tired*.24f);
    p->player.constants.control_max_velocity=base->control_max_velocity*(1-tired*.20f);
    p->player.constants.movement_force=base->movement_force*(1-tired*.18f);
    p->player.constants.accel_ramp_up=base->accel_ramp_up*(1-tired*.22f);
    const float shield=lab_card_shield(cards_of(p),on_ball);
    p->physics.mass=base->mass*shield;
    p->player.constants.control_radius=base->control_radius*(1-tired*.08f)*(1.f+(shield-1.f)*.60f);
    p->player.constants.reaction_time=base->reaction_time*(1+tired*.36f);
}
static void apply_profile(struct game_state *g,int t,int i){
    struct entity *p=m.players[t][i];
    const struct match_profile *c=&profile[t][i];
    const int speed=lab_dev_attr(c->id,DA_SPEED,c->pace);
    const int strength=lab_dev_attr(c->id,DA_STRENGTH,c->strength);
    p->player.characteristics=(struct player_characteristics){rating(speed),
        rating((speed+c->technique)/2),rating(strength),rating(strength)};
    entity_player_recompute_constants(p,g);
    const struct lab_body body=body_for(c);
    struct player_constants *physical=&p->player.constants;
    const float new_mass=Clamp(physical->mass*body.mass,46,116);
    const float mass_ratio=new_mass/physical->mass;
    physical->mass=p->physics.mass=new_mass;
    // Maintain identical maximum speed for identical pace ratings; the
    // change is felt when starting, braking and changing direction.
    physical->movement_force*=mass_ratio*body.turn;
    physical->drag*=mass_ratio*body.turn;
    physical->accel_ramp_up*=body.turn;
    physical->decel_ramp_down*=body.turn;
    if(dev_enabled){
        const int id=c->id;
        physical->run_max_velocity*=.88f+speed*.0018f;
        physical->movement_force*=.72f+lab_dev_attr(id,DA_ACCEL,c->pace)*.0043f;
        physical->accel_ramp_up*=.73f+lab_dev_attr(id,DA_ACCEL,c->pace)*.0041f;
        physical->control_max_velocity*=.79f+lab_dev_attr(id,DA_DRIBBLE,c->technique)*.0030f;
    }
    physical->control_height*=1.f+.024f*c->height;
    p->collider.colliders[PCT_BODY].props.circle.radius=PLAYER_COLLIDER_BODY_RADIUS*body.radius;
    p->collider.colliders[PCT_HEADER].props.circle.radius=PLAYER_COLLIDER_HEADER_RADIUS*(1.f+.035f*c->height);
    p->player.constants.control_radius*=.76f+lab_dev_attr(c->id,DA_CONTROL,c->technique)*.0035f;
    p->player.constants.reaction_time*=(1.28f-lab_dev_attr(c->id,DA_POSITION,c->iq)*.006f)*lab_card_def_reaction(c->cards);
    p->player.constants.goalie_reaction_time*=(1.28f-lab_dev_attr(c->id,DA_KEEP,c->defense)*.006f)*lab_card_gk_reaction(c->cards);
    if(t==TS_AWAY){
        const float reaction=difficulty==0?1.28f:difficulty==2?.80f:1.f;
        p->player.constants.reaction_time*=reaction;
        p->player.constants.goalie_reaction_time*=reaction;
    }
    p->collider.colliders[PCT_TACKLE_SENSOR].props.circle.radius=m.sensor[t][i]*(.86f+c->defense*.0024f);
    m.base[t][i]=p->player.constants;
    m.stamina[t][i]=dev_energy(c->id);
}
static void apply_substitutions(struct game_state *g){
    for(int i=0;i<slots();i++)if(m.queued&(1u<<i)){
        struct entity *p=m.players[TS_HOME][i];
        m.last_out=profile[TS_HOME][i].id;
        profile[TS_HOME][i]=m.bench[i];
        m.last_in=profile[TS_HOME][i].id;
        m.used|=player_bit(m.last_in);
        m.substitutions++;
        apply_profile(g,TS_HOME,i);
        set_pos(p,p->transform.position);
        if(!entity_player_is_goalie(p)){
            p->player.state_machine.current_state=PS_NORMAL;
            memset(&p->player.state_machine.state_data,0,sizeof p->player.state_machine.state_data);
        }
    }
    m.queued=0;
}
static int finish_live_animation(const struct entity *p){
    switch(p->player.state_machine.current_state){
    case PS_HEADER:case PS_TACKLE:case PS_SLIDING_TACKLE:case PS_FALL:case PS_TACKLED_RUN:return 1;
    case PS_GOALIE:
        switch(p->goalie.state_machine.current_state){
        case GS_DIVE:case GS_JUMP:case GS_SMOTHER:case GS_PARRY:case GS_THROW:return 1;
        default:break;
        }
        break;
    default:break;
    }
    return 0;
}
int lab_match_skip_native_motion(const struct game_state *g,const struct entity *p){
    return g->gameplay.mode==GPM_MATCH&&m.native_settling&&!finish_live_animation(p);
}
static v2 change_velocity(v2 have,v2 want,float max_delta){
    v2 d=Vector2Subtract(want,have);
    float len=Vector2Length(d);
    return len>max_delta?Vector2Add(have,Vector2Scale(d,max_delta/len)):want;
}
static void restart_player_motion(struct game_state *g,int side,int i,float dt){
    struct entity *p=m.players[side][i];
    // Their sliding, falling, header or save animates through its native
    // state, and runs its own friction and recovery before they may get up.
    if(finish_live_animation(p))return;
    if(p->player.state_machine.current_state==PS_NORMAL &&
        p->player.state_machine.state_data.normal.dribble.active &&
        m.staging_time<.29f){
        // Keep the last stride/skid pose and let the existing velocity bleed off.
        p->physics.velocity=change_velocity(p->physics.velocity,(v2){0},dt*280);
        p->transform.position=Vector2Add(p->transform.position,Vector2Scale(p->physics.velocity,dt));
        return;
    }
    const v2 mark=m.staged_positions[side][i];
    v2 here=p->transform.position, delta=Vector2Subtract(mark,here);
    const float d=Vector2Length(delta), v=Vector2Length(p->physics.velocity);
    const float delay=.31f+.016f*((i*7+side*5)%9);
    const int walking=m.staging_time>=delay;
    if(walking&&d<=2.1f&&v<12){
        set_pos(p,mark);
    }else{
        v2 want={0};
        if(!m.whistle_done){
            want=Vector2Scale(p->physics.velocity,.86f);
        }else if(walking){
            const v2 toward=Vector2Normalize(delta);
            int allow_bend=d>33 && m.staging_time<5.4f;
            v2 avoidance={0};
            if(allow_bend){
                // Sidestep another player if both routes meet. Fade this out
                // at the marks so the wall can fully close ranks.
                const v2 lateral={-toward.y,toward.x};
                for(int t=0;t<2;t++)for(int j=0;j<slots();j++){
                    if(t==side&&j==i)continue;
                    const v2 relative=Vector2Subtract(m.players[t][j]->transform.position,here);
                    const float gap=Vector2LengthSqr(relative);
                    const float lead=Vector2DotProduct(toward,relative);
                    if(gap>29*29||lead<1||lead>23)continue;
                    float bias=Vector2DotProduct(lateral,relative);
                    float dodge=fabsf(bias)<2?((i+j+t+side)%2?1.f:-1.f):(bias>=0?-1.f:1.f);
                    avoidance=Vector2Add(avoidance,Vector2Scale(lateral,dodge*.29f*(1.f-gap/(29*29.f))));
                }
            }
            v2 direction=Vector2Normalize(Vector2Add(toward,avoidance));
            const float top=Clamp(p->player.constants.run_max_velocity*(d>180?1.18f:.86f),72,131);
            const float speed=fminf(top,sqrtf(fmaxf(0,(d-1.f)*420.f)));
            want=Vector2Scale(direction,speed);
        }
        const float brake=m.whistle_done?310:90;
        p->physics.velocity=change_velocity(p->physics.velocity,want,dt*(walking&&Vector2Length(want)>v?205:brake));
        p->transform.position=Vector2Add(here,Vector2Scale(p->physics.velocity,dt));
    }
    const int goalie=i==0;
    v2 direction=Vector2LengthSqr(p->physics.velocity)>12*12?p->physics.velocity:
        Vector2Subtract(m.spot,p->transform.position);
    entity_player_anim_calculate_running_frame(p,
        goalie?g->gfx.goalie.stand_frames:g->gfx.player.stand_frames,
        goalie?g->gfx.goalie.run_animations:g->gfx.player.run_animations,direction,10,g);
}
static void animate_restart(struct game_state *g,float elapsed){
    m.staging_time+=elapsed;
    if(!m.whistle_done&&m.staging_time>=.15f){++m.audio[WHISTLE];m.whistle_done=1;}
    // Advance the actual player state machines, but not the normal play
    // systems (AI, collisions, shots and ball ownership are stopped).
    const float usual_step=g->dt;
    while(elapsed>0){
        const float step=fminf(elapsed,1.f/120.f);
        g->dt=step;g->time+=step;
        m.native_settling=1;
        system_player_physics(g);
        m.native_settling=0;
        for(int t=0;t<2;t++)for(int i=0;i<slots();i++)restart_player_motion(g,t,i,step);
        elapsed-=step;
    }
    g->dt=usual_step;
}
static void finish_restart_staging(struct game_state *g){
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
        struct entity *p=m.players[t][i];
        set_pos(p,m.staged_positions[t][i]);
        if(i==0){
            p->player.state_machine.current_state=PS_GOALIE;
            p->goalie.state_machine.current_state=GS_PROTECT_GOAL;
            memset(&p->goalie.state_machine.state_data,0,sizeof p->goalie.state_machine.state_data);
        }else{
            p->player.state_machine.current_state=PS_NORMAL;
            memset(&p->player.state_machine.state_data,0,sizeof p->player.state_machine.state_data);
        }
        v2 facing=Vector2Subtract(m.spot,p->transform.position);
        if(Vector2LengthSqr(facing)>1)p->sprite.orientation=sprite_calculate_orientation(facing);
        p->sprite.frame_id=i?g->gfx.player.stand_frames[p->sprite.orientation]:g->gfx.goalie.stand_frames[p->sprite.orientation];
    }
    apply_substitutions(g);
    dev_reset_play(g);
    m.restart_ready=1;m.hold=0;
    ball_at(g,m.spot,m.phase==THROW?16:4);
    if(m.side==TS_HOME)g->human_players[0].controlled_player.entity_id=m.taker->header.id;
    else g->human_players[0].controlled_player.entity_id=closest(TS_HOME,m.spot,0)->header.id;
}
static float match_play_zoom(void){
    return ground_mode?LAB_LOCAL_ZOOM:1.f;
}
static int frame_close_free_kick(const struct game_state *g,int side,v2 ball,v2 taker,
                                 v2 *target,float *zoom){
    const v2 goal=g->vars.pitch.goal[g->vars.teams[1-side].play_context.pitch_side].center;
    if(Vector2Distance(ball,goal)>(ground_mode?240.f:435.f))return 0;

    // Preserve pitch orientation between halves. On a southbound attack the
    // composition mirrors vertically: the open space still faces the goal.
    const float forward=goal.y<taker.y?-1.f:1.f;
    const float width=g->config.virtual_screen_width,height=g->config.virtual_screen_height;
    const float distance=fabsf(goal.y-taker.y);
    const float goal_padding=ground_mode?30.f:42.f;
    const float x=goal.x*.42f+taker.x*.58f;
    const float half_x=fmaxf(fabsf(taker.x-x)+30.f,
                             fabsf(goal.x-x)+(ground_mode?54.f:70.f));
    // Keep sprites near their in-play size. Reveal space by panning toward
    // goal rather than pulling too far out when both subjects do not fit.
    const float fit=fminf(height*.65f/(distance+goal_padding),width*.48f/half_x);
    *zoom=Clamp(fit,*zoom*.92f,*zoom);
    const float lead=Clamp(distance*(*zoom)/height-.43f,.20f,.26f);
    *target=(v2){x,taker.y+forward*height*lead/(*zoom)};
    return forward>0;
}
static void restart(struct game_state *g,int kind,int side,v2 pos) {
    m.phase=kind; m.side=side; m.spot=pos; m.hold=0;
    m.release_at=0; m.restart_buttons=0;
    m.free_button=0; m.free_charge=0;
    m.restart_aim=(struct lab_restart_aim){0};
    m.staging_time=0;m.restart_ready=0;m.whistle_done=0;
    if(kind==KICKOFF)m.responsible=-1;
    const struct restart_shape staged=restart_layout(g,kind,side,pos);
    m.free_wall=staged.wall;
    m.free_game=kind==FREEKICK?g:NULL;
    m.restart_camera=staged.camera;
    m.restart_zoom=match_play_zoom();
    m.restart_camera_low_goal=kind==FREEKICK&&frame_close_free_kick(
        g,side,pos,staged.pos[side][staged.taker],&m.restart_camera,&m.restart_zoom);
    m.taker=m.players[side][staged.taker];
    m.outlet=staged.outlet?m.players[side][staged.outlet]:NULL;
    memcpy(m.staged_positions,staged.pos,sizeof m.staged_positions);
    m.shape_ready=0;m.next_shape=0;m.possession=-1;
    for(int t=0;t<2;t++){
        m.momentum[t]=.5f;m.runner[t]=m.support[t]=m.support2[t]=0;
        m.regained[t]=m.lost[t]=g->time-10;
        for(int i=0;i<slots();i++)memset(&m.players[t][i]->player_controls,0,sizeof m.players[t][i]->player_controls);
    }
    for(int i=0;i<MAX_GAME_CONTROLLERS;i++)
        memset(&g->input_manager->game_controllers[i].charge_lock,0,sizeof g->input_manager->game_controllers[i].charge_lock);
    // Don't respot it under the taker's feet until they have reached the mark.
    g->vars.ball.entity->physics3d.velocity=(v3){0};
    g->vars.ball.entity->physics3d.accel=(v3){0};
}
static void practice_place(struct game_state *g,int instant){
    const v2 goal=g->vars.pitch.goal[PSI_NORTH].center;
    const float distance=free_practice.distance*PIXELS_PER_METER;
    const float angle=free_practice.angle*DEG2RAD;
    const v2 spot=field_inset(g->vars.pitch.field,(v2){
        goal.x+sinf(angle)*distance,goal.y+cosf(angle)*distance});
    m.practice_running=0;m.practice_time=0;m.practice_reset=0;m.clock_live=0;
    restart(g,FREEKICK,TS_HOME,spot);
    if(instant){
        g->vars.camera_entity->transform.position=m.restart_camera;
        g->vars.camera_entity->physics.velocity=(v2){0};
        g->virtual_camera.zoom=m.restart_zoom;
        finish_restart_staging(g);
        m.whistle_done=1;++m.audio[WHISTLE];
    }
}
static void practice_complete(int goal){
    if(!m.practice_running||m.practice_reset>0)return;
    ++m.practice_attempts;
    if(goal){++m.practice_goals;++m.audio[CHEER];}
    m.practice_result=goal?2:1;
    m.practice_reset=goal?1.20f:.72f;
}
static int prepare_restart_frame(struct game_state *g,float dt){
    if(m.restart_ready)return 1;
    animate_restart(g,dt);
    if(m.staging_time<.43f)return 0;
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
        const struct entity *p=m.players[t][i];
        if(finish_live_animation(p)||Vector2DistanceSqr(p->transform.position,m.staged_positions[t][i])>2.2f*2.2f||
                Vector2LengthSqr(p->physics.velocity)>12*12)return 0;
    }
    finish_restart_staging(g);
    return 0; // one drawn frame with everyone set before accepting a kick
}
void lab_match_begin(struct game_state *g) {
    memset(&m,0,sizeof m);
    m.half_seconds=configured_half_seconds;
    m.last_kick=-1;
    m.last_in=m.last_out=-1;
    m.responsible=m.scorer=-1;
    // The home team starts toward the upper goal as drawn on its formation board.
    g->vars.teams[TS_HOME].play_context.pitch_side=PSI_SOUTH;
    g->vars.teams[TS_AWAY].play_context.pitch_side=PSI_NORTH;
    FOR_EACH_ENTITY(p,g->entity_repository){
        if(!p->header.alive||p->header.type!=ET_PLAYER)continue;
        int t=p->player.team_side, i=slot(p);
        m.players[t][i]=p;
        m.sensor[t][i]=p->collider.colliders[PCT_TACKLE_SENSOR].props.circle.radius;
        apply_profile(g,t,i);
        if(t==TS_HOME)m.used|=player_bit(profile[t][i].id);
    }
    dev_first_tick();
    line_up(g);
    m.phase=ENTRY;
    m.half=1;
    g->gameplay.config.goal_celebration_time=20;
    g->virtual_camera.zoom=ground_mode?.54f:.46f;
    ball_at(g,g->vars.pitch.midfield_spot,4);
    m.practice=free_practice.distance>0;
    if(m.practice)practice_place(g,1);
}
void lab_match_foul(struct game_state *g,struct entity *offender,struct entity *victim,int played_ball,int sliding){
    if(!active(g)||m.practice||m.phase!=RUN||m.foul_cooldown>0||offender->player.team_side==victim->player.team_side)return;
    const struct ball_possession holder=g->vars.ball.possession_at_tick_start;
    const float d=Vector2Distance(victim->transform.position,g->vars.ball.entity->transform.position);
    if(holder.entity_id!=victim->header.id&&(!sliding||d>26))return;
    if(!m.foul_offender){
        m.foul_offender=offender;
        m.foul_victim=victim;
        m.foul_slide=sliding;
        m.foul_played=played_ball;
        const v2 from=Vector2Normalize(Vector2Subtract(offender->transform.position,victim->transform.position));
        const v2 facing=ORIENTATION_VECTORS[victim->sprite.orientation];
        m.foul_rear=timed(-Vector2DotProduct(facing,from));
        m.foul_impact=timed(Vector2Length(Vector2Subtract(offender->physics.velocity,victim->physics.velocity))/
                            fmaxf(1,offender->player.constants.run_max_velocity));
        // Amount of ball-side error, measured when the bodies meet, before the ball can move.
        const v2 foot=Vector2Add(offender->transform.position,
                                 Vector2Scale(ORIENTATION_VECTORS[offender->sprite.orientation],sliding?14:9));
        m.foul_miss=timed((Vector2Distance(foot,g->vars.ball.entity->transform.position)-7)/23);
    }
}
static void judge_foul(struct game_state *g){
    struct entity *offender=m.foul_offender,*victim=m.foul_victim;
    if(!offender)return;
    const int slide=m.foul_slide;
    const struct state_machine_player *sm=&offender->player.state_machine;
    m.foul_offender=m.foul_victim=NULL;
    if(m.phase!=RUN)return;
    const int ball=m.foul_played||
        (slide&&sm->current_state==PS_SLIDING_TACKLE&&sm->state_data.sliding_tackle.touched_ball)||
        (!slide&&sm->current_state==PS_TACKLE&&sm->state_data.tackle.touched_ball);
    const int defense=profile[offender->player.team_side][slot(offender)].defense;
    if(!lab_illegal_contact(defense,slide,ball,m.foul_rear,m.foul_impact,m.foul_miss)){
        if(ball)dev_add(dev_id(offender),DEV_TACKLE);
        return;
    }
    if(slide&&m.foul_impact>.63f&&m.foul_rear>.46f)dev_add(dev_id(offender),DEV_YELLOW);
    m.side=victim->player.team_side;
    const Rectangle f=g->vars.pitch.field;
    m.spot=(v2){Clamp(victim->transform.position.x,f.x+5,f.x+f.width-5),
                Clamp(victim->transform.position.y,f.y+5,f.y+f.height-5)};
    m.responsible=profile[offender->player.team_side][slot(offender)].id;
    const enum pitch_side defending=g->vars.teams[offender->player.team_side].play_context.pitch_side;
    if(football_pitch_is_position_inside_penalty_area(m.spot,defending,g)){
        m.spot=g->vars.pitch.goal[defending].penalty_spot;
        m.phase=PENALTY;
    }else m.phase=FREEKICK;
    m.taker=NULL; m.hold=0;
    m.foul_cooldown=1.1f;
}
void lab_match_tick(struct game_state *g){
    if(!active(g))return;
    judge_foul(g);
    if(m.phase!=RUN)return;
    const struct ball_possession holder=entity_ball_player_in_possession(g->vars.ball.entity,g);
    dev_observe(g,holder);
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
        struct entity *p=m.players[t][i];
        float ratio=timed(Vector2Length(p->physics.velocity)/m.base[t][i].run_max_velocity);
        float rate=.0038f*ratio*ratio*ratio+.00058f*ratio;
        if(rate>0&&dev_enabled)rate*=1.32f-lab_dev_attr(profile[t][i].id,DA_STAMINA,73)*.0044f;
        if(ratio<.22f)rate-=.00053f;
        m.stamina[t][i]=Clamp(m.stamina[t][i]-rate*g->dt,.19f,1);
        match_condition(t,i,holder.entity_id==p->header.id);
        if(ground_mode){
            const struct lab_ground_contact s=contact_at(g,p->transform.position);
            struct player_constants *c=&p->player.constants;
            c->movement_force*=s.grip;
            c->run_max_velocity*=s.speed;
            c->control_max_velocity*=s.speed;
            c->accel_ramp_up*=s.grip;
            c->drag=m.base[t][i].drag*s.brake;
            c->decel_ramp_down=m.base[t][i].decel_ramp_down*s.brake;
            c->sliding_tackle_friction_force=m.base[t][i].sliding_tackle_friction_force*s.brake;
        }
    }
}
void lab_match_collider(struct game_state *g,struct entity *p){
    if(!active(g))return;
    const struct match_profile *c=&profile[p->player.team_side][slot(p)];
    p->collider.colliders[PCT_TACKLE].props.circle.radius*=(.79f+lab_dev_attr(c->id,DA_TACKLE,c->defense)*.0033f)*(c->cards&LAB_CARD_ANTICIPATE?1.09f:1.f);
}
void lab_match_woodwork(struct game_state *g){if(active(g)&&m.phase==RUN)++m.audio[POST];}
int lab_match_event(struct game_state *g,enum event_type event){
    if(!active(g)||event==EVT_CONSTANTS_CHANGED)return 0;
    if(m.phase!=RUN)return 1;
    if(m.practice){
        practice_complete(event==EVT_GOAL_SCORED&&g->vars.pitch.goal[PSI_NORTH].entity->goal.scored);
        return 1;
    }
    struct entity *ball=g->vars.ball.entity;
    const v2 p=ball->transform.position;
    const Rectangle f=g->vars.pitch.field;
    const float xlo=f.x,xhi=f.x+f.width,ylo=f.y,yhi=f.y+f.height;
    struct entity *touch=find(g,ball->ball.last_touch_entity_id);
    const int last=touch?touch->player.team_side:0;
    if(event==EVT_GOAL_SCORED){
        int north=g->vars.pitch.goal[PSI_NORTH].entity->goal.scored;
        const int defending=g->vars.teams[0].play_context.pitch_side==(north?PSI_NORTH:PSI_SOUTH)?0:1;
        const int winner=1-defending;
        struct entity *play=find(g,ball->ball.last_play_entity_id);
        struct entity *p=(play&&play->player.team_side==winner)?play:touch;
        if(!p)p=closest(winner,ball->transform.position,0);
        const int id=profile[p->player.team_side][slot(p)].id;
        const int own=p->player.team_side!=winner;
        dev_goal(id,own,g->time);
        if(m.count<MAX_GOALS)m.goals[m.count++]=(struct goal_record){winner,id,(int)m.clock,own};
        ++m.score[winner];++m.audio[CHEER];
        m.scorer=id; m.goal_side=winner; m.responsible=own?1:0; m.phase=GOAL;m.hold=0;
        return 0; // the native goal state renders the ball settling into the net
    }
    if(event==EVT_BALL_OOB_EAST||event==EVT_BALL_OOB_WEST){
        m.phase=THROW;m.side=1-last;
        m.spot=(v2){event==EVT_BALL_OOB_WEST?xlo+2:xhi-2,Clamp(p.y,ylo+12,yhi-12)};
    }else{
        const int north=event==EVT_BALL_OOB_NORTH;
        const int defenders=g->vars.teams[0].play_context.pitch_side==(north?PSI_NORTH:PSI_SOUTH)?0:1;
        if(last==defenders){
            m.phase=CORNER;m.side=1-defenders;
            m.spot=(v2){p.x<g->vars.pitch.midfield_spot.x?xlo+5:xhi-5,north?ylo+5:yhi-5};
        }else{
            m.phase=GOALKICK;m.side=defenders;
            m.spot=Vector2Add(g->vars.pitch.goal[north?PSI_NORTH:PSI_SOUTH].center,(v2){p.x<g->vars.pitch.midfield_spot.x?-49:49,north?43:-43});
        }
    }
    m.responsible=-1;m.taker=NULL;m.hold=0;
    return 1;
}
static v2 delivery_target(struct game_state *g,int team,int kind,int shot,v2 aim){
    const enum pitch_side opponent=g->vars.teams[1-team].play_context.pitch_side;
    const float sign=opponent==PSI_NORTH?-1:1;
    v2 goal=g->vars.pitch.goal[opponent].center;
    if(kind==PENALTY)return Vector2Add(goal,(v2){aim.x*42,0});
    if(kind==KICKOFF&&m.outlet)return m.outlet->transform.position;
    if(kind==CORNER&&Vector2LengthSqr(aim)>.08f){
        aim.x=m.spot.x<g->vars.pitch.midfield_spot.x?fmaxf(.32f,aim.x):fminf(-.32f,aim.x);
        aim=Vector2Normalize(aim);
        struct entity *best=m.outlet;float score=-1e9f;
        for(int i=1;i<slots();i++){
            struct entity *p=m.players[team][i];
            v2 pos=p->transform.position;
            if(p==m.taker||fabsf(pos.y-goal.y)>189||fabsf(pos.x-goal.x)>220)continue;
            const float dot=Vector2DotProduct(Vector2Normalize(Vector2Subtract(pos,m.spot)),aim);
            if(dot>score){best=p;score=dot;}
        }
        if(best)return best->transform.position;
    }
    if(Vector2LengthSqr(aim)>.08f&&kind!=KICKOFF){
        if(kind==THROW||kind==CORNER)aim.x=m.spot.x<g->vars.pitch.midfield_spot.x?fmaxf(.32f,aim.x):fminf(-.32f,aim.x);
        return field_inset(g->vars.pitch.field,Vector2Add(m.spot,Vector2Scale(Vector2Normalize(aim),kind==THROW?96:185)));
    }
    if(kind==FREEKICK&&shot)return goal;
    if(m.outlet)return m.outlet->transform.position;
    if(kind==CORNER)return Vector2Add(goal,(v2){0,-sign*94});
    struct entity *best=NULL;float cost=1e10f;
    for(int i=1;i<slots();i++){
        struct entity *p=m.players[team][i];
        if(p==m.taker)continue;
        float d=Vector2Distance(p->transform.position,m.spot);
        float forward=(p->transform.position.y-m.spot.y)*sign;
        float c=fabsf(d-(kind==GOALKICK?235:93))-forward*.24f;
        if(c<cost){best=p;cost=c;}
    }
    return best?best->transform.position:Vector2Add(m.spot,(v2){0,sign*100});
}
static int free_kind(int mask){
    return mask&1?FK_SHOT:mask&8?FK_LONG:FK_SHORT;
}
static float free_power(void){
    if(!m.free_button)return .46f;
    if(free_kind(m.free_button)!=FK_SHOT)return timed(m.free_charge/FK_CHARGE_MAX);
    return lab_free_charge(m.free_charge);
}
static float free_loft(int action,float u){
    if(action==FK_SHORT)return 0.f;
    if(action==FK_LONG)return Lerp(37.f,73.f,u);
    return lab_free_loft(u);
}
EMSCRIPTEN_KEEPALIVE int football_lab_freekick_info(int field){
    const int own=m.phase==FREEKICK&&m.taker&&m.side==TS_HOME&&m.restart_ready;
    if(field==0)return own;
    if(field==4)return m.practice_attempts;
    if(field==5)return m.practice_goals;
    if(field==6)return m.practice_result;
    if(!own||!m.free_game)return 0;
    const struct game_state *g=m.free_game;
    if(field==1)return (int)roundf(Vector2Distance(m.spot,
        g->vars.pitch.goal[g->vars.teams[TS_AWAY].play_context.pitch_side].center)/PIXELS_PER_METER);
    if(field==2)return (int)roundf(m.restart_aim.curve*100.f);
    if(field==3)return (int)roundf(free_loft(m.free_button?free_kind(m.free_button):FK_SHOT,free_power())/2.04f);
    if(field==7)return profile[TS_HOME][slot(m.taker)].id;
    return 0;
}
static v2 free_long_target(struct game_state *g,int team,v2 fallback){
    const v2 goal=g->vars.pitch.goal[g->vars.teams[1-team].play_context.pitch_side].center;
    const float forward=goal.y<m.spot.y?-1.f:1.f, reach=ground_mode?168.f:224.f;
    float best=1e6f;v2 target=fallback;
    for(int i=1;i<slots();i++){
        const struct entity *mate=m.players[team][i];
        if(mate==m.taker)continue;
        const v2 d=Vector2Subtract(mate->transform.position,m.spot);
        const float distance=Vector2Length(d);
        if(distance<75.f)continue;
        const float advance=d.y*forward;
        const float score=fabsf(distance-reach)-Clamp(advance,-110.f,170.f)*.36f;
        if(score<best){best=score;target=mate->transform.position;}
    }
    return target;
}
struct restart_delivery { v3 start,velocity; v2 target; float curve,dip; int shot,lob; };
static struct restart_delivery build_delivery(struct game_state *g,int buttons,int guided){
    const int kind=m.phase, team=m.side;
    const int charge=guided&&kind==FREEKICK, action=buttons?free_kind(buttons):FK_SHOT;
    const int shot=kind!=KICKOFF&&(kind==PENALTY||(charge?action==FK_SHOT:!guided&&(buttons&1)));
    const int lob=kind!=KICKOFF&&(kind==CORNER||kind==GOALKICK||(charge?action==FK_LONG:!guided&&(buttons&8)));
    v2 target=delivery_target(g,team,kind,shot,(v2){0});
    if(charge&&action==FK_LONG)target=free_long_target(g,team,target);
    const v2 delta=Vector2Subtract(target,m.spot);
    const float dist=Vector2Length(delta);
    // Keep a single sightline from the moment the dots appear. In particular,
    // a short pass or cross from deep can use a teammate's distance for
    // force, but that teammate must never rotate a line the player aimed.
    const enum pitch_side defended=g->vars.teams[1-team].play_context.pitch_side;
    const v2 reference=charge?Vector2Subtract(g->vars.pitch.goal[defended].center,m.spot):delta;
    v2 dir=Vector2Normalize(reference);
    if(guided){
        dir=lab_guided_direction(reference,&m.restart_aim);
        if(kind==THROW||kind==CORNER){
            const float inward=m.spot.x<g->vars.pitch.midfield_spot.x?1.f:-1.f;
            dir.x=fmaxf(dir.x*inward,.13f)*inward;
            dir=Vector2Normalize(dir);
        }
    }
    const struct match_profile *p=&profile[team][slot(m.taker)];
    float curve=guided?m.restart_aim.curve:0.f,dip=0.f;
    float force=kind==KICKOFF?83:kind==PENALTY?340:kind==CORNER?Clamp(dist*.93f,205,490):
        shot?300:lob?Clamp(dist*1.1f,147,300):Clamp(85+dist*.62f,105,205);
    float loft=kind==THROW?38:kind==PENALTY?11:kind==CORNER?Clamp(49+dist*.05f,55,78):lob?49:shot?21:0;
    if(charge){
        const float u=free_power();
        if(action==FK_SHORT)force=Lerp(70.f,Clamp(173.f+dist*.32f,182.f,235.f),u);
        else if(action==FK_LONG)force=Lerp(138.f,Clamp(243.f+dist*.30f,269.f,350.f),u);
        else{
            const float accuracy=lab_dev_attr(p->id,DA_ACCURACY,(p->shot+p->technique)/2);
            const float set=lab_dev_attr(p->id,DA_SETPIECE,(p->shot+p->technique+p->iq)/3);
            const float bend=lab_dev_attr(p->id,DA_CURVE,p->technique);
            const int foot=lab_dev_attr(p->id,DA_FOOT,0);
            const float foot_fit=foot==0||curve==0.f?1.f:curve*foot<0.f?1.12f:.90f;
            force=Lerp(154.f,494.f,u);
            curve=Clamp(curve*(.43f+.0042f*bend+.0020f*set)*
                (.65f+.35f*u)*foot_fit*(.87f+.0013f*accuracy),-1.f,1.f);
            dip=118.f*Clamp((u-.34f)/.37f,0.f,1.f);
            // The chosen angle is intentional; attributes still set
            // kick force and curl without an invisible heading correction.
        }
        loft=free_loft(action,u);
    }
    if(shot)force*=kind==FREEKICK?lab_match_shot(g,m.taker->header.id):.72f+p->shot*.0043f;
    const v2 pos=Vector2Add(m.spot,Vector2Scale(dir,kind==THROW?10:4));
    return (struct restart_delivery){
        .start={pos.x,kind==THROW?17:4,pos.y},
        .velocity={dir.x*force,guided&&!charge?lab_guided_loft(loft,&m.restart_aim):loft,dir.y*force},
        .target=guided?Vector2Add(m.spot,Vector2Scale(dir,dist)):target,
        .curve=curve,.dip=dip,.shot=shot,.lob=lob
    };
}
int lab_match_setpiece_active(struct game_state *g){
    return active(g)&&m.side==TS_HOME&&m.taker&&m.restart_ready&&
        (m.phase==KICKOFF||(m.phase>=THROW&&m.phase<=PENALTY));
}
int lab_match_setpiece_charge(struct game_state *g){
    if(!g||!lab_match_setpiece_active(g)||m.phase!=FREEKICK||!m.free_button)return 0;
    return free_kind(m.free_button)*1000+(int)roundf(free_power()*100.f);
}
void lab_match_setpiece_cancel_charge(struct game_state *g){
    if(!g||!active(g)||m.phase!=FREEKICK)return;
    m.free_button=0;m.free_charge=0;
}
void lab_match_draw_setpiece(struct game_state *g){
    if(!lab_match_setpiece_active(g))return;
    const struct restart_delivery delivery=build_delivery(g,m.phase==FREEKICK?m.free_button:m.restart_buttons,1);
    lab_guided_draw_kick(g,delivery.start,delivery.velocity,delivery.curve,delivery.dip);
}
static void put_in_play(struct game_state *g,int buttons,int guided) {
    const int kind=m.phase, team=m.side;
    const struct restart_delivery delivery=build_delivery(g,buttons,guided);
    const int shot=delivery.shot,lob=delivery.lob;
    const v2 target=delivery.target;
#ifdef LAB_MATCH_QA
    if(kind==FREEKICK&&guided)m.qa_free_velocity=delivery.velocity;
#endif
    struct entity *b=g->vars.ball.entity;
    ball_at(g,(v2){delivery.start.x,delivery.start.z},delivery.start.y);
    b->physics3d.velocity=delivery.velocity;
    b->ball.last_play_entity_id=m.taker->header.id;
    b->ball.last_play_type=shot?BPT_SHOT:lob?BPT_LONG_PASS:BPT_PASS;
    b->ball.last_play_time=g->time;
    // The restart takes a real kick. Without this guard, the taker's
    // normal foot collider takes it right back or rewrites the previewed
    // velocity on the first simulator tick (especially tight corners).
    m.taker->player.last_kick_time=g->time;
    entity_ball_set_last_touch(b,m.taker->header.id,g);
    entity_ball_end_possession(b,m.taker->header.id);
    if(guided)lab_guided_kick_spin(b,delivery.curve,delivery.dip);
    if(kind==FREEKICK&&shot){
        const int defend=1-team;
        for(int i=1;i<slots();i++){
            struct entity *wall=m.players[defend][i];
            if(!(m.free_wall&(1u<<i))||wall->player.state_machine.current_state!=PS_NORMAL)continue;
            // Keep the outside marker planted in wider walls sometimes;
            // the central block uses the native jump/deflection windows.
            if(i%3==0&&profile[defend][i].iq<68&&!m.practice)continue;
            entity_player_header_start(wall,HEADER_TYPE_PASS,g);
        }
    }
    if(m.practice){m.practice_running=1;m.practice_time=0;m.practice_reset=0;}
    struct entity *receiver=kind==KICKOFF&&m.outlet&&fabsf(m.restart_aim.angle)<.21f?m.outlet:closest(team,target,0);
    if(!shot&&receiver!=m.taker)b->ball.pass_target_entity_id=receiver->header.id;
    if(team==TS_HOME&&!shot&&receiver!=m.taker)
        g->human_players[0].controlled_player.entity_id=receiver->header.id;
    m.clock_live=!m.practice;
    m.phase=RUN; m.hold=0; m.taker=NULL; m.outlet=NULL; m.restart_ready=0; m.foul_cooldown=.24f;
    m.last_kick=g->time; ++m.audio[KICK];
}
static void raise_throw(struct game_state *g,int frame){
    const char *dir=m.spot.x<g->vars.pitch.midfield_spot.x?"right":"left";
    struct asset_sprite_frame *art=asset_sprite_frame_get_by_name(
        g->assets.sprite_frame_cache,TextFormat("player_throwin_%s_%d",dir,frame));
    if(art)m.taker->sprite.frame_id=art->id;
}
static void walkout(struct game_state *g){
    Rectangle f=g->vars.pitch.field;
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
        struct entity *p=m.players[t][i];
        float u=timed((m.hold-i*.105f)/3.18f);
        v2 from={f.x-86-i*9,g->vars.pitch.midfield_spot.y+(t?30:-30)};
        v2 to=m.marks[t][i];
        v2 pt=Vector2Lerp(from,to,u*u*(3-2*u));
        if(u>0&&u<1) {
            v2 motion=Vector2Subtract(to,from);
            p->sprite.orientation=sprite_calculate_orientation(motion);
            struct asset_animation *a=asset_animation_get_by_id(g->assets.animation_cache,g->gfx.player.run_animations[p->sprite.orientation]);
            p->sprite.frame_id=a->frames[(int)(m.hold*9+i*.6f)%a->frames_count];
        }
        set_pos(p,pt);
    }
    g->vars.camera_entity->transform.position=Vector2Lerp(
        (v2){f.x+170,g->vars.pitch.midfield_spot.y},g->vars.pitch.midfield_spot,timed(m.hold/4.2f));
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_skip_intro(void){
    if(m.phase==ENTRY)m.hold=4.5f;
}
int lab_match_frame(struct game_state *g,float dt,float x,float y,int buttons) {
    const int edge=buttons&~m.previous;
    m.previous=buttons;
    if(m.practice&&m.practice_running){
        m.practice_time+=dt;
        if(m.practice_reset>0.f){
            m.practice_reset-=dt;
            if(m.practice_reset<=0.f){practice_place(g,0);return 0;}
        }else{
            const struct entity *ball=g->vars.ball.entity;
            const struct ball_possession holder=entity_ball_player_in_possession(g->vars.ball.entity,g);
            if(m.practice_time>4.5f||(m.practice_time>1.0f&&
               (holder.entity_id!=EID_NOT_VALID||Vector3LengthSqr(ball->physics3d.velocity)<24.f)))practice_complete(0);
        }
    }
    if(m.clock_live&&m.phase!=HALF&&m.phase!=FULL){
        const float prior_clock=m.clock;
        m.clock=fminf(m.clock+dt,(float)m.half*m.half_seconds);
        dev_minutes(m.clock-prior_clock);
        m.foul_cooldown=fmaxf(0,m.foul_cooldown-dt);
        // A goal on the buzzer still completes its replay before the result.
        if(m.clock>=m.half*m.half_seconds&&(m.phase!=GOAL||m.hold>=2.65f)){
            m.phase=m.half==1?HALF:FULL; m.clock_live=0; m.hold=0; ++m.audio[WHISTLE];
            return 0;
        }
    }
    if(m.phase==RUN){
        g->virtual_camera.zoom+=(match_play_zoom()-g->virtual_camera.zoom)*timed(dt*4.6f);
        struct entity *b=g->vars.ball.entity;
        if(b->ball.last_play_type!=BPT_NONE&&b->ball.last_play_time>m.last_kick){
            m.last_kick=b->ball.last_play_time;++m.audio[KICK];
        }
        struct entity *p=find(g,g->human_players[0].controlled_player.entity_id);
        m.stride=p?timed(Vector2Length(p->physics.velocity)/95):0;
        return 1;
    }
    m.stride=0;
    m.hold+=dt;
    if(m.phase==ENTRY){
        g->virtual_camera.zoom=ground_mode?.54f+(LAB_LOCAL_ZOOM-.54f)*timed((m.hold-1.6f)/2.8f):.46f+.54f*timed((m.hold-1.6f)/2.8f);
        walkout(g);
        if(m.hold>=4.5f||(m.hold>1.3f&&(edge&2))){
            g->virtual_camera.zoom=ground_mode?LAB_LOCAL_ZOOM:1.0f;
            restart(g,KICKOFF,0,g->vars.pitch.midfield_spot);
        }
    }else if(m.phase==HALF){
        if(m.hold>3.7f||(m.hold>.85f&&(edge&2))){
            m.half=2;
            for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
                m.stamina[t][i]=fminf(m.stamina[t][i]+.095f,1);
                match_condition(t,i,0);
            }
            g->vars.teams[TS_HOME].play_context.pitch_side=PSI_NORTH;
            g->vars.teams[TS_AWAY].play_context.pitch_side=PSI_SOUTH;
            restart(g,KICKOFF,1,g->vars.pitch.midfield_spot);
        }
    }else if(m.phase==GOAL){
        if(m.hold>2.65f)restart(g,KICKOFF,1-m.goal_side,g->vars.pitch.midfield_spot);
        else return 1; // keep the original net physics and celebration
    }else if(m.phase!=FULL){
        if(!m.taker)restart(g,m.phase,m.side,m.spot);
        struct entity *camera=g->vars.camera_entity;
        if(m.whistle_done){
            const float blend=timed(dt*(m.phase==FREEKICK?5.f:3.1f));
            camera->transform.position=Vector2Lerp(camera->transform.position,m.restart_camera,blend);
            g->virtual_camera.zoom+=(m.restart_zoom-g->virtual_camera.zoom)*blend;
            if(m.phase==FREEKICK){
                camera->physics.velocity=(v2){0};
                camera->camera.offset=(v2){0};
            }
        }
        if(!prepare_restart_frame(g,dt))return 0;
        if(m.queued)apply_substitutions(g);
        const int human=m.side==TS_HOME;
        if(human&&m.phase==FREEKICK){
            if(m.free_button&&!(buttons&m.free_button)){
                // Release commits exactly the power/aim drawn on the last
                // frame, not unpreviewed stick or trigger changes this frame.
                // Trigger release changes the next hold, not the already
                // previewed shot when buttons share the same release frame.
                put_in_play(g,m.free_button,1);
                m.free_button=0;m.free_charge=0;
                return 1;
            }
            const int view_sign=attack_south(g,TS_HOME)?-1:1;
            lab_guided_free_step(&m.restart_aim,dt,x,view_sign);
            if(!m.free_button){
                const int charge_edges=edge&(1|2|8);
                if(charge_edges){
                    m.free_button=charge_edges&1?1:charge_edges&8?8:2;
                    m.free_charge=0;
                }
            }else{
                const float cap=free_kind(m.free_button)==FK_SHOT?LAB_FREE_SHOT_CHARGE_TIME:FK_CHARGE_MAX;
                m.free_charge=fminf(cap,m.free_charge+dt);
            }
            return 0;
        }
        if(human&&!m.restart_buttons&&m.release_at==0){
            lab_guided_aim_step(&m.restart_aim,dt,x,y);
            if(edge&15)m.restart_buttons=edge&15;
        }
        const int call=human?m.restart_buttons!=0:m.hold>1.55f;
        if(m.phase==THROW){
            if(call&&m.release_at==0)m.release_at=m.hold+.23f;
            raise_throw(g,m.release_at==0?0:m.release_at-m.hold>.09f?1:2);
            if(m.release_at>0&&m.hold>=m.release_at){
                put_in_play(g,0,human);
                return 1;
            }
        }else if(call){
            const int cpu_shot=!human&&m.phase==FREEKICK&&
                Vector2Distance(m.spot,g->vars.pitch.goal[g->vars.teams[TS_HOME].play_context.pitch_side].center)<309;
            put_in_play(g,human?m.restart_buttons:cpu_shot,human);
            return 1;
        }
    }
    return 0;
}
// score, time and event counters are polled independently; read-only to the UI.
EMSCRIPTEN_KEEPALIVE int football_lab_match_get(int k,int i){
    if(k==0)return m.phase;
    if(k==1)return m.half;
    if(k==2)return (int)(m.clock*1000);
    if(k==3)return m.score[i==1];
    if(k==4)return m.side;
    if(k==5)return m.count;
    if(k==6&&i>=0&&i<m.count)return m.goals[i].id;
    if(k==7&&i>=0&&i<m.count)return m.goals[i].second;
    if(k==8&&i>=0&&i<m.count)return m.goals[i].side|(m.goals[i].own<<1);
    if(k==9&&i>=0&&i<4)return m.audio[i];
    if(k==10)return (int)(m.stride*100);
    if(k==11)return m.responsible;
    if(k==12)return m.scorer;
    if(k==14&&i>=0&&i<2*SLOTS&&i%SLOTS<slots())return (int)roundf(m.stamina[i/SLOTS][i%SLOTS]*100);
    if(k==15&&i>=0&&i<slots())return m.queued&(1u<<i)?m.bench[i].id:-1;
    if(k==16&&i>=0&&i<2*SLOTS&&i%SLOTS<slots())return profile[i/SLOTS][i%SLOTS].id;
    if(k==17)return m.substitutions;
    if(k==18)return !!(m.used&player_bit(i));
    if(k==19)return m.last_in;
    if(k==20)return m.last_out;
    if(k==21)return m.half==1?(i==1):(i==0);
    if(k==25)return m.restart_ready;
    if(k==39)return slots();
    if(k==40)return ground_mode;
    if(k==41)return m.phase==FREEKICK&&m.restart_camera_low_goal;

#ifdef LAB_MATCH_QA
    if(k==23&&i>=0&&i<2)return styles[i];
    if(k==24)return difficulty;
    if(k==26&&i>=0&&i<2*SLOTS&&i%SLOTS<slots()){
        const struct entity *p=m.players[i/SLOTS][i%SLOTS];
        return p->player.state_machine.current_state==PS_FALL;
    }
    if(k==27&&i>=0&&i<2*SLOTS&&i%SLOTS<slots())return m.players[i/SLOTS][i%SLOTS]->sprite.frame_id;
    if(k==35&&i>=0&&i<2*SLOTS&&i%SLOTS<slots())return profile[i/SLOTS][i%SLOTS].cards;
    if(k==36)return m.qa_cards;
    if(k==28&&i>=0&&i<2*SLOTS&&i%SLOTS<slots())return (int)Vector2Length(m.players[i/SLOTS][i%SLOTS]->physics.velocity);
    if(i>=0&&i<2*SLOTS&&i%SLOTS<slots()&&k>=29&&k<=34){
        const struct entity *p=m.players[i/SLOTS][i%SLOTS];
        const struct match_profile *c=&profile[i/SLOTS][i%SLOTS];
        const struct lab_body body=body_for(c);
        if(k==29)return (int)roundf(100*body.tall);
        if(k==30)return (int)roundf(100*body.wide);
        if(k==31)return (int)roundf(p->physics.mass*10);
        if(k==32)return (int)roundf(p->player.constants.accel_ramp_up*10);
        if(k==33)return (int)roundf(p->collider.colliders[PCT_BODY].props.circle.radius*100);
        if(k==34)return (int)roundf(p->player.constants.run_max_velocity*10);
    }
#endif
    return -1;
}
int lab_match_selected(struct game_state *g){
    if(!active(g))return -1;
    struct entity *p=find(g,g->human_players[0].controlled_player.entity_id);
    return p?profile[p->player.team_side][slot(p)].id:-1;
}

int lab_match_cpu_player(struct game_state *g){
    if(!active(g)||m.phase==ENTRY||m.phase==HALF||m.phase==FULL)return -1;
    struct entity *p=NULL;
    if(m.phase!=RUN){
        if(m.side==TS_AWAY)p=m.taker;
    }else{
        struct entity *ball=g->vars.ball.entity;
        struct entity *holder=find(g,entity_ball_player_in_possession(ball,g).entity_id);
        const struct team_play_context *ctx=&g->vars.teams[TS_AWAY].play_context;
        if(holder&&holder->player.team_side==TS_AWAY)p=holder;
        else if(holder){
            p=find(g,ctx->player_nearest_to_the_ball);
            if(!p||!lab_match_press(g,p))p=NULL;
        }else{
            p=find(g,ball->ball.pass_target_entity_id);
            if(!p||p->player.team_side!=TS_AWAY)p=find(g,ctx->first_to_the_ball.entity_id);
            if(!p)p=find(g,ctx->player_nearest_to_the_ball);
        }
    }
    return p&&p->header.alive&&p->player.team_side==TS_AWAY?
        profile[TS_AWAY][slot(p)].id:-1;
}

int lab_match_radar(struct game_state *g,int i){
    if(!active(g))return -1;
    const Rectangle f=g->vars.pitch.field;
    struct entity *e=i==22?g->vars.ball.entity:i==23?g->vars.camera_entity:
        i>=0&&i<22?m.players[i/SLOTS][i%SLOTS]:NULL;
    if(!e)return -1;
    v2 p=e->transform.position;
    int x=(int)roundf(timed((p.x-f.x)/f.width)*1023);
    int y=(int)roundf(timed((p.y-f.y)/f.height)*1023);
    return x|(y<<10);
}
int lab_match_selected_slot(struct game_state *g){
    if(!active(g))return -1;
    struct entity *p=find(g,g->human_players[0].controlled_player.entity_id);
    return p?p->player.team_side*SLOTS+slot(p):-1;
}
void lab_match_sprite_scale(const struct game_state *g,const struct entity *p,v2 *scale){
    if(g->gameplay.mode!=GPM_MATCH||p->header.type!=ET_PLAYER)return;
    const struct match_profile *c=&profile[p->player.team_side][slot(p)];
    const struct lab_body body=body_for(c);
    const int horizontal=p->player.state_machine.current_state==PS_FALL||
        (p->player.state_machine.current_state==PS_GOALIE&&p->goalie.state_machine.current_state==GS_DIVE);
    if(horizontal){
        scale->x*=body.tall*(.45f+.55f*body.wide);
        scale->y*=.48f+.52f*body.wide;
    }else{
        // render_sprite_placement scales the atlas pivot with the frame;
        // the feet do not drift from the collider as the silhouette changes.
        scale->x*=body.wide;scale->y*=body.tall;
    }
}
static void swatch(u32 *p, int index, int r,int g,int b) {
    p[index*4]=r; p[index*4+1]=g; p[index*4+2]=b;
}
void lab_match_palette(struct game_state *g,struct entity *p,u32 *pal,Shader shader){
    int stripe=0,style=0;
    if(active(g)){
        struct match_profile *pr=&profile[p->player.team_side][slot(p)];
        int *skin=skin_colors[pr->skin], *hair=hair_colors[pr->hair];
        swatch(pal,0,hair[0],hair[1],hair[2]);
        swatch(pal,8,skin[0],skin[1],skin[2]);
        swatch(pal,2,skin[0]*.80f,skin[1]*.77f,skin[2]*.75f);
        style=pr->style;
        if(entity_player_is_goalie(p)){
            swatch(pal,3,36,38,44);swatch(pal,9,13,15,19);swatch(pal,5,20,22,27);
            swatch(pal,1,39,42,49);swatch(pal,4,20,22,26);swatch(pal,11,205,214,220);
        }else{
            static const struct { int shirt[3], fold[3], shorts[3], socks[3], stripe; } uniform[] = {
                {{219,38,53},{154,20,35},{230,224,210},{31,31,43},1}, // Milan
                {{51,108,233},{39,62,162},{32,36,53},{36,57,115},1}, // Inter
                {{54,90,189},{33,61,142},{40,48,106},{167,44,74},2}, // Barça
                {{250,245,232},{196,199,209},{244,240,229},{212,207,219},0}, // Real
                {{240,238,230},{176,177,185},{222,222,215},{46,46,51},1}, // Juve
                {{66,175,236},{42,127,201},{241,241,231},{91,185,237},0}, // Napoli
                {{154,36,56},{110,26,47},{240,224,199},{243,158,51},0}, // Roma
                {{248,233,193},{187,172,140},{246,235,208},{187,172,140},0},
                {{115,37,160},{74,23,126},{57,31,83},{133,66,182},0},
                {{41,109,214},{25,73,147},{228,233,233},{39,100,196},0}, // Italy
                {{243,205,72},{198,149,33},{40,101,174},{243,223,158},0}, // Brazil
                {{134,200,235},{70,147,188},{231,237,241},{121,191,223},0}, // Argentina
                {{242,238,228},{190,187,178},{39,41,55},{242,238,228},0}, // Germany
                {{41,53,118},{26,36,87},{225,223,221},{200,78,84},0}, // France
                {{49,111,161},{33,77,125},{21,44,75},{210,216,230},0}, // Japan
                {{248,133,57},{195,91,41},{50,52,64},{248,133,57},0}, // Netherlands
                {{41,131,77},{32,91,56},{228,233,220},{188,70,87},0}, // Mexico
                {{201,70,73},{144,45,55},{33,81,59},{75,148,97},0}, // Morocco
                {{237,233,223},{185,185,185},{37,49,79},{216,220,226},0}, // England
            };
            const int k=kits[p->player.team_side];
            const int *s=uniform[k].shirt,*f=uniform[k].fold,*u=uniform[k].shorts,*a=uniform[k].socks;
            stripe=uniform[k].stripe;
            swatch(pal,3,s[0],s[1],s[2]);swatch(pal,9,f[0],f[1],f[2]);swatch(pal,5,u[0],u[1],u[2]);
            swatch(pal,1,a[0],a[1],a[2]);swatch(pal,4,a[0]*3/4,a[1]*3/4,a[2]*3/4);
        }
    }
    SetShaderValue(shader,GetShaderLocation(shader,"labStripes"),&stripe,SHADER_UNIFORM_INT);
    SetShaderValue(shader,GetShaderLocation(shader,"labHair"),&style,SHADER_UNIFORM_INT);
}

static void pixel_person(int x,int y,Color shirt,Color skin,int walk,int hair){
    const Color ink={30,26,36,255};
    DrawRectangle(x-5,y+2,12,3,(Color){15,22,23,105});
    DrawRectangle(x-3,y-9,3,10,ink);DrawRectangle(x+2,y-9,3,10,ink);
    DrawRectangle(x-3+walk,y-3,3,5,ink);DrawRectangle(x+2-walk,y-3,3,5,ink);
    DrawRectangle(x-5,y-16,11,8,shirt);
    DrawRectangle(x-7,y-14,2,5,skin);DrawRectangle(x+6,y-14,2,5,skin);
    DrawRectangle(x-3,y-22,7,6,skin);
    DrawRectangle(x-3,y-23,7,hair?2:1,ink);
}
static unsigned hash(unsigned v){v^=v>>16;v*=0x7feb352d;v^=v>>15;return v;}
#include "football_lab_venues.inc"
void lab_match_draw(struct game_state *g){
    if(!active(g)||ground_mode)return;
    if(lab_venue_draw(g,ground_mode,kits[0],kits[1],m.phase==GOAL))return;
    Rectangle f=g->vars.pitch.field;
    const Color dark={29,36,46,255}, stone={75,77,88,255}, rail={143,144,147,255};
    const Color exterior={34,39,48,255}, concourse={52,55,64,255};
    DrawRectangle(f.x-800,f.y-510,642,f.height+1020,exterior);
    DrawRectangle(f.x+f.width+158,f.y-510,642,f.height+1020,exterior);
    DrawRectangle(f.x-189,f.y-510,28,f.height+1020,concourse);
    DrawRectangle(f.x+f.width+160,f.y-510,28,f.height+1020,concourse);
    DrawRectangle(f.x-158,f.y-510,f.width+316,352,exterior);
    DrawRectangle(f.x-158,f.y+f.height+157,f.width+316,353,exterior);
    for(int y=f.y-210;y<=f.y+f.height+210;y+=85){
        DrawRectangle(f.x-362,y,171,2,(Color){44,48,57,255});
        DrawRectangle(f.x+f.width+191,y,171,2,(Color){44,48,57,255});
    }
    const Color crowd[]={{204,63,73,255},{52,100,203,255},{182,174,157,255},{49,48,66,255},{113,123,136,255},{95,42,55,255}};
    for(int side=0;side<2;side++){
        const int s=side?1:-1, x=side?(int)(f.x+f.width):(int)f.x;
        const int start=x+(side?55:-158);
        DrawRectangle(start,f.y-103,103,f.height+206,dark);
        for(int row=0;row<8;row++){
            int seat=start+row*13;
            DrawRectangle(seat,f.y-100,11,f.height+200,stone);
            DrawRectangle(seat+9,f.y-100,3,f.height+200,dark);
            for(int y=(int)f.y-92;y<f.y+f.height+95;y+=10){
                const unsigned rv=hash(y*91+row*17+side*3000);
                if((rv&31)>29||abs(y-(int)g->vars.pitch.midfield_spot.y)<27)continue;
                int yy=y+((rv>>8)&3), xx=seat+(rv&3);
                DrawRectangle(xx,yy,7,5,crowd[(rv>>4)%6]);
                DrawRectangle(xx+2,yy-3,3,3,(Color){187+(rv&35),136+(rv&27),109,255});
                if(m.phase==GOAL&&(rv&7)==0)DrawRectangle(xx-1,yy-2,9,2,crowd[(rv>>4)%6]);
            }
        }
        DrawRectangle(x+s*48-3,f.y-102,6,f.height+204,rail);
        const int by=g->vars.pitch.midfield_spot.y+(side?-115:128), bx=x+s*29;
        DrawRectangle(bx-15,by-36,30,87,dark);
        DrawRectangle(bx-13,by-36,3,87,rail);
        DrawRectangle(bx+11,by-36,3,87,rail);
        for(int j=0;j<6;j++){
            DrawRectangle(bx-9,by-29+j*12,18,6,(Color){102,124,134,255});
            pixel_person(bx,by-20+j*12,side?crowd[1]:crowd[0],(Color){201,148,105,255},0,j%2);
        }
        pixel_person(x+s*15,by+69,(Color){86,71,81,255},(Color){216,163,125,255},0,1);
        DrawRectangle(x+s*49-14,g->vars.pitch.midfield_spot.y-22,28,44,dark);
        DrawRectangle(x+s*49-15,g->vars.pitch.midfield_spot.y-22,30,3,rail);
    }
    for(int end=0;end<2;end++){
        int y=end?f.y+f.height+85:f.y-157;
        DrawRectangle(f.x-54,y,f.width+108,70,dark);
        for(int row=0;row<6;row++){
            DrawRectangle(f.x-51,y+row*11,f.width+102,8,stone);
            for(int x=f.x-48;x<f.x+f.width+50;x+=8){
                unsigned rv=hash(x*17+row*119+end*253);
                if((rv&31)>29)continue;
                DrawRectangle(x,y+row*11+4,6,4,crowd[(rv>>4)%6]);
                DrawRectangle(x+2,y+row*11+1,3,3,(Color){184+(rv&35),136+(rv&27),106,255});
            }
        }
    }
}

#ifdef LAB_MATCH_QA
EMSCRIPTEN_KEEPALIVE int football_lab_master_tactics_qa(int scenario,int index,int axis){
    struct game_state *g=m.qa_game;
    if(!g||!master_side(TS_HOME)||index<0||index>=slots())return -1;
    const int own=scenario==0, team=own?TS_HOME:TS_AWAY;
    const v2 spot=world(g,TS_HOME,(struct lab_pos){.49f,.52f});
    struct entity *holder=m.players[team][6];
    ball_at(g,spot,4);
    set_pos(holder,spot);
    m.phase=RUN;m.possession=team;m.regained[team]=g->time-.15;m.lost[1-team]=g->time-.15;
    m.momentum[TS_HOME]=own?1.f:0.f;
    m.support[TS_HOME]=m.support2[TS_HOME]=m.runner[TS_HOME]=0;
    if(scenario==2){
        set_pos(m.players[TS_HOME][6],Vector2Add(spot,(v2){34,0}));
        set_pos(m.players[TS_HOME][7],Vector2Add(spot,(v2){63,9}));
        g->human_players[0].controlled_player.entity_id=m.players[TS_HOME][6]->header.id;
        g->vars.teams[TS_HOME].play_context.player_in_charge_of_pressing=EID_NOT_VALID;
        m.master_presser=master_pick_presser(g);
        return (m.master_presser>0&&lab_match_master_auto_press(g,m.players[TS_HOME][m.master_presser]))?
            m.master_presser:0;
    }
    plan_team(g,TS_HOME,holder);
    if(axis==2)return m.runner[TS_HOME];
    if(axis==3)return m.support[TS_HOME];
    if(axis==4)return m.support2[TS_HOME];
    if(index==0)return 0;
    const struct lab_pos target=attack_space(g,TS_HOME,m.desired[TS_HOME][index]);
    return (int)roundf((axis==0?target.x:target.z)*1000);
}
// Free-kick test fixture: sample the native flight and current wall.
EMSCRIPTEN_KEEPALIVE double football_lab_freekick_qa(int key){
    if(!m.free_game)return 0;
    const struct game_state *g=m.free_game;
    const struct entity *b=g->vars.ball.entity;
    const v2 goal=g->vars.pitch.goal[PSI_NORTH].center;
    switch(key){
        case 0:return b->transform.position.x-goal.x;
        case 1:return b->transform.virtual_height;
        case 2:return b->transform.position.y-goal.y;
        case 3:return b->physics3d.velocity.z;
        case 4:return g->vars.pitch.goal[PSI_NORTH].entity->goal.scored;
        case 5:return m.free_wall;
        case 6:{int jumps=0;
            for(int i=1;i<slots();i++)if(m.free_wall&(1u<<i))
                jumps+=m.players[TS_AWAY][i]->player.state_machine.current_state==PS_HEADER;
            return jumps;
        }
        case 7:case 8:{
            if(!m.taker||m.phase!=FREEKICK)return 0;
            const v3 preview=build_delivery(m.free_game,m.free_button,1).velocity;
            return key==7?preview.x:preview.z;
        }
        case 9:return m.qa_free_velocity.x;
        case 10:return m.qa_free_velocity.z;
        case 11:return b->physics3d.velocity.x;
    }
    return -1;
}
// Actual rendered positions (per mille of the virtual screen).
EMSCRIPTEN_KEEPALIVE int football_lab_match_qa_framing(int which){
    if(!m.taker||m.phase!=FREEKICK)return -1;
    struct game_state *g=m.qa_game;
    if(!g)return -1;
    if(which==2)return (int)roundf(g->virtual_camera.zoom*1000);
    const v2 pos=which==0?m.taker->transform.position:
        g->vars.pitch.goal[g->vars.teams[1-m.side].play_context.pitch_side].center;
    return (int)roundf(500+1000*(pos.y-g->vars.camera_entity->transform.position.y)*
        g->virtual_camera.zoom/g->config.virtual_screen_height);
}
static struct entity *qa_attack_carrier;
static float qa_attack_direction, qa_attack_start;
static struct player_ai_decision qa_attack_decision;
EMSCRIPTEN_KEEPALIVE int football_lab_match_qa_attack(int field){
    if(!qa_attack_carrier||!m.qa_game)return -1;
    const struct game_state *g=m.qa_game;
    if(field==0)return qa_attack_decision.action==PAAD_SHOOT?2:qa_attack_decision.action==PAAD_PASS?1:0;
    if(field==1)return (int)roundf(100*qa_attack_decision.steering.y*qa_attack_direction);
    if(field==2)return (int)roundf(100*fabsf(qa_attack_decision.steering.x));
    if(field==3)return (int)roundf((qa_attack_carrier->transform.position.y-qa_attack_start)*qa_attack_direction);
    if(field==4){
        const struct entity *b=g->vars.ball.entity;
        return b->ball.last_play_entity_id==qa_attack_carrier->header.id?
            (b->ball.last_play_type==BPT_SHOT?2:b->ball.last_play_type==BPT_PASS?1:0):0;
    }
    if(field==5&&qa_attack_decision.action==PAAD_PASS){
        const struct entity *out=find(m.qa_game,qa_attack_decision.target_entity_id);
        return out?(int)roundf((out->transform.position.y-qa_attack_start)*qa_attack_direction):0;
    }
    return -1;
}
static void qa_attacking_scene(struct game_state *g,int scene,int live){
    const int away=TS_AWAY, home=TS_HOME;
    struct entity *p=m.players[away][slots()-1];
    struct match_profile *profile_at=&profile[away][slots()-1];
    const struct match_profile restore=*profile_at;
    const enum pitch_side home_end=g->vars.teams[home].play_context.pitch_side;
    const enum pitch_side away_end=g->vars.teams[away].play_context.pitch_side;
    if(scene==7||scene==8){
        // Exercise the same forward/shot choices after swapping ends.
        g->vars.teams[home].play_context.pitch_side=away_end;
        g->vars.teams[away].play_context.pitch_side=home_end;
        scene=scene==7?0:2;
    }
    const v2 goal=g->vars.pitch.goal[g->vars.teams[home].play_context.pitch_side].center;
    const float dir=attack_south(g,away)?1.f:-1.f;
    float distance=g->vars.pitch.field.height*.51f;
    if(scene>=2&&scene<=4)distance=ground_mode?201.f:295.f;
    const v2 here={goal.x,goal.y-dir*distance};
    for(int t=0;t<2;t++)for(int j=0;j<slots();j++){
        struct entity *e=m.players[t][j];
        const float side=j%2?1.f:-1.f;
        const v2 place=t==home?(j?(v2){here.x+side*(145+j*5),here.y+dir*(18+j*5)}:
            (v2){goal.x-57,goal.y-dir*20.f}):(v2){here.x+side*(159+j*12),here.y-dir*(101+j*5)};
        set_pos(e,place);
        if(j)e->player.state_machine.current_state=PS_NORMAL;
    }
    set_pos(p,here);p->sprite.orientation=dir>0?SO_DOWN:SO_UP;
    p->physics.velocity=(v2){0,dir*22.f};
    profile_at->cards=0;
    profile_at->shot=73;profile_at->technique=75;profile_at->iq=86;
    if(scene==1){
        profile_at->technique=94;profile_at->cards=LAB_CARD_DRIBBLE;
        set_pos(m.players[home][1],(v2){here.x+4.f,here.y+dir*46.f});
    }
    if(scene==2||scene==4){
        profile_at->shot=97;profile_at->technique=91;profile_at->cards=LAB_CARD_LONG_SHOT;
        if(scene==4)set_pos(m.players[home][1],(v2){here.x,here.y+dir*distance*.34f});
    }else if(scene==3){
        profile_at->shot=60;profile_at->technique=67;
    }
    if(scene==0)set_pos(m.players[away][1],(v2){here.x+31,here.y-dir*(ground_mode?48:76)});
    if(scene==5){
        set_pos(m.players[home][1],(v2){here.x,here.y+dir*37});
        set_pos(m.players[home][2],(v2){here.x-22,here.y+dir*33});
        set_pos(m.players[away][1],(v2){here.x+(ground_mode?68:79),here.y+dir*(ground_mode?75:94)});
    }
    if(scene==6){
        set_pos(m.players[home][1],(v2){here.x,here.y+dir*18});
        set_pos(m.players[home][2],(v2){here.x+18,here.y+dir*17});
        set_pos(m.players[home][3],(v2){here.x-18,here.y+dir*17});
        set_pos(m.players[away][1],(v2){here.x+38,here.y-dir*(ground_mode?47:66)});
    }
    apply_profile(g,away,slots()-1);
    ball_at(g,(v2){here.x,here.y+dir*9.f},4);
    g->vars.ball.entity->ball.first_player_possession_time=g->time-1.15f;
    m.phase=RUN;m.clock_live=1;m.taker=NULL;
    m.possession=away;m.shape_ready=0;m.regained[away]=g->time-10;
    qa_attack_carrier=p;
    qa_attack_decision=(struct player_ai_decision){0};
    qa_attack_direction=dir;qa_attack_start=here.y;
    lab_match_on_ball(g,p,goal,&qa_attack_decision);
    if(!live){
        g->vars.teams[home].play_context.pitch_side=home_end;
        g->vars.teams[away].play_context.pitch_side=away_end;
        *profile_at=restore;
        apply_profile(g,away,slots()-1);
        m.phase=FULL;m.clock_live=0;
    }
}
void lab_match_qa(struct game_state *g, int code){
    m.qa_game=g;
    if(!active(g))return;
    if(code>=80&&code<=88){qa_attacking_scene(g,code-80,0);return;}
    if(code==89||code==90){qa_attacking_scene(g,code==89?0:2,1);return;}
    if(code==76||code==77){
        const int north=attack_south(g,TS_HOME)?PSI_NORTH:PSI_SOUTH;
        const int away=1-north;
        const v2 goal=g->vars.pitch.goal[north].center;
        const v2 spot=code==76?(v2){goal.x+34,goal.y+(north==PSI_NORTH?32:-32)}:
            g->vars.pitch.goal[away].penalty_spot;
        restart(g,code==76?GOALKICK:PENALTY,TS_HOME,spot);
        return;
    }
    if(ground_mode&&(code>=70&&code<=73)){
        const Rectangle f=g->vars.pitch.field;
        const v2 mid=g->vars.pitch.midfield_spot;
        // Put both teams well clear of the test paths. The actual engine
        // still handles simulation, boards, goals and out-of-play events.
        for(int t=0;t<2;t++)for(int i=0;i<slots();i++)
            set_pos(m.players[t][i],(v2){mid.x+36+i*31,mid.y+(t?185:-185)});
        const v2 start=code==70?(v2){f.x+24,mid.y+20}:
            code==71?(v2){mid.x,mid.y-f.height*.5f+54}:
            code==72?(v2){f.x+65,mid.y-f.height*.5f+54}:
            (v2){f.x+f.width*.68f,mid.y+8};
        ball_at(g,start,4);
        struct entity *b=g->vars.ball.entity;
        b->physics3d.velocity=code==70?(v3){-290,0,45}:code==73?(v3){75,0,0}:(v3){0,0,-410};
        struct entity *p=m.players[TS_HOME][4];
        b->ball.last_touch_entity_id=b->ball.last_play_entity_id=p->header.id;
        b->ball.last_touch_time=b->ball.last_play_time=g->time-.02;
        b->ball.last_play_type=BPT_SHOT;
        m.phase=RUN;m.clock_live=1;m.taker=NULL;
        return;
    }
    if(ground_mode && !(code==7||(code>=10&&code<=17)||(code>=21&&code<=25)))return;
    if(code==1||code==2||code==3||code==4){
        v2 mid=g->vars.pitch.midfield_spot;
        const Rectangle f=g->vars.pitch.field;
        int target=g->vars.teams[TS_AWAY].play_context.pitch_side;
        const float sign=target==PSI_NORTH?-1:1;
        const v2 goal=g->vars.pitch.goal[target].center;
        const int last=code==2?TS_AWAY:TS_HOME;
        v2 spot=code==1?(v2){f.x+20,mid.y-60}:
                code==2||code==3?(v2){f.x+45,goal.y-sign*12}:
                (v2){goal.x,goal.y-sign*15};
        ball_at(g,spot,4);
        struct entity *b=g->vars.ball.entity,*p=m.players[last][10];
        set_pos(m.players[TS_AWAY][0],Vector2Add(goal,(v2){-220,0}));
        b->physics3d.velocity=code==1?(v3){-450,0,0}:(v3){0,0,sign*450};
        b->ball.last_touch_entity_id=b->ball.last_play_entity_id=p->header.id;
        b->ball.last_touch_time=b->ball.last_play_time=g->time-.02;
        b->ball.last_play_type=BPT_SHOT;
        m.phase=RUN;m.clock_live=1;m.taker=NULL;
    }else if(code==5||code==6){
        struct entity *p=m.players[TS_HOME][10],*o=m.players[TS_AWAY][3];
        const enum pitch_side defended=g->vars.teams[TS_AWAY].play_context.pitch_side;
        const v2 loc=code==5?g->vars.pitch.midfield_spot:g->vars.pitch.goal[defended].penalty_spot;
        set_pos(p,loc);
        p->sprite.orientation=SO_UP;
        set_pos(o,Vector2Add(loc,(v2){0,12}));
        o->physics.velocity=(v2){0,-o->player.constants.run_max_velocity};
        ball_at(g,Vector2Add(loc,(v2){0,-12}),4);
        m.phase=RUN;m.clock_live=1;m.foul_cooldown=0;
        g->vars.ball.possession_at_tick_start.entity_id=p->header.id;
        lab_match_foul(g,o,p,0,0);
        judge_foul(g);
    }else if(code==7){
        m.clock=(float)m.half*m.half_seconds-.90f;
        m.clock_live=1;
    }else if(code==8){
        const int north=g->vars.teams[TS_AWAY].play_context.pitch_side==PSI_NORTH;
        const float direction=north?-1:1;
        const v2 mid=g->vars.pitch.midfield_spot;
        struct entity *p=m.players[TS_HOME][9],*o=m.players[TS_HOME][10],*b=g->vars.ball.entity;
        for(int i=0;i<slots();i++)set_pos(m.players[TS_AWAY][i],Vector2Add(mid,(v2){i*4,direction*145}));
        set_pos(o,Vector2Add(mid,(v2){0,direction*225}));
        ball_at(g,mid,4);
        m.phase=RUN;
        b->ball.last_play_time=g->time;b->ball.last_play_entity_id=p->header.id;b->ball.last_play_type=BPT_PASS;
        lab_match_tick(g);
        b->ball.last_touch_time=g->time+.01;b->ball.last_touch_entity_id=o->header.id;
        lab_match_tick(g);
    }else if(code==9){
        struct entity *p=m.players[TS_HOME][10];
        for(int i=0,n=(int)ceilf(165/g->dt);i<n;i++){
            p->physics.velocity=(v2){m.base[0][10].run_max_velocity,0};
            lab_match_tick(g);
        }
    }else if(code>=10&&code<=17){
        const int attending=(code-10)%2;
        const int kind=(int[]){FREEKICK,CORNER,THROW,KICKOFF}[(code-10)/2];
        const Rectangle f=g->vars.pitch.field;
        const v2 mid=g->vars.pitch.midfield_spot;
        const v2 goal=g->vars.pitch.goal[g->vars.teams[1-attending].play_context.pitch_side].center;
        const float dir=attack_south(g,attending)?1.f:-1.f;
        v2 spot=kind==FREEKICK?(v2){mid.x+(attending?-70:70),goal.y-dir*249}:
            kind==CORNER?(v2){f.x+(attending?f.width-5:5),goal.y-dir*5}:
            kind==THROW?(v2){f.x+(attending?f.width-2:2),mid.y-dir*65}:mid;
        restart(g,kind,attending,spot);
    }else if(code==18){
        // A genuine native knockdown plus two runners arriving at a foul.
        struct entity *fallen=m.players[TS_HOME][10],*opponent=m.players[TS_AWAY][4];
        const Rectangle f=g->vars.pitch.field;
        const v2 mid=g->vars.pitch.midfield_spot;
        const v2 point={mid.x-52,g->vars.pitch.goal[g->vars.teams[TS_AWAY].play_context.pitch_side].center.y+
            (attack_south(g,TS_HOME)?-255:255)};
        ball_at(g,point,4);
        set_pos(fallen,point);
        set_pos(opponent,Vector2Add(point,(v2){11,4}));
        set_pos(m.players[TS_HOME][9],(v2){f.x+90,mid.y+52});
        fallen->player.state_machine.current_state=PS_NORMAL;
        fallen->sprite.orientation=SO_UP;
        fallen->physics.velocity=(v2){64,-28};
        m.players[TS_HOME][9]->physics.velocity=(v2){-91,-13};
        opponent->physics.velocity=(v2){91,0};
        entity_player_tackled(fallen,opponent,1.f,g);
        restart(g,FREEKICK,TS_HOME,point);
    }else if(code==19){
        const v2 mid=g->vars.pitch.midfield_spot;
        for(int t=0;t<2;t++)for(int i=0;i<slots();i++)set_pos(m.players[t][i],(v2){mid.x-315+i*61,mid.y+(t?158:-148)});
        for(int i=9;i<=10;i++){
            struct entity *p=m.players[TS_HOME][i];
            const int size=i==9?-2:2;
            profile[TS_HOME][i]=rated(i,76,76,76,76,76,76,1,1,0,size,size,0);
            apply_profile(g,TS_HOME,i);
            set_pos(p,(v2){mid.x+(i==9?-51:51),mid.y+30});
            p->player.state_machine.current_state=PS_NORMAL;
            p->sprite.orientation=SO_DOWN;
            p->sprite.frame_id=g->gfx.player.stand_frames[SO_DOWN];
        }
        m.phase=FULL;g->vars.camera_entity->transform.position=mid;
        g->vars.camera_entity->physics.velocity=(v2){0};
        g->virtual_camera.zoom=ground_mode?LAB_LOCAL_ZOOM:1.0f;

    }else if(code==24||code==25){
        g->vars.teams[TS_HOME].play_context.pitch_side=code==24?PSI_NORTH:PSI_SOUTH;
        g->vars.teams[TS_AWAY].play_context.pitch_side=code==24?PSI_SOUTH:PSI_NORTH;
        const v2 point=world(g,TS_HOME,(struct lab_pos){code==24?.29f:.71f,.34f});
        restart(g,FREEKICK,TS_HOME,point);
    }else if(code>=21&&code<=23){
        const int side=code==22?TS_AWAY:TS_HOME;
        const v2 goal=g->vars.pitch.goal[g->vars.teams[1-side].play_context.pitch_side].center;
        const float dir=attack_south(g,side)?1.f:-1.f;
        const v2 point={goal.x+38,code==23?g->vars.pitch.midfield_spot.y:goal.y-dir*(ground_mode?175:270)};
        restart(g,FREEKICK,side,point);
    }else if(code==20){
        // Isolate the same player and geometry with and without each card.
        struct entity *p=m.players[TS_AWAY][10],*gk=m.players[TS_AWAY][0];
        struct match_profile *att=&profile[TS_AWAY][10],*keeper=&profile[TS_AWAY][0];
        const unsigned saved=att->cards,saved_gk=keeper->cards;
        v2 goal=g->vars.pitch.goal[g->vars.teams[TS_HOME].play_context.pitch_side].center;
        const float dir=attack_south(g,TS_AWAY)?1.f:-1.f;
        const v2 here={goal.x+18,goal.y-dir*305};
        ball_at(g,here,4);m.phase=RUN;
        g->vars.ball.entity->ball.first_player_possession_time=g->time-.74;
        set_pos(p,here);p->physics.velocity=(v2){0,dir*30};
        for(int i=1;i<slots();i++)set_pos(m.players[TS_HOME][i],(v2){here.x+(i%2?-1:1)*(158+i*3),here.y+dir*(15+i*8)});
        for(int i=1;i<10;i++)set_pos(m.players[TS_AWAY][i],(v2){here.x-330-i*3,here.y-dir*235});
        struct player_ai_decision plain={0},special={0},blocked={0};
        att->cards=0;
        lab_match_on_ball(g,p,goal,&plain);
        const float ordinary_force=lab_match_shot(g,p->header.id);
        att->cards=LAB_CARD_LONG_SHOT;
        lab_match_on_ball(g,p,goal,&special);
        m.qa_cards=0;
        if(plain.action!=PAAD_SHOOT&&special.action==PAAD_SHOOT&&
           lab_match_shot(g,p->header.id)>ordinary_force*1.10f)m.qa_cards|=LAB_CARD_LONG_SHOT;
        set_pos(m.players[TS_HOME][1],Vector2Lerp(here,goal,.26f));
        lab_match_on_ball(g,p,goal,&blocked);
        if(blocked.action==PAAD_SHOOT)m.qa_cards&=~LAB_CARD_LONG_SHOT;
        set_pos(m.players[TS_HOME][1],(v2){here.x,here.y+dir*56});
        struct player_ai_decision solo={0};
        att->cards=LAB_CARD_DRIBBLE;
        lab_match_on_ball(g,p,goal,&solo);
        if(fabsf(solo.steering.x)>.30f&&solo.action==PAAD_NO_ACTION&&
           lab_match_run_touch(g,p->header.id)<.9f)m.qa_cards|=LAB_CARD_DRIBBLE;
        att->cards=LAB_CARD_PLAYMAKER;
        if(lab_match_ground_pass_lift(g,p)<.9f)m.qa_cards|=LAB_CARD_PLAYMAKER;
        att->cards=LAB_CARD_HOLD;
        match_condition(TS_AWAY,10,1);
        const float shield=p->physics.mass;
        match_condition(TS_AWAY,10,0);
        if(shield>p->physics.mass*1.08f)m.qa_cards|=LAB_CARD_HOLD;
        att->cards=0;apply_profile(g,TS_AWAY,10);
        const float def=p->player.constants.reaction_time;
        att->cards=LAB_CARD_ANTICIPATE;apply_profile(g,TS_AWAY,10);
        if(p->player.constants.reaction_time<def*.93f)m.qa_cards|=LAB_CARD_ANTICIPATE;
        keeper->cards=0;apply_profile(g,TS_AWAY,0);
        const float gkr=gk->player.constants.goalie_reaction_time;
        keeper->cards=LAB_CARD_REFLEX;apply_profile(g,TS_AWAY,0);
        if(gk->player.constants.goalie_reaction_time<gkr*.85f)m.qa_cards|=LAB_CARD_REFLEX;
        att->cards=0;
        m.momentum[TS_AWAY]=.96f;
        plan_team(g,TS_AWAY,NULL);
        const int run=m.runner[TS_AWAY];
        if(run>0){
            struct match_profile *runner=&profile[TS_AWAY][run];
            const unsigned orig=runner->cards;
            const v2 original_target=m.desired[TS_AWAY][run];
            runner->cards|=LAB_CARD_RUN;plan_team(g,TS_AWAY,NULL);
            if((m.desired[TS_AWAY][run].y-original_target.y)*dir>23.f)m.qa_cards|=LAB_CARD_RUN;
            runner->cards=orig;
        }
        att->cards=saved;apply_profile(g,TS_AWAY,10);
        keeper->cards=saved_gk;apply_profile(g,TS_AWAY,0);
        m.phase=FULL;

    }
}
#endif
