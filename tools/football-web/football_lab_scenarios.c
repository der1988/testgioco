#include "football_lab_scenarios.h"

#include "entity.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "events_router.h"
#include "game.h"

#include <math.h>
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


static void initial_ball_and_camera(struct game_state *game, struct entity *controlled,
									struct entity *possessor, v2 neutral)
{
	game->human_players[0].controlled_player.entity_id = controlled->header.id;
	game->human_players[0].controlled_player.last_switch_time = game->time - 1.0;

	struct entity *ball = game->vars.ball.entity;
	const float radius = ball->collider.colliders[0].props.circle.radius;
	if (possessor) {
		const float direction = possessor->player.team_side == TS_HOME ? 1.0f : -1.0f;
		const v2 pos = possessor->transform.position;
		entity_ball_set_position_and_velocity(ball, (v3){pos.x, radius, pos.y + 7 * direction},
											 (v3){0});
		entity_ball_set_last_touch(ball, possessor->header.id, game);
		ball->ball.first_player_possession_time = game->time - 0.12;
		ball->ball.last_loose_time = game->time - 1.0;
		ball->ball.is_on_the_ground = true;
	} else {
		/* Same ball height as a stock kickoff without overwriting user positions. */
		entity_ball_set_position_and_velocity(ball, (v3){neutral.x, BALL_RESTART_HEIGHT, neutral.y},
											 (v3){0});
		entity_ball_set_last_touch(ball, EID_NOT_VALID, game);
		ball->ball.is_on_the_ground = false;
	}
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
		controlled = add_player(game, TS_HOME, (v2){x, target.y - 224 - jitter}, flank > 0 ? 8 : 7, runner);
		struct entity *receiver = add_player(
			game, TS_HOME, (v2){target.x - flank * (42 + jitter * 0.55f), target.y - 130},
			9, runner);
		lab.receiver = receiver->header.id;
		add_player(game, TS_AWAY, (v2){target.x + flank * 99, target.y - 202 - jitter}, 1, opponent);
		possessor = controlled;
	} else if (mode == FOOTBALL_LAB_RECOVER) {
		controlled = add_player(
			game, TS_HOME, (v2){x - flank * 13, target.y - 232 - jitter}, 9, runner);
		possessor = add_player(
			game, TS_AWAY, (v2){x, target.y - 184 - jitter}, 1, opponent);
	} else {
		controlled = add_player(game, TS_HOME, (v2){x, target.y - 155 - jitter}, 9, runner);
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
	initial_ball_and_camera(game, controlled, possessor, (v2){0});
	/* The sandbox is already FS_PLAY; do not fire a kickoff. The event
	 * listener captures goals and exits even if the stock restarts run in
	 * the same outer browser frame and move the ball before the UI polls. */
	events_router_add_listener(game->events_router, on_terminal_event, 5,
							   EVT_GOAL_SCORED, EVT_BALL_OOB_NORTH, EVT_BALL_OOB_SOUTH,
							   EVT_BALL_OOB_EAST, EVT_BALL_OOB_WEST);
}


static float bounded(float v, float low, float high)
{
	return fmaxf(low, fminf(high, v));
}

static int bounded_count(int n, int low, int high)
{
	return n < low ? low : (n > high ? high : n);
}

static float distance_sq(v2 a, v2 b)
{
	const float dx = a.x - b.x, dy = a.y - b.y;
	return dx * dx + dy * dy;
}

static b32 occupied(struct game_state *game, v2 p)
{
	FOR_EACH_ENTITY(entity, game->entity_repository) {
		if (entity->header.alive && entity->header.type == ET_PLAYER &&
			distance_sq(p, entity->transform.position) < 16 * 16) {
			return true;
		}
	}
	return false;
}

static v2 pitch_inset(rect_t field, v2 position)
{
	return (v2){
		bounded(position.x, field.x + 8.0f, field.x + field.width - 8.0f),
		bounded(position.y, field.y + 8.0f, field.y + field.height - 8.0f),
	};
}

