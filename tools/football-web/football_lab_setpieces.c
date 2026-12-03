#include "football_lab_setpieces.h"

#include "entity.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "events_router.h"
#include "game.h"
#include "sprite.h"

#include <math.h>
#include <stdint.h>
#include <string.h>

enum { SQUARE = 1, CROSS = 2, WALL_MAX = 5 };
enum stage { SET, RUNNING, SHOT };
enum outcome { PLAYING, GOAL, MISS };

struct free_kick {
	const struct game_state *game;
	enum football_lab_setpiece kind;
	enum stage stage;
	enum outcome result;
	v2 spot;
	v2 goal;
	float sign;
	float radius;
	float wall_y;
	float wall_height;
	float gap_x;
	entity_id_t striker;
	struct { v2 position; entity_id_t id; } wall[WALL_MAX];
	unsigned wall_count;
	int buttons;
	float aim;
	float meter;
	float charge;
	float curve;
	float previous_up;
	float snap;
	float elapsed;
	float shot_time;
	float bend;
	float dive;
	v3 previous;
	b32 charging;
	b32 wall_hit;
};

static struct free_kick piece;

static float limit(float value, float min, float max)
{
	return fminf(max, fmaxf(min, value));
}

static float stick(float raw)
{
	return isfinite(raw) ? limit(raw, -1.0f, 1.0f) : 0.0f;
}

static float decay(float old, float target, float response, float dt)
{
	return old + (target - old) * (1.0f - expf(-response * dt));
}

static struct entity *spawn(struct game_state *game, enum team_side side, v2 point, u8 slot)
{
	struct entity *player = entity_player_create((struct player_config){
		.position = point,
		.team_side = side,
		.team_formation_position_idx = slot,
		.characteristics = {.speed = 4, .acceleration = 4, .strength = 3, .weight = 3},
	}, game);
	player->player.last_kick_time = game->time - 1.0;
	player->player.last_tackle_dispossession_time = game->time - 1.0;
	player->player.last_dispossession_time = game->time - 1.0;
	player->sprite.orientation = side == TS_HOME ? SO_DOWN : SO_UP;
	return player;
}

static void terminal(enum event_type event, void *context)
{
	const struct game_state *game = context;
	if (game != piece.game || piece.stage != SHOT || piece.result != PLAYING)
		return;
	const struct entity *goal = game->vars.pitch.goal[PSI_SOUTH].entity;
	piece.result = (event == EVT_GOAL_SCORED && goal && goal->goal.scored) ? GOAL : MISS;
}

static void striker_position(struct game_state *game, float distance, float approach)
{
	struct entity *striker = entity_get(game->entity_repository, piece.striker);
	if (!striker) return;
	striker->transform.position = (v2){piece.spot.x + approach, piece.spot.y - distance};
	striker->sprite.orientation = sprite_calculate_orientation((v2){piece.aim - piece.spot.x - approach, 41});
	entity_player_update_colliders(striker);
}

