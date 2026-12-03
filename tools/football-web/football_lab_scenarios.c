#include "football_lab_scenarios.h"

#include "entity.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "events_router.h"
#include "game.h"

#include <stdint.h>

/* The browser bridge owns one live sandbox game at a time. This state only
 * recognizes that game; the stock game's repository, systems, and AI own play. */
static struct {
	const struct game_state *game;
	enum football_lab_drill drill;
	enum football_lab_outcome outcome;
	fg_time_t started;
	fg_time_t deadline;
	entity_id_t starter;
	entity_id_t receiver;
	b32 passed;
	b32 received;
	b32 recovered;
} lab;

static uint32_t mix_seed(unsigned seed)
{
	uint32_t n = (uint32_t)seed + UINT32_C(0x9e3779b9);
	n = (n ^ (n >> 16)) * UINT32_C(0x85ebca6b);
	n = (n ^ (n >> 13)) * UINT32_C(0xc2b2ae35);
	return n ^ (n >> 16);
}

static struct entity *add_player(struct game_state *game, enum team_side team, v2 position,
								 u8 slot, struct player_characteristics qualities)
{
	struct entity *player = entity_player_create((struct player_config){
													 .position = position,
													 .team_side = team,
													 .team_formation_position_idx = slot,
													 .characteristics = qualities,
												 },
												 game);
	/* A fresh actor hasn't just kicked or been tackled. At t=0 the
	 * regular systems interpret the default zero timestamps as a fresh lockout. */
	player->player.last_kick_time = game->time - 1.0;
	player->player.last_tackle_dispossession_time = game->time - 1.0;
	player->player.last_dispossession_time = game->time - 1.0;
	return player;
}

static b32 is_home_outfielder(const struct game_state *game, entity_id_t id)
{
	const struct entity *entity = entity_get(game->entity_repository, id);
	return entity && entity->header.type == ET_PLAYER && entity->player.team_side == TS_HOME &&
		   !entity->goalie.header.enabled;
}

static void observe_play(const struct game_state *game)
{
	const struct component_ball *ball = &game->vars.ball.entity->ball;
	if (lab.drill == FOOTBALL_LAB_ONE_TWO) {
		/* Read real play and touch, not proximity or a raw input button.
		 * Manual passes count as well as assisted ones. A reception followed
		 * by the original player's shot still counts as a give-and-go. */
		if (ball->last_play_time > lab.started && ball->last_play_entity_id == lab.starter &&
			(ball->last_play_type == BPT_PASS || ball->last_play_type == BPT_LONG_PASS)) {
			lab.passed = true;
		}
		if (lab.passed && ball->last_touch_entity_id == lab.receiver) {
			lab.received = true;
		}
	} else if (lab.drill == FOOTBALL_LAB_RECOVER && ball->last_touch_time > lab.started &&
			   is_home_outfielder(game, ball->last_touch_entity_id)) {
		lab.recovered = true;
	}
}

static void on_terminal_event(enum event_type event, void *context)
{
	const struct game_state *game = context;
	if (game != lab.game || lab.outcome != FOOTBALL_LAB_PLAYING) {
		return;
	}
	if (event != EVT_GOAL_SCORED) {
		lab.outcome = FOOTBALL_LAB_MISS;
		return;
	}

	observe_play(game);
	const struct entity *home_target = game->vars.pitch.goal[PSI_SOUTH].entity;
	const struct component_ball *ball = &game->vars.ball.entity->ball;
	/* A goal in the opposite net is never success. A deflection on a home
	 * shot still counts, but an unprompted own goal by the opposing AI does not. */
	const b32 home_play = is_home_outfielder(game, ball->last_touch_entity_id) ||
						  (ball->last_play_time > lab.started &&
						   is_home_outfielder(game, ball->last_play_entity_id));
	const b32 drill_play = lab.drill == FOOTBALL_LAB_SHOOT ||
						   (lab.drill == FOOTBALL_LAB_ONE_TWO && lab.received) ||
						   (lab.drill == FOOTBALL_LAB_RECOVER && lab.recovered);
	lab.outcome = home_target->goal.scored && home_play && drill_play ?
					  FOOTBALL_LAB_SUCCESS :
					  FOOTBALL_LAB_MISS;
}

