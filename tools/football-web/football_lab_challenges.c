#include "football_lab_challenges.h"

#include "entity.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "events_router.h"
#include "game.h"

#include <math.h>
#include <stdint.h>

enum { PLAYING = 0, COMPLETE = 1, RETRY = 2 };

static struct {
    struct game_state *active;
    int mode, outcome;
    fg_time_t at_start, deadline;
    float center, escape_line, lane_x, direction;
    b32 aerial, won_back;
    entity_id_t carrier;
} drill;

static uint32_t seed_mix(uint32_t n)
{
    n += UINT32_C(0x9e3779b9);
    n = (n ^ (n >> 16)) * UINT32_C(0x85ebca6b);
    n = (n ^ (n >> 13)) * UINT32_C(0xc2b2ae35);
    return n ^ (n >> 16);
}

static const struct player_characteristics quick = { .speed = 4, .acceleration = 4, .strength = 3, .weight = 3 };
static const struct player_characteristics even = { .speed = 3, .acceleration = 3, .strength = 3, .weight = 3 };

static struct entity *spawn(struct game_state *game, enum team_side team, float x, float y,
                            u8 slot, struct player_characteristics qualities)
{
    const rect_t p = game->vars.pitch.field;
    struct entity *player = entity_player_create((struct player_config){
        .position = {
            fmaxf(p.x + 8, fminf(p.x + p.width - 8, x)),
            fmaxf(p.y + 8, fminf(p.y + p.height - 8, y)),
        },
        .team_side = team, .team_formation_position_idx = slot, .characteristics = qualities,
    }, game);
    player->player.last_kick_time = game->time - 1;
    player->player.last_dispossession_time = game->time - 1;
    player->player.last_tackle_dispossession_time = game->time - 1;
    return player;
}

static b32 home_outfield(const struct game_state *game, entity_id_t id)
{
    const struct entity *actor = entity_get(game->entity_repository, id);
    return actor && actor->header.type == ET_PLAYER && actor->player.team_side == TS_HOME &&
           !actor->goalie.header.enabled;
}

static b32 home_finish(const struct game_state *game)
{
    const struct component_ball *b = &game->vars.ball.entity->ball;
    return b->last_play_time > drill.at_start && home_outfield(game, b->last_play_entity_id) &&
           (b->last_play_type == BPT_HEADER || b->last_play_type == BPT_SHOT || b->last_play_type == BPT_LONG_PASS);
}

static void observe(struct game_state *game)
{
    struct entity *ball = game->vars.ball.entity;
    const struct component_ball *b = &ball->ball;
    const struct ball_possession poss = entity_ball_player_in_possession(ball, game);
    const b32 control = poss.type == BPOS_PLAYABLE || poss.type == BPOS_TOUCHED;
    const b32 controlled_home = control && home_outfield(game, poss.entity_id);
    if (drill.mode == FOOTBALL_LAB_CROSS && b->last_play_time > drill.at_start &&
        home_outfield(game, b->last_play_entity_id) &&
        (b->last_play_type == BPT_HEADER ||
         (b->last_play_type == BPT_SHOT && b->last_bounce_time <= drill.at_start))) {
        drill.aerial = true;
    } else if (drill.mode == FOOTBALL_LAB_FLANK && control &&
               poss.entity_id == drill.carrier && controlled_home) {
        const v2 p = ball->transform.position;
        // A kick up the touchline isn't a completed dribble. Have the ball
        // inside playing distance of our original carrier beyond the marker.
        if (p.y >= drill.escape_line && (p.x - drill.center) * drill.direction >= drill.lane_x)
            drill.outcome = COMPLETE;
    } else if (drill.mode == FOOTBALL_LAB_INTERCEPT && controlled_home) {
        const float y = ball->transform.position.y;
        if (y < drill.escape_line - 20)
            drill.won_back = true; // regain it on our side of halfway first
        if (drill.won_back && y >= drill.escape_line)
            drill.outcome = COMPLETE;
    }
}