void football_lab_setpieces_setup(struct game_state *game, int mode, unsigned seed)
{
	if (!game || mode < FOOTBALL_LAB_FK_POWER || mode > FOOTBALL_LAB_FK_RUNUP ||
		game->gameplay.mode != GPM_SANDBOX || !game->vars.ball.entity)
		return;
	memset(&piece, 0, sizeof piece);
	piece.game = game;
	piece.kind = (enum football_lab_setpiece)mode;
	piece.sign = ((uint32_t)seed * UINT32_C(1664525) + UINT32_C(1013904223)) & 1u ? 1 : -1;
	piece.goal = game->vars.pitch.goal[PSI_SOUTH].center;

	static const float x_offset[] = {31, 65, 17, 41, 54};
	static const float depth[] = {166, 181, 190, 163, 205};
	static const float wall_distance[] = {92, 87, 99, 76, 97};
	static const float height[] = {14, 19, 18, 24, 14};
	static const unsigned counts[] = {3, 3, 4, 4, 3};
	const unsigned n = (unsigned)(mode - FOOTBALL_LAB_FK_POWER);
	const float jitter = ((seed >> 3) % 7) - 3.0f;
	piece.spot = (v2){piece.goal.x + piece.sign * (x_offset[n] + jitter), piece.goal.y - depth[n]};
	piece.wall_count = counts[n];
	piece.wall_y = piece.spot.y + wall_distance[n];
	piece.wall_height = height[n];
	piece.aim = piece.goal.x - piece.sign * 15;
	const float wall_fraction = wall_distance[n] / depth[n];
	const float wall_mid = piece.spot.x + (piece.aim - piece.spot.x) * wall_fraction;
	piece.gap_x = wall_mid + piece.sign * 4;

	struct entity *striker = spawn(game, TS_HOME, piece.spot, 9);
	piece.striker = striker->header.id;
	striker_position(game, mode == FOOTBALL_LAB_FK_RUNUP ? 34 : 14,
					 mode == FOOTBALL_LAB_FK_RUNUP ? piece.sign * 10 : 0);
	game->human_players[0].controlled_player.entity_id = piece.striker;
	game->human_players[0].controlled_player.last_switch_time = game->time - 1.0;

	for (unsigned i = 0; i < piece.wall_count; i++) {
		float offset = ((float)i - ((float)piece.wall_count - 1) * 0.5f) * 15;
		if (mode == FOOTBALL_LAB_FK_GROUND) {
			static const float gap[] = {-37, -22, 16, 31};
			offset = gap[i] * piece.sign + piece.sign * 4;
		} else if (mode == FOOTBALL_LAB_FK_CURVE) {
			offset += piece.sign * 10;
		}
		piece.wall[i].position = (v2){wall_mid + offset, piece.wall_y};
		piece.wall[i].id = spawn(game, TS_AWAY, piece.wall[i].position, 2 + i)->header.id;
	}
	FOR_EACH_ENTITY(entity, game->entity_repository) {
		if (entity->header.alive && entity->goalie.header.enabled && entity->player.team_side == TS_AWAY) {
			entity->transform.position = (v2){piece.goal.x + piece.sign * (n == 3 ? 31 : 26), piece.goal.y - 7};
			break;
		}
	}

	struct entity *ball = game->vars.ball.entity;
	piece.radius = ball->collider.colliders[0].props.circle.radius;
	entity_ball_set_position_and_velocity(ball, (v3){piece.spot.x, piece.radius, piece.spot.y}, (v3){0});
	entity_ball_set_last_touch(ball, EID_NOT_VALID, game);
	ball->ball.is_on_the_ground = true;
	game->vars.ball.possession_at_tick_start = entity_ball_player_in_possession(ball, game);
	piece.previous = (v3){piece.spot.x, piece.radius, piece.spot.y};
	struct entity *camera = game->vars.camera_entity;
	if (camera) {
		camera->transform.position = (v2){(piece.spot.x + piece.goal.x) * 0.5f,
										(piece.spot.y + piece.goal.y) * 0.5f + 17};
		camera->physics.velocity = (v2){0};
		camera->camera.offset = (v2){0};
	}
	game->vars.is_debug_log_shown = false;
	events_router_add_listener(game->events_router, terminal, 5,
							   EVT_GOAL_SCORED, EVT_BALL_OOB_NORTH, EVT_BALL_OOB_SOUTH,
							   EVT_BALL_OOB_EAST, EVT_BALL_OOB_WEST);
}

static void launch(struct game_state *game, float target, float speed, float loft, float bend, float dive)
{
	const v2 delta = { target - piece.spot.x, piece.goal.y - piece.spot.y };
	const float len = hypotf(delta.x, delta.y);
	const v2 direction = { delta.x / len, delta.y / len };
	struct entity *ball = game->vars.ball.entity;
	/* Start the real intentional play (touch restrictions, keeper recognition,
	 * animation and goal machinery), then choose the strike's launch vector.
	 * The ordinary 3-D ball, ground friction, keeper and crossbar run from here. */
	entity_ball_set_position_and_velocity(ball, (v3){piece.spot.x, piece.radius, piece.spot.y},
										  (v3){direction.x * speed, loft, direction.y * speed});
	entity_ball_set_last_touch(ball, piece.striker, game);
	const delta_time_t engine_dt = game->dt;
	if (game->dt <= 0) game->dt = 1.0 / 120.0;
	entity_ball_shoot(ball, piece.striker, direction, 0, 0, false, game);
	game->dt = engine_dt;
	/* Some engine accessibility presets clear inertia on shoot. Keep the
	 * authored shot equally reproducible under either preset. */
	ball->physics3d.velocity = (v3){direction.x * speed, loft, direction.y * speed};
	ball->ball.after_touch.active = false;
	const int orient_sign = target < piece.spot.x ? -1 : 1;
	striker_position(game, 9.0f, orient_sign * 1.5f);
	struct entity *striker = entity_get(game->entity_repository, piece.striker);
	if (striker) striker->player.last_kick_time = game->time;
	piece.stage = SHOT;
	piece.bend = bend;
	piece.dive = dive;
	piece.shot_time = 0;
}

