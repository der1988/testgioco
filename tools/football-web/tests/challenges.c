/* Scenario-contract test against the original engine's public structs.
 * This substitutes the engine boundary so each outcome can be stimulated
 * independently; browser smoke play exercises real physics/input. */
#include "entity.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "events_router.h"
#include "football_lab_challenges.h"
#include "game.h"

#include <assert.h>
#include <stdio.h>
#include <string.h>

static struct entity entities[20], ball, north_goal, south_goal, camera;
static struct entity_repository repo;
static struct collider ball_collider;
static struct game_state game;
static struct ball_possession possession;
static void (*listen)(enum event_type, void *);

struct entity *entity_player_create(struct player_config config, struct game_state *g)
{
    struct entity *p = &entities[repo.max_slots++];
    p->header = (struct entity_header){ .id = repo.max_slots, .alive = true, .type = ET_PLAYER };
    p->transform.position = config.position;
    p->player.team_side = config.team_side;
    assert(g == &game);
    return p;
}

struct entity *entity_get(struct entity_repository *r, entity_id_t id)
{
    return id > 0 && id <= r->max_slots ? &r->entities[id - 1] : NULL;
}

void entity_ball_set_position_and_velocity(struct entity *e, v3 pos, v3 vel)
{
    e->transform.position = (v2){pos.x,pos.z};
    e->transform.virtual_height = pos.y;
    e->physics3d.velocity = vel;
}

void entity_ball_set_last_touch(struct entity *e, entity_id_t id, struct game_state *g)
{
    e->ball.last_touch_entity_id = id;
    e->ball.last_touch_time = g->time;
}

struct ball_possession entity_ball_player_in_possession(struct entity *e, struct game_state *g)
{
    assert(e == &ball && g == &game);
    return possession;
}

void events_router_add_listener(events_router_t *r, void (*fn)(enum event_type,void *), usize n, ...)
{
    (void)r;
    assert(n == 5);
    listen = fn;
}

static entity_id_t begin(int id, unsigned seed)
{
    memset(entities,0,sizeof entities);
    ball = (struct entity){0}; north_goal = (struct entity){0}; south_goal = (struct entity){0};
    game = (struct game_state){0};
    game.time = 3.0;
    game.gameplay.mode = GPM_SANDBOX;
    game.vars.ball.entity = &ball;
    game.vars.camera_entity = &camera;
    game.vars.pitch.field = (rect_t){0,80,700,1020};
    game.vars.pitch.goal[PSI_NORTH].entity = &north_goal;
    game.vars.pitch.goal[PSI_NORTH].center = (v2){350,80};
    game.vars.pitch.goal[PSI_SOUTH].entity = &south_goal;
    game.vars.pitch.goal[PSI_SOUTH].center = (v2){350,1100};
    ball.collider.colliders = &ball_collider;
    ball.collider.colliders[0].props.circle.radius = 3;
    repo = (struct entity_repository){.entities=entities};
    game.entity_repository = &repo;
    possession = (struct ball_possession){ .type=BPOS_NONE, .entity_id=EID_NOT_VALID };
    listen = NULL;
    football_lab_challenges_setup(&game,id,seed);
    assert(listen && football_lab_challenges_result(&game)==0);
    return game.human_players[0].controlled_player.entity_id;
}

static void score(b32 south, entity_id_t shooter, enum ball_play_type contact)
{
    north_goal.goal.scored = !south; south_goal.goal.scored = south;
    game.time += .02;
    ball.ball.last_play_time = game.time;
    ball.ball.last_play_type = contact;
    ball.ball.last_play_entity_id = shooter;
    listen(EVT_GOAL_SCORED,&game);
}

int main(void)
{
    entity_id_t human = begin(FOOTBALL_LAB_CROSS,9);
    assert(repo.max_slots==3 && ball.transform.virtual_height==40);
    assert(ball.physics3d.velocity.x!=0 && ball.physics3d.velocity.z>0);
    score(true,human,BPT_HEADER);
    assert(football_lab_challenges_result(&game)==1);
    human = begin(FOOTBALL_LAB_CROSS,9);
    ball.ball.last_bounce_time = game.time+.015;
    score(true,human,BPT_SHOT);
    assert(football_lab_challenges_result(&game)==2);

    human = begin(FOOTBALL_LAB_HOLD,30);
    assert(repo.max_slots==4 && ball.ball.last_touch_entity_id!=human);
    listen(EVT_BALL_OOB_EAST,&game);
    assert(football_lab_challenges_result(&game)==0);
    game.time = 20.999;
    assert(football_lab_challenges_result(&game)==0);
    game.time = 21;
    assert(football_lab_challenges_result(&game)==1);
    begin(FOOTBALL_LAB_HOLD,30);
    score(false,2,BPT_SHOT);
    assert(football_lab_challenges_result(&game)==2);

    human = begin(FOOTBALL_LAB_FLANK,12);
    float lane = entity_get(&repo,human)->transform.position.x;
    ball.transform.position=(v2){lane,1055};
    assert(football_lab_challenges_result(&game)==0);
    possession=(struct ball_possession){.entity_id=human,.type=BPOS_OUT_OF_REACH};
    assert(football_lab_challenges_result(&game)==0);
    possession.type = BPOS_PLAYABLE;
    ball.transform.position.x = 350;
    assert(football_lab_challenges_result(&game)==0);
    ball.transform.position.x = lane;
    assert(football_lab_challenges_result(&game)==1);

    human = begin(FOOTBALL_LAB_INTERCEPT,2);
    assert(ball.physics3d.velocity.z<0 && ball.ball.last_play_type==BPT_PASS);
    possession=(struct ball_possession){.entity_id=human,.type=BPOS_PLAYABLE};
    ball.transform.position.y=625;
    assert(football_lab_challenges_result(&game)==0); // too late to intercept
    ball.transform.position.y=555;
    assert(football_lab_challenges_result(&game)==0);
    possession.type=BPOS_NONE;
    ball.transform.position.y=625;
    assert(football_lab_challenges_result(&game)==0);
    possession.type=BPOS_PLAYABLE;
    assert(football_lab_challenges_result(&game)==1);

    human = begin(FOOTBALL_LAB_LAST,7);
    assert(repo.max_slots==6);
    score(true,human,BPT_SHOT);
    assert(football_lab_challenges_result(&game)==1);
    begin(FOOTBALL_LAB_LAST,7);
    game.time=19;
    assert(football_lab_challenges_result(&game)==2);
    puts("challenge contract: aerial finish, hold clock/own goal, controlled flank, interception/escape, fast equalizer PASS");
}