static void terminal(enum event_type event, void *context)
{
    struct game_state *game = context;
    if (game != drill.active || drill.outcome != PLAYING) return;
    observe(game);
    if (drill.outcome != PLAYING) return;
    if (drill.mode == FOOTBALL_LAB_HOLD) {
        // Clearing the ball is legitimate; stock restarts and the clock
        // continue. A counterattack goal is also an immediate hold.
        if (event == EVT_GOAL_SCORED)
            drill.outcome = game->vars.pitch.goal[PSI_NORTH].entity->goal.scored ?
                RETRY : (home_finish(game) ? COMPLETE : PLAYING);
        return;
    }
    const b32 goal = event == EVT_GOAL_SCORED &&
        game->vars.pitch.goal[PSI_SOUTH].entity->goal.scored && home_finish(game);
    drill.outcome = goal &&
        (drill.mode == FOOTBALL_LAB_LAST || (drill.mode == FOOTBALL_LAB_CROSS && drill.aerial)) ? COMPLETE : RETRY;
}

static void put_ball(struct game_state *game, struct entity *touch, v3 pos, v3 velocity, b32 ground, b32 loose)
{
    struct entity *ball = game->vars.ball.entity;
    entity_ball_set_position_and_velocity(ball, pos, velocity);
    entity_ball_set_last_touch(ball, touch ? touch->header.id : EID_NOT_VALID, game);
    ball->ball.is_on_the_ground = ground;
    ball->ball.first_player_possession_time = game->time - .12;
    ball->ball.last_loose_time = game->time + (loose ? .01 : -1.0);
    ball->ball.last_bounce_time = game->time - 1.0;
    game->vars.ball.possession_at_tick_start = entity_ball_player_in_possession(ball, game);
}

static void at_feet(struct game_state *game, struct entity *p, f32 radius)
{
    const v2 x = p->transform.position;
    const float d = p->player.team_side == TS_HOME ? 1 : -1;
    put_ball(game, p, (v3){x.x, radius, x.y + d * 6}, (v3){0}, true, false);
}