static void hold_wall(struct game_state *game)
{
	for (unsigned i = 0; i < piece.wall_count; ++i) {
		struct entity *defender = entity_get(game->entity_repository, piece.wall[i].id);
		if (!defender || !defender->header.alive)
			continue;
		defender->transform.position = piece.wall[i].position;
		defender->physics.velocity = (v2){0};
		defender->physics.accel = (v2){0};
		defender->sprite.orientation = SO_UP;
	}
}

static void trace_wall(struct game_state *game, struct entity *ball, v3 *now)
{
	/* Standing-wall contact is swept against the same real outfielders that
	 * are drawn; the net and keeper still use the stock engine collision. */
	const float line = piece.wall_y - (PLAYER_COLLIDER_BODY_RADIUS + piece.radius) * 0.64f;
	if (piece.wall_hit || piece.previous.z >= line || now->z < line) return;
	const float a = (line - piece.previous.z) / (now->z - piece.previous.z);
	const float x = piece.previous.x + (now->x - piece.previous.x) * a;
	const float y = piece.previous.y + (now->y - piece.previous.y) * a;
	if (y - piece.radius > piece.wall_height) return;
	for (unsigned i = 0; i < piece.wall_count; ++i) {
		const float gap = x - piece.wall[i].position.x;
		if (fabsf(gap) > PLAYER_COLLIDER_BODY_RADIUS + piece.radius + 1.65f) continue;
		v3 velocity = ball->physics3d.velocity;
		velocity.z *= -.34f;
		velocity.x = velocity.x * .31f + gap * 6;
		velocity.y = fmaxf(15, fabsf(velocity.y) * .45f + 19);
		*now = (v3){x, y, line - 0.45f};
		entity_ball_set_position_and_velocity(ball, *now, velocity);
		entity_ball_set_last_touch(ball, piece.wall[i].id, game);
		piece.wall_hit = true;
		break;
	}
}

static int flight(struct game_state *game, float dt)
{
	struct entity *ball = game->vars.ball.entity;
	v3 now = (v3){ball->transform.position.x, ball->transform.virtual_height, ball->transform.position.y};
	piece.shot_time += dt;
	if (piece.result != PLAYING) return 1;
	trace_wall(game, ball, &now);
	piece.previous = now;
	if (!piece.wall_hit && now.y > piece.radius + .05f) {
		if (piece.shot_time > .075f && piece.shot_time < .85f) {
			const float s = limit((piece.shot_time - .075f) / .77f, 0, 1);
			ball->physics3d.velocity.x += piece.bend * (1.0f - s * .75f) * dt;
		}
		if (piece.shot_time > .30f && piece.shot_time < .89f) {
			const float s = limit((piece.shot_time - .30f) / .18f, 0, 1);
			ball->physics3d.velocity.y -= piece.dive * s * dt;
		}
	}
	const struct ball_possession pos = entity_ball_player_in_possession(ball, game);
	const float speed = hypotf(ball->physics3d.velocity.x, ball->physics3d.velocity.z);
	if (pos.type == BPOS_IN_HANDS || piece.shot_time > 4.0f ||
		(piece.shot_time > .55f && (speed < 16 || (piece.wall_hit && ball->physics3d.velocity.z < -8))))
		piece.result = MISS;
	return 1;
}

