#include "football_lab_attack.h"
#include "football_lab_scenarios.h"

#include "entity.h"
#include "entity_ball.h"
#include "events_router.h"
#include "game.h"

#include <math.h>
#include <stdint.h>

enum { ATTACK_STAGES = 7, ATTACK_SECONDS = 30 };
static const struct {
	int home, away;
	float depth, far_defender, cover, keeper;
} shape[ATTACK_STAGES] = {
	{5, 1, 151, -42, 0, 40},
	{4, 1, 157,   7, 0, 34},
	{4, 2, 164,  -7, 67, 25},
	{3, 1, 160,  18, 0, 28},
	{3, 2, 167,  11, 61, 22},
	{2, 2, 171,   4, 67, 22},
	{1, 2, 157,  10, 78, 20},
};

static struct {
	const struct game_state *game;
	fg_time_t deadline;
	fg_time_t away_since;
	entity_id_t away_owner;
	enum football_lab_outcome outcome;
} attack;

static uint32_t mix_seed(unsigned seed)
{
	uint32_t n = (uint32_t)seed + UINT32_C(0x9e3779b9);
	n = (n ^ (n >> 16)) * UINT32_C(0x85ebca6b);
	n = (n ^ (n >> 13)) * UINT32_C(0xc2b2ae35);
	return n ^ (n >> 16);
}

static int home_keeps_restart(enum event_type event,struct game_state *game)
{
    const enum team_side last=entity_ball_team_in_possession(game->vars.ball.entity,game);
    if(event==EVT_BALL_OOB_EAST||event==EVT_BALL_OOB_WEST)return last==TS_AWAY;
    if(event==EVT_BALL_OOB_NORTH||event==EVT_BALL_OOB_SOUTH){
        const enum pitch_side end=event==EVT_BALL_OOB_NORTH?PSI_NORTH:PSI_SOUTH;
        const enum team_side defender=game->vars.teams[TS_HOME].play_context.pitch_side==end?TS_HOME:TS_AWAY;
        return (last==defender ? 1-defender : defender)==TS_HOME;
    }
    return 0;
}

static void on_terminal_event(enum event_type event, void *context)
{
	struct game_state *game = context;
	if (game != attack.game || attack.outcome != FOOTBALL_LAB_PLAYING) {
		return;
	}
    // A defender deflecting the ball out can give red a restart, not a turnover.
    // Goals, lost restarts, actual turnovers and the deadline retain their rules.
    if(event!=EVT_GOAL_SCORED&&game->time<attack.deadline&&home_keeps_restart(event,game))return;
	if (event != EVT_GOAL_SCORED || game->time >= attack.deadline) {
		attack.outcome = FOOTBALL_LAB_MISS;
		return;
	}

	/* A goal beyond the south line is a goal for red, even on a deflection.
	 * A north goal (red's own end) cannot clear the attack. */
	const struct entity *home_target = game->vars.pitch.goal[PSI_SOUTH].entity;
	attack.outcome = home_target->goal.scored ? FOOTBALL_LAB_SUCCESS : FOOTBALL_LAB_MISS;
}