void football_lab_challenges_setup(struct game_state *game, int mode, unsigned seed)
{
    if (!game || game->gameplay.mode != GPM_SANDBOX || !game->vars.ball.entity ||
        mode < FOOTBALL_LAB_CROSS || mode > FOOTBALL_LAB_LAST) return;
    const uint32_t pick = seed_mix(seed);
    const float dir = (pick & 1u) ? 1 : -1;
    const float jitter = (float)((pick >> 1) % 13u) - 6;
    const float mod = dir * jitter;
    const rect_t pitch = game->vars.pitch.field;
    const v2 north = game->vars.pitch.goal[PSI_NORTH].center;
    const v2 south = game->vars.pitch.goal[PSI_SOUTH].center;
    const float c = south.x, mid = pitch.y + pitch.height * .5f;
    const float rad = game->vars.ball.entity->collider.colliders[0].props.circle.radius;

    drill.active = game;
    drill.mode = mode;
    drill.outcome = PLAYING;
    drill.at_start = game->time;
    drill.aerial = drill.won_back = false;
    drill.direction = dir;
    drill.center = c;
    drill.lane_x = 0;
    drill.escape_line = 0;
    struct entity *home = NULL;
    if (mode == FOOTBALL_LAB_CROSS) {
        drill.deadline = game->time + 13.0;
        home = spawn(game, TS_HOME, c - dir * (4 + jitter * .2f), south.y - 78, 9, quick);
        const struct entity *target = home;
        struct entity *server = spawn(game, TS_HOME, c + dir * (102 + jitter), south.y - 100, dir > 0 ? 8 : 7, even);
        spawn(game, TS_AWAY, c - dir * 49, south.y - 102, 3, even);
        const v2 from = server->transform.position, to = target->transform.position;
        // One stock ball, lofted from a teammate. Vertical speed and gravity
        // bring it down through the native header windows at the striker.
        const float airtime = .79f;
        put_ball(game, server, (v3){from.x, 40, from.y},
            (v3){(to.x - from.x) / airtime, 12, (to.y - from.y) / airtime}, false, true);
        struct component_ball *b = &game->vars.ball.entity->ball;
        b->last_play_time = game->time;
        b->last_play_type = BPT_LONG_PASS;
        b->last_play_entity_id = server->header.id;
        FOR_EACH_ENTITY(p,game->entity_repository) {
            if (p->header.alive && p->header.type == ET_PLAYER && p->goalie.header.enabled &&
                p->player.team_side == TS_AWAY) {
                p->transform.position.x = c + dir * 41;
                break;
            }
        }
    } else if (mode == FOOTBALL_LAB_HOLD) {
        drill.deadline = game->time + 18.0;
        home = spawn(game, TS_HOME, c - mod * .4f, north.y + 78, 3, quick);
        struct entity *runner = spawn(game, TS_AWAY, c + dir * 30 + mod, north.y + 145, 9, quick);
        spawn(game, TS_AWAY, c - dir * 49, north.y + 126, dir > 0 ? 7 : 8, even);
        spawn(game, TS_AWAY, c + dir * 77, north.y + 170, dir > 0 ? 8 : 7, quick);
        at_feet(game, runner, rad);
    } else if (mode == FOOTBALL_LAB_FLANK) {
        drill.deadline = game->time + 26.0;
        const float lane = pitch.width * .34f;
        drill.lane_x = lane - 35;
        drill.escape_line = south.y - 50;
        home = spawn(game, TS_HOME, c + dir * lane + mod, south.y - 231, dir > 0 ? 8 : 7, quick);
        spawn(game, TS_AWAY, c + dir * (lane - 11), south.y - 143, dir > 0 ? 2 : 1, even);
        at_feet(game, home, rad);
    } else if (mode == FOOTBALL_LAB_INTERCEPT) {
        drill.deadline = game->time + 27.0;
        drill.escape_line = mid + 20;
        home = spawn(game, TS_HOME, c - mod, mid - 97, 5, quick);
        struct entity *passer = spawn(game, TS_AWAY, c + dir * 89, mid - 49, 5, even);
        spawn(game, TS_AWAY, c - dir * 75, mid - 134, 9, even);
        /* Horizontal ground pass cuts behind the controlled player. Start
         * it in flight with a real last touch, retaining native possession. */
        const v2 p = passer->transform.position;
        put_ball(game, passer, (v3){p.x - dir * 11, rad, p.y - 7},
            (v3){-dir * 127, 0, -64}, true, true);
        struct component_ball *b = &game->vars.ball.entity->ball;
        b->last_play_time = game->time;
        b->last_play_type = BPT_PASS;
        b->last_play_entity_id = passer->header.id;
    } else {
        drill.deadline = game->time + 16.0;
        home = spawn(game, TS_HOME, c + dir * 58 + mod, south.y - 188, 9, quick);
        spawn(game, TS_HOME, c - dir * 54, south.y - 132, dir > 0 ? 7 : 8, quick);
        spawn(game, TS_HOME, c + dir * 95, south.y - 117, dir > 0 ? 8 : 7, quick);
        spawn(game, TS_AWAY, c + dir * 35, south.y - 126, 3, even);
        spawn(game, TS_AWAY, c - dir * 58, south.y - 82, dir > 0 ? 1 : 2, even);
        spawn(game, TS_AWAY, c + dir * 85, south.y - 80, dir > 0 ? 2 : 1, even);
        at_feet(game, home, rad);
    }

    drill.carrier = home->header.id;
    game->human_players[0].controlled_player.entity_id = drill.carrier;
    game->human_players[0].controlled_player.last_switch_time = game->time - 1.0;
    if (game->vars.camera_entity) {
        struct entity *camera = game->vars.camera_entity;
        camera->transform.position = game->vars.ball.entity->transform.position;
        camera->physics.velocity = (v2){0};
        camera->camera.offset = (v2){0};
    }
    game->vars.is_debug_log_shown = false;
    events_router_add_listener(game->events_router, terminal, 5,
        EVT_GOAL_SCORED, EVT_BALL_OOB_NORTH, EVT_BALL_OOB_SOUTH,
        EVT_BALL_OOB_EAST, EVT_BALL_OOB_WEST);
}

int football_lab_challenges_result(struct game_state *game)
{
    if (!game || game != drill.active) return PLAYING;
    if (drill.outcome != PLAYING) return drill.outcome;
    observe(game);
    if (drill.outcome == PLAYING && game->time >= drill.deadline)
        drill.outcome = drill.mode == FOOTBALL_LAB_HOLD ? COMPLETE : RETRY;
    return drill.outcome;
}