void football_lab_setup(struct game_state *game, int mode, unsigned seed)
{
	if (!game || game->gameplay.mode != GPM_SANDBOX || !game->vars.ball.entity) {
		return;
	}
	if (mode < FOOTBALL_LAB_SHOOT || mode > FOOTBALL_LAB_RECOVER) {
		mode = FOOTBALL_LAB_SHOOT;
	}

	lab.game = game;
	lab.drill = (enum football_lab_drill)mode;
	lab.outcome = FOOTBALL_LAB_PLAYING;
	lab.started = game->time;
	lab.deadline = game->time + (mode == FOOTBALL_LAB_SHOOT ? 24.0 : 38.0);
	lab.starter = lab.receiver = EID_NOT_VALID;
	lab.passed = lab.received = lab.recovered = false;

	const uint32_t lane = mix_seed(seed);
	const float flank = (lane & 1u) ? 1.0f : -1.0f;
	const float jitter = (float)((lane >> 1) % 17u) - 8.0f;
	const v2 target = game->vars.pitch.goal[PSI_SOUTH].center;
	const struct player_characteristics runner = {
		.speed = 4, .acceleration = 4, .strength = 3, .weight = 3,
	};
	const struct player_characteristics opponent = {
		.speed = 3, .acceleration = 3, .strength = 3, .weight = 3,
	};

	const float x = target.x + flank * (31.0f + jitter * 0.6f);
	struct entity *controlled, *possessor;
	if (mode == FOOTBALL_LAB_ONE_TWO) {
		controlled = add_player(game, TS_HOME, (v2){x, target.y - 164 - jitter}, flank > 0 ? 8 : 7, runner);
		struct entity *receiver = add_player(
			game, TS_HOME, (v2){target.x - flank * (28 + jitter * 0.35f), target.y - 108},
			9, runner);
		lab.receiver = receiver->header.id;
		add_player(game, TS_AWAY, (v2){target.x + flank * 70, target.y - 151 - jitter}, 1, opponent);
		possessor = controlled;
	} else if (mode == FOOTBALL_LAB_RECOVER) {
		controlled = add_player(
			game, TS_HOME, (v2){x - flank * 3, target.y - 190 - jitter}, 9, runner);
		possessor = add_player(
			game, TS_AWAY, (v2){x, target.y - 171 - jitter}, 1, opponent);
	} else {
		controlled = add_player(game, TS_HOME, (v2){x, target.y - 105 - jitter}, 9, runner);
		possessor = controlled;
		/* Readable open lane on the very first touch. After setup the same
		 * keeper still reads the shot, comes across, dives and claims. */
		FOR_EACH_ENTITY(entity, game->entity_repository) {
			if (entity->header.alive && entity->goalie.header.enabled &&
				entity->player.team_side == TS_AWAY) {
				entity->transform.position = (v2){target.x - flank * 45.0f, target.y - 7.0f};
				break;
			}
		}
	}
	lab.starter = controlled->header.id;
	game->human_players[0].controlled_player.entity_id = controlled->header.id;
	game->human_players[0].controlled_player.last_switch_time = game->time - 1.0;

	const float direction = possessor->player.team_side == TS_HOME ? 1.0f : -1.0f;
	const v2 player_pos = possessor->transform.position;
	struct entity *ball = game->vars.ball.entity;
	const float radius = ball->collider.colliders[0].props.circle.radius;
	entity_ball_set_position_and_velocity(ball, (v3){player_pos.x, radius, player_pos.y + 7 * direction},
										 (v3){0});
	entity_ball_set_last_touch(ball, possessor->header.id, game);
	ball->ball.first_player_possession_time = game->time - 0.12;
	ball->ball.last_loose_time = game->time - 1.0;
	ball->ball.is_on_the_ground = true;
	game->vars.ball.possession_at_tick_start = entity_ball_player_in_possession(ball, game);

	/* Start on the action, not at the camera's desktop bootstrap position.
	 * The ordinary camera still tracks the ball on every subsequent tick. */
	struct entity *camera = game->vars.camera_entity;
	if (camera) {
		camera->transform.position = ball->transform.position;
		camera->physics.velocity = (v2){0};
		camera->camera.offset = (v2){0};
	}
	game->vars.is_debug_log_shown = false;

	/* The sandbox is already FS_PLAY; do not fire a kickoff. The event
	 * listener captures goals and exits even if the stock restarts run in
	 * the same outer browser frame and move the ball before the UI polls. */
	events_router_add_listener(game->events_router, on_terminal_event, 5,
							   EVT_GOAL_SCORED, EVT_BALL_OOB_NORTH, EVT_BALL_OOB_SOUTH,
							   EVT_BALL_OOB_EAST, EVT_BALL_OOB_WEST);
}

int football_lab_result(const struct game_state *game)
{
	if (!game || game != lab.game) {
		return FOOTBALL_LAB_PLAYING;
	}
	if (lab.outcome == FOOTBALL_LAB_PLAYING) {
		observe_play(game);
		if (game->time >= lab.deadline) {
			lab.outcome = FOOTBALL_LAB_MISS;
		}
	}
	return lab.outcome;
}
