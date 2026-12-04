#include "football_lab_give_go.h"
#include "entity_ball.h"
#include "entity.h"
#include "sprite.h"
#include "entity_player.h"
#include "input.h"
#include <float.h>
#include <raymath.h>

struct run {
    entity_id_t player;
    v2 target;
    double until;
};

static const double run_duration = 3.15;
static const float run_distance = 370;
enum { max_runs = 10 };
static struct lab_give_go {
    struct run runs[max_runs];
    entity_id_t pending_passer;
    entity_id_t pending_receiver;
} *give_go;

void football_lab_give_go_reset(struct game_state *game) {
    // Lives in the exact same arena captured by the training rewind buffer.
    give_go = memory_arena_push(game->memory_by_lifetime[MAL_LEVEL], sizeof *give_go);
    if (give_go) *give_go = (struct lab_give_go){0};
}

void football_lab_give_go_begin_tick(void) {
    if (!give_go) return;
    give_go->pending_passer = EID_NOT_VALID;
    give_go->pending_receiver = EID_NOT_VALID;
}

b32 football_lab_give_go_guards_switch(struct game_state *game, const struct human_player *human,
                                      const struct game_controller_state *input) {
    if (input->current[GAME_CONTROL_PASS].digital.down) return true;
    struct entity *player = entity_get(game->entity_repository, human->controlled_player.entity_id);
    return player && player->player.is_colliding_with_ball &&
        entity_ball_team_in_possession(game->vars.ball.entity, game) == human->team_side;
}

static b32 eligible(const struct entity *passer, struct entity *target) {
    return target && target != passer &&
        entity_is_alive_and_has_components(target, 3, C_TRANSFORM, C_PLAYER, C_PHYSICS) &&
        target->player.team_side == passer->player.team_side &&
        target->player.state_machine.current_state == PS_NORMAL;
}

b32 football_lab_give_go_request(struct game_state *game, struct entity *player,
                                struct game_controller *controller, v2 aim) {
    if (!give_go || !player->player.is_colliding_with_ball ||
        game->gameplay.state_machine.current_state != FS_PLAY) return false;
    const struct game_controller_state *input = &controller->state;
    if (!input->current[GAME_CONTROL_MODIFIER_LEFT].digital.down ||
        !input->current[GAME_CONTROL_PASS].digital.down ||
        !(input->current[GAME_CONTROL_PASS].digital.pressed ||
          input->current[GAME_CONTROL_MODIFIER_LEFT].digital.pressed)) return false;

    const struct entity *ball = game->vars.ball.entity;
    if (entity_ball_team_in_possession(game->vars.ball.entity, game) != player->player.team_side) return false;

    const v2 facing = ORIENTATION_VECTORS[player->sprite.orientation];
    const f32 max = game->constants.ball_pass_auto_max_distance;
    const entity_id_t id = entity_player_choose_pass_target(player, aim, facing, 0, game);
    struct entity *receiver = entity_get(game->entity_repository, id);
    if (!eligible(player, receiver)) {
        const v2 direction = Vector2Length(aim) < .1f ? facing : Vector2Normalize(aim);
        f32 best = FLT_MAX;
        receiver = NULL;
        FOR_EACH_ENTITY(target, game->entity_repository) {
            if (!eligible(player, target)) continue;
            const v2 offset = Vector2Subtract(target->transform.position, player->transform.position);
            const f32 distance = Vector2Length(offset);
            if (distance > max) continue;
            const f32 score = distance + .35f * max * (1 - Vector2DotProduct(direction, Vector2Normalize(offset)));
            if (score < best) {
                best = score;
                receiver = target;
            }
        }
    }

    // Consume the chord even without a legal receiver: don't charge a second
    // manual pass when Triangle comes up, and don't switch defenders with L1.
    input_reset(controller);
    if (receiver && !ball->ball.after_touch.active) {
        give_go->pending_passer = player->header.id;
        give_go->pending_receiver = receiver->header.id;
        player->player_controls.pass = 1;
        player->player_controls.pass_target_entity_id = receiver->header.id;
    }
    return true;
}

void football_lab_give_go_passed(struct game_state *game, struct entity *passer,
                                struct entity *receiver) {
    if (!give_go || !receiver || passer->header.id != give_go->pending_passer ||
        receiver->header.id != give_go->pending_receiver) return;

    struct human_player *human = game_input_human_player_by_player_entity_id(game, passer->header.id);
    if (!human) return;
    // The real ball stays on its normal, interceptable path; the intended
    // receiver is under the player's control before it reaches their feet.
    human->controlled_player.entity_id = receiver->header.id;
    human->controlled_player.last_switch_time = game->time;
    human->controlled_player.is_manually_selected = false;

    const enum pitch_side home = game->vars.teams[passer->player.team_side].play_context.pitch_side;
    const v2 goal = game->vars.pitch.goal[home == PSI_NORTH ? PSI_SOUTH : PSI_NORTH].center;
    const rect_t field = game->vars.pitch.field;
    const v2 at = passer->transform.position;
    const v2 direction = Vector2Normalize((v2){(goal.x - at.x) * .5f, goal.y - at.y});
    const v2 target = {
        Clamp(at.x + run_distance * direction.x, field.x + 10, field.x + field.width - 10),
        Clamp(at.y + run_distance * direction.y, field.y + 12, field.y + field.height - 12),
    };
    struct run *slot = &give_go->runs[0];
    for (unsigned i = 0; i < max_runs; ++i) {
        struct run *r = &give_go->runs[i];
        if (r->player == passer->header.id && r->until > game->time) { slot = r; break; }
        if (r->until < slot->until) slot = r;
    }
    *slot = (struct run){passer->header.id, target, game->time + run_duration};
}

void football_lab_give_go_run(struct game_state *game) {
    if (!give_go) return;
    for (unsigned i = 0; i < max_runs; ++i) {
        struct run *r = &give_go->runs[i];
        if (r->until <= game->time) continue;
        if (game->gameplay.state_machine.current_state != FS_PLAY) {
            r->until = 0;
            continue;
        }
        struct entity *player = entity_get(game->entity_repository, r->player);
        if (!player || !player->header.alive ||
            player->player.state_machine.current_state != PS_NORMAL ||
            game_input_human_player_by_player_entity_id(game, r->player) ||
            Vector2Distance(player->transform.position, r->target) < 14) {
            r->until = 0;
            continue;
        }
        player->player_controls.steering = entity_player_steer_seek(player, r->target);
        player->player_controls.steering_assisted = true;
    }
}