static v2 vacant_position(struct game_state *game, v2 desired)
{
	const rect_t field = game->vars.pitch.field;
	desired = pitch_inset(field, desired);
	if (!occupied(game, desired)) {
		return desired;
	}
	/* Keep valid user placements exact; only nudge overlapping tokens or
	 * keepers. Search several rings so even a stack of ten tokens can start. */
	static const v2 offsets[8] = {
		{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {0.7071f, 0.7071f},
		{-0.7071f, 0.7071f}, {0.7071f, -0.7071f}, {-0.7071f, -0.7071f},
	};
	for (int ring = 1; ring <= 7; ++ring) {
		for (int i = 0; i < 8; ++i) {
			const v2 p = pitch_inset(field, (v2){
				desired.x + offsets[i].x * ring * 18,
				desired.y + offsets[i].y * ring * 18,
			});
			if (!occupied(game, p)) {
				return p;
			}
		}
	}
	return desired;
}

static void away_difficulty(struct game_state *game, struct entity *entity, int difficulty)
{
	if (difficulty == 1) {
		return;
	}
	const b32 keeper = entity->goalie.header.enabled;
	struct player_characteristics *c = &entity->player.characteristics;
	c->speed = difficulty == 0 ? 2 : (keeper ? 4 : 5);
	c->acceleration = difficulty == 0 ? 2 : 5;
	c->strength = difficulty == 0 ? 2 : (keeper ? 4 : 5);
	entity_player_recompute_constants(entity, game);
	/* These are per-player clocks used by the stock AI to react to a pass or
	 * shot. Keeping both keepers also keeps difficulty meaningful at 0 blues. */
	const float reaction = difficulty == 0 ? 1.65f : 0.72f;
	entity->player.constants.reaction_time *= reaction;
	entity->player.constants.goalie_reaction_time *= reaction;
}

void football_lab_free_setup(struct game_state *game, int mode, int home_count, int away_count,
							   int difficulty, const float positions[2][10][2],
							   unsigned home_mask, unsigned away_mask, unsigned seed)
{
	if (!game || game->gameplay.mode != GPM_SANDBOX || !game->vars.ball.entity ||
		(mode != FOOTBALL_LAB_TRAINING && mode != FOOTBALL_LAB_FORMATION)) {
		return;
	}
	const b32 training = mode == FOOTBALL_LAB_TRAINING;
	lab.game = game;
	lab.drill = (enum football_lab_drill)mode;
	lab.outcome = FOOTBALL_LAB_PLAYING;

	home_count = bounded_count(home_count, 1, training ? 10 : 5);
	away_count = bounded_count(away_count, training ? 0 : 1, training ? 10 : 5);
	difficulty = bounded_count(difficulty, 0, 2);

	/* Roles feed the existing formation controller, even on a small side. */
	static const u8 role[2][10] = {
		{9, 7, 8, 5, 6, 4, 2, 3, 0, 1},
		{2, 3, 4, 0, 1, 5, 6, 7, 8, 9},
	};
	static const v2 training_offset[2][10] = {
		{{30,-205},{-132,-174},{132,-182},{-75,-264},{77,-253},
		 {0,-312},{-62,-352},{66,-355},{-149,-326},{156,-331}},
		{{20,-128},{-70,-127},{0,-174},{-127,-111},{133,-115},
		 {-70,-221},{66,-218},{-142,-280},{143,-280},{0,-326}},
	};
	static const v2 formation_default[2][5] = {
		{{0.50f,0.41f},{0.28f,0.34f},{0.72f,0.34f},{0.38f,0.22f},{0.62f,0.22f}},
		{{0.50f,0.59f},{0.28f,0.66f},{0.72f,0.66f},{0.38f,0.78f},{0.62f,0.78f}},
	};
	const struct player_characteristics stock = {
		.speed = 3, .acceleration = 3, .strength = 3, .weight = 3,
	};
	const rect_t field = game->vars.pitch.field;
	const v2 south = game->vars.pitch.goal[PSI_SOUTH].center;
	const v2 midpoint = game->vars.pitch.midfield_spot;
	const int count[2] = {home_count, away_count};
	const unsigned mask[2] = {home_mask, away_mask};
	const float flank = mix_seed(seed) & 1u ? 1.0f : -1.0f;
	struct entity *controlled = NULL;

	/* Reuse the two keepers already created by the original sandbox. */
	if (training) {
		FOR_EACH_ENTITY(entity, game->entity_repository) {
			if (entity->header.alive && entity->goalie.header.enabled &&
				entity->player.team_side == TS_AWAY) {
				away_difficulty(game, entity, difficulty);
				break;
			}
		}
	}
	for (int side = 0; side < 2; ++side) {
		for (int i = 0; i < count[side]; ++i) {
			v2 p;
			if (training) {
				const v2 off = training_offset[side][i];
				p = (v2){south.x + flank * off.x, south.y + off.y};
			} else {
				v2 fraction = formation_default[side][i];
				if (positions && (mask[side] & (1u << i)) &&
					isfinite(positions[side][i][0]) && isfinite(positions[side][i][1])) {
					fraction = (v2){bounded(positions[side][i][0], 0, 1),
								   bounded(positions[side][i][1], 0, 1)};
				}
				p = (v2){field.x + field.width * fraction.x,
						 field.y + field.height * fraction.y};
			}
			p = vacant_position(game, p);
			struct entity *player = add_player(game, (enum team_side)side, p, role[side][i], stock);
			if (side == TS_AWAY) {
				if (training) {
					away_difficulty(game, player, difficulty);
				}
			} else if (!controlled ||
					   (!training && distance_sq(p, midpoint) <
						 distance_sq(controlled->transform.position, midpoint))) {
				controlled = player;
			}
		}
	}

	/* No drill event listener or deadline. The original continuing sandbox
	 * resumes after each goal, throw-in, corner or goal kick. */
	initial_ball_and_camera(game, controlled, training ? controlled : NULL, midpoint);
}

int football_lab_result(const struct game_state *game)
{
	if (!game || game != lab.game || lab.drill > FOOTBALL_LAB_RECOVER) {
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