void football_lab_attack_setup(struct game_state *game, int stage, unsigned seed)
{
	if (!game || game->gameplay.mode != GPM_SANDBOX || !game->vars.ball.entity) {
		return;
	}
	if (stage < 0) {
		stage = 0;
	} else if (stage >= ATTACK_STAGES) {
		stage = ATTACK_STAGES - 1;
	}

	/* Reuse the stock training creator and its real actors, stats, possession
	 * and camera; move only initial transforms before their first tick. */
	football_lab_free_setup(game, FOOTBALL_LAB_TRAINING, shape[stage].home, shape[stage].away,
							1, NULL, 0, 0, seed);
	attack.game = game;
	attack.deadline = game->time + ATTACK_SECONDS;
	attack.away_since = -1;
	attack.away_owner = EID_NOT_VALID;
	attack.outcome = FOOTBALL_LAB_PLAYING;

	const uint32_t lane = mix_seed(seed);
	const float flank = (lane & 1u) ? 1.0f : -1.0f;
	const float jitter = (float)((lane >> 1) % 17u) - 8.0f;
	const v2 target = game->vars.pitch.goal[PSI_SOUTH].center;
	const float depth = shape[stage].depth;
	const v2 reds[5] = {
		{31 + jitter * 0.6f, -depth - jitter},
		{-51 - jitter * 0.35f, -depth + 45},
		{96 + jitter * 0.4f, -depth + 22},
		{-116 + jitter * 0.4f, -depth - 18},
		{12, -depth - 64},
	};
	const v2 blues[2] = {
		{shape[stage].far_defender - jitter * 0.4f, -depth + 71},
		{shape[stage].cover, -depth + 45 - jitter * 0.6f},
	};
	int red = 0, blue = 0;
	FOR_EACH_ENTITY(player, game->entity_repository) {
		if (!player->header.alive || player->header.type != ET_PLAYER) {
			continue;
		}
		const enum team_side side = player->player.team_side;
		if (player->goalie.header.enabled) {
			if (side == TS_AWAY) {
				/* Visible far-side bias on the early shots. The keeper still
				 * rushes, dives and plays the ball using the original AI. */
				player->transform.position = (v2){target.x - flank * shape[stage].keeper,
												 target.y - 7};
			}
			continue;
		}
		if ((side == TS_HOME && red >= shape[stage].home) ||
			(side == TS_AWAY && blue >= shape[stage].away)) {
			continue;
		}
		const v2 offset = side == TS_HOME ? reds[red++] : blues[blue++];
		player->transform.position = (v2){target.x + flank * offset.x, target.y + offset.y};
	}

	struct entity *controlled = entity_get(
		game->entity_repository, game->human_players[0].controlled_player.entity_id);
	if (controlled) {
		struct entity *ball = game->vars.ball.entity;
		const v2 p = controlled->transform.position;
		const float r = ball->collider.colliders[0].props.circle.radius;
		entity_ball_set_position_and_velocity(ball, (v3){p.x, r, p.y + 7}, (v3){0});
		game->vars.ball.possession_at_tick_start = entity_ball_player_in_possession(ball, game);
		if (game->vars.camera_entity) {
			game->vars.camera_entity->transform.position = ball->transform.position;
		}
	}

	/* Captures the edge/goal from the real engine before its next substep
	 * resumes play and may reposition the ball. Host UI owns the reset. */
	events_router_add_listener(game->events_router, on_terminal_event, 5,
							   EVT_GOAL_SCORED, EVT_BALL_OOB_NORTH, EVT_BALL_OOB_SOUTH,
							   EVT_BALL_OOB_EAST, EVT_BALL_OOB_WEST);
}

int football_lab_attack_result(struct game_state *game)
{
	if (!game || game != attack.game) {
		return FOOTBALL_LAB_PLAYING;
	}
	if (attack.outcome != FOOTBALL_LAB_PLAYING) {
		return attack.outcome;
	}
	if (game->time >= attack.deadline) {
		attack.outcome = FOOTBALL_LAB_MISS;
		return attack.outcome;
	}

	struct entity *ball = game->vars.ball.entity;
	const struct ball_possession possession = entity_ball_player_in_possession(ball, game);
	const struct entity *owner = entity_get(game->entity_repository, possession.entity_id);
	const b32 away = owner && owner->header.alive && owner->header.type == ET_PLAYER &&
					 owner->player.team_side == TS_AWAY;
	if (away && possession.type == BPOS_IN_HANDS) {
		attack.outcome = FOOTBALL_LAB_MISS;
	} else if (away && possession.type == BPOS_PLAYABLE) {
		/* A touch, deflection, or ball running away from the defender is not
		 * a turnover. Require control across consecutive game frames. */
		if (attack.away_owner != possession.entity_id || attack.away_since < 0) {
			attack.away_owner = possession.entity_id;
			attack.away_since = game->time;
		} else if (game->time - attack.away_since >= 0.26) {
			attack.outcome = FOOTBALL_LAB_MISS;
		}
	} else {
		attack.away_since = -1;
		attack.away_owner = EID_NOT_VALID;
	}
	return attack.outcome;
}

int football_lab_attack_seconds_remaining(const struct game_state *game)
{
	if (!game || game != attack.game) {
		return ATTACK_SECONDS;
	}
	const double remaining = attack.deadline - game->time;
	return remaining <= 0 ? 0 : (remaining >= ATTACK_SECONDS ? ATTACK_SECONDS :
									 (int)ceil(remaining));
}