int football_lab_setpieces_tick(struct game_state *game, float dt, float mx, float my,
							   float rx, float ry, float lt, float rt, int buttons)
{
	if (!game || game != piece.game) return 1;
	dt = isfinite(dt) ? limit(dt, 0, .055f) : 0;
	if (piece.stage == SHOT) {
		if (piece.shot_time < 1.05f && piece.result == PLAYING) hold_wall(game);
		return flight(game, dt);
	}
	const int down = buttons & ~piece.buttons;
	const int up = piece.buttons & ~buttons;
	piece.buttons = buttons;
	mx = stick(mx); my = stick(my); rx = stick(rx); ry = stick(ry);
	lt = limit(stick(lt), 0, 1);
	rt = limit(stick(rt), 0, 1);
	if (fabsf(mx) > .14f || fabsf(my) > .35f)
		piece.aim = decay(piece.aim, piece.goal.x + mx * 42.0f, 12, dt);
	if (piece.kind != FOOTBALL_LAB_FK_RUNUP)
		striker_position(game, 14, 0);

	switch (piece.kind) {
	case FOOTBALL_LAB_FK_POWER:
		if (buttons & SQUARE) piece.charge = limit(piece.charge + .97f * dt, 0, 1);
		piece.meter = piece.charge;
		if (up & SQUARE) {
			const float p = piece.charge;
			launch(game, piece.aim, 185 + 225 * p, 16 + 77 * p, 0, 0);
		}
		break;
	case FOOTBALL_LAB_FK_CURVE:
		if (rt > .11f) {
			piece.charging = true;
			piece.charge = fmaxf(piece.charge, rt);
			piece.curve = decay(piece.curve, rx, 16, dt);
			piece.meter = piece.charge;
		} else if (piece.charging) {
			const float bend = piece.curve;
			launch(game, piece.aim - bend * 65, 245 + 95 * piece.charge,
				   49 + piece.charge * 16, bend * 345, 0);
		}
		break;
	case FOOTBALL_LAB_FK_DIP: {
		const float activation = fmaxf(0, -ry);
		if (activation > .17f) {
			piece.charging = true;
			piece.charge = fmaxf(piece.charge, activation);
			if (dt > 0) piece.snap = fmaxf(piece.snap, limit((activation - piece.previous_up) / (dt * 9), 0, 1));
			piece.meter = piece.charge;
		} else if (piece.charging) {
			if (piece.charge > .58f)
				launch(game, piece.aim, 278 + piece.charge * 52, 77 + piece.charge * 16,
					   0, 140 + piece.snap * 118);
			else {
				piece.charging = false;
				piece.snap = piece.charge = piece.meter = 0;
			}
		}
		piece.previous_up = activation;
		break;
	}
	case FOOTBALL_LAB_FK_GROUND: {
		const float wall_ratio = (piece.wall_y - piece.spot.y) / (piece.goal.y - piece.spot.y);
		const float gap_target = piece.spot.x + (piece.gap_x - piece.spot.x) / wall_ratio;
		const float target = piece.aim + (gap_target - piece.aim) * lt * .82f;
		const float deviation = fabsf((target - piece.spot.x) * wall_ratio + piece.spot.x - piece.gap_x);
		const float alignment = limit(1 - deviation / 22, 0, 1);
		piece.meter = lt * alignment;
		if ((down & SQUARE) && lt > .18f)
			launch(game, target, 237 + 76 * lt + 13 * alignment, 0, 0, 0);
		break;
	}
	case FOOTBALL_LAB_FK_RUNUP:
		if (piece.stage == SET && (down & CROSS)) {
			piece.stage = RUNNING;
			piece.elapsed = 0;
		}
		if (piece.stage == RUNNING) {
			piece.elapsed += dt;
			const float progress = limit(piece.elapsed / .66f, 0, 1);
			const float ease = .2f * progress + .8f * progress * progress;
			striker_position(game, 34 - 24 * ease, piece.sign * 10 * (1 - ease));
			piece.meter = progress;
			if ((down & SQUARE) && piece.elapsed > .10f) {
				const float timing = limit(1 - fabsf(piece.elapsed - .64f) / .40f, 0, 1);
				const float error = (piece.elapsed - .64f) * 49 * piece.sign;
				launch(game, piece.aim + error, 180 + timing * 239, 15 + timing * 63, 0, 0);
			} else if (piece.elapsed > 1.10f) {
				striker_position(game, 34, piece.sign * 10);
				piece.stage = SET;
				piece.meter = 0;
			}
		}
		break;
	}
	return piece.stage == SHOT;
}

int football_lab_setpieces_result(struct game_state *game)
{
	return game && game == piece.game ? piece.result : PLAYING;
}

float football_lab_setpieces_meter_value(void)
{
	return limit(piece.meter, 0, 1);
}
