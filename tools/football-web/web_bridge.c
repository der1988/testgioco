#include "game.h"
#include "football_lab_history.h"
#include "football_lab_scenarios.h"
#include "football_lab_attack.h"
#include "football_lab_attack_progress.h"
#include "football_lab_challenges.h"
#include "football_lab_setpieces.h"
#include "asset_manager.h"
#include "layer.h"
#include "platform.h"
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <emscripten/emscripten.h>

static struct assets loaded_assets;
static struct game_state *game;
static memory_arena_handle_t *pool, *scene;
enum { LAB_TRAINING = 3, LAB_ATTACK = 5, LAB_SET_FIRST = 10, LAB_SET_LAST = 14,
       LAB_CHALLENGE_FIRST = 20, LAB_CHALLENGE_LAST = 24 };
static int scenario, input_buttons, challenge_outcome, attack_transition;
static float axis_x, axis_y, right_x, right_y, trigger_l, trigger_r;
static double last_frame, attack_pause;
static unsigned run_seed;
static struct football_lab_attack_progress attack;

static struct { int home, away, difficulty; } setup = {.home=3,.away=3,.difficulty=1};

static int bounded(int n, int lo, int hi) {
    return n < lo ? lo : n > hi ? hi : n;
}
static float unit_axis(float x) { return isfinite(x) ? fmaxf(-1,fminf(1,x)) : 0; }

static int is_setpiece(int mode) { return mode >= LAB_SET_FIRST && mode <= LAB_SET_LAST; }
static int is_challenge(int mode) {
    return mode >= LAB_CHALLENGE_FIRST && mode <= LAB_CHALLENGE_LAST;
}

EMSCRIPTEN_KEEPALIVE void football_lab_configure(int home, int away, int difficulty) {
    setup.home = bounded(home, 1, 10);
    setup.away = bounded(away, 0, 10);
    setup.difficulty = bounded(difficulty, 0, 2);
}

EMSCRIPTEN_KEEPALIVE void football_lab_setpieces_input(float rx, float ry, float lt, float rt) {
    right_x = unit_axis(rx);
    right_y = unit_axis(ry);
    trigger_l = fmaxf(0,unit_axis(lt));
    trigger_r = fmaxf(0,unit_axis(rt));
}

EMSCRIPTEN_KEEPALIVE void football_lab_input(float x, float y, int buttons) {
    axis_x = unit_axis(x);
    axis_y = unit_axis(y);
    input_buttons=buttons & 63;
}

b32 platform_input_device_keyboard_is_key_down(enum platform_input_device_keyboard_key key) {
    (void)key; return false;
}
b32 platform_input_device_gamepad_is_button_down(
    platform_gamepad_device_id_t id, enum platform_input_device_gamepad_button button) {
    if(id) return false;
    int mask=0;
    switch(button) {
    case PLATFORM_INPUT_DEVICE_GAMEPAD_BUTTON_LEFT: mask=1; break;
    case PLATFORM_INPUT_DEVICE_GAMEPAD_BUTTON_DOWN: mask=2; break;
    case PLATFORM_INPUT_DEVICE_GAMEPAD_BUTTON_UP: mask=4; break;
    case PLATFORM_INPUT_DEVICE_GAMEPAD_BUTTON_RIGHT: mask=8; break;
    case PLATFORM_INPUT_DEVICE_GAMEPAD_BUTTON_SHOULDER_LEFT: mask=16; break;
    case PLATFORM_INPUT_DEVICE_GAMEPAD_BUTTON_SHOULDER_RIGHT: mask=32; break;
    default: break;
    }
    return (input_buttons & mask)!=0;
}
f32 platform_input_device_gamepad_get_axis_state(
    platform_gamepad_device_id_t id, enum platform_input_device_gamepad_axis axis) {
    if(id) return 0;
    if(axis==PLATFORM_INPUT_DEVICE_GAMEPAD_AXIS_LEFT_X) return axis_x;
    if(axis==PLATFORM_INPUT_DEVICE_GAMEPAD_AXIS_LEFT_Y) return axis_y;
    return 0;
}

/* Disable developer UI/network/debug history in the browser edition. */
layer_debug_t *layer_debug_create(struct game_state *state) { (void)state; return NULL; }
void layer_debug_destroy(layer_debug_t *handle) { (void)handle; }
void layer_debug_reset(layer_debug_t *handle) { (void)handle; }
void layer_debug_queue_draw_text(layer_debug_t *handle, const char *text) { (void)handle; (void)text; }
void layer_debug_draw(layer_debug_t *handle) { (void)handle; }

static int prepare_video(void) {
    if (pool) return scene != NULL;
    SetTraceLogLevel(LOG_WARNING);
    SetExitKey(KEY_NULL);
    InitWindow(1280,720,"Moonybaboon LAB | Calcio");
    if (!IsWindowReady()) return 0;
    void *base = malloc(Megabytes(24));
    if (!base) return 0;
    pool = memory_arena_create_default("assets",base,Megabytes(24));
    loaded_assets = asset_manager_load_everything(pool);
    void *scene_memory = memory_arena_push(pool,Megabytes(12));
    if (!scene_memory) return 0;
    scene = memory_arena_create_default("drill",scene_memory,Megabytes(12));
    return scene != NULL;
}

static int restart_world(void) {
    if (!prepare_video()) return 0;
    if (game) game_play_destroy(game);
    memory_arena_reset(scene);
    football_lab_input(0,0,0);
    football_lab_setpieces_input(0,0,0,0);
    game=game_play_init((struct game_config){
        .screen_width=1280,.screen_height=720,.virtual_screen_width=640,.virtual_screen_height=360,
        .gameplay_mode=GPM_SANDBOX
    },loaded_assets,scene);
    if (!game) return 0;
    if (scenario == LAB_TRAINING) {
        football_lab_free_setup(game,LAB_TRAINING,setup.home,setup.away,setup.difficulty,
                                NULL,0,0,run_seed);
    } else if (scenario == LAB_ATTACK) {
        // Retry keeps the same stage and setup, with no reset of the player's progress.
        football_lab_attack_setup(game,attack.stage,run_seed + (unsigned)attack.stage * 0x9e3779b9u);
    } else if (is_setpiece(scenario)) {
        football_lab_setpieces_setup(game,scenario,run_seed);
    } else {
        football_lab_challenges_setup(game,scenario,run_seed);
    }
    football_lab_history_reset(game,scenario == LAB_TRAINING);
    last_frame = game->current_time = GetTime();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int football_lab_start(int mode, unsigned seed) {
    if (mode != LAB_TRAINING && mode != LAB_ATTACK && !is_setpiece(mode) && !is_challenge(mode))
        return 0;
    scenario = mode;
    run_seed = seed;
    challenge_outcome = attack_transition = 0;
    attack_pause = 0;
    attack = football_lab_attack_new();
    return restart_world();
}

EMSCRIPTEN_KEEPALIVE void football_lab_frame(void) {
    if (!game || football_lab_history_viewing(game)) return;
    const double now = GetTime();
    const float dt = fmaxf(0,fminf(.05,(float)(now - last_frame)));
    last_frame = now;
    if (attack_transition) {
        // Give the goal or loss a short visible beat without consuming the
        // next attempt's 30 seconds. Only the player-facing frame loop clocks it.
        attack_pause -= dt;
        if (attack_pause > 0) { football_lab_draw(game); return; }
        football_lab_attack_settle(&attack,attack_transition);
        attack_transition = 0;
        if (attack.outcome) return;
        if (!restart_world()) { challenge_outcome = 2; return; }
    }
    if (attack.outcome || challenge_outcome) { football_lab_draw(game); return; }
    if (is_setpiece(scenario)) {
        if (!football_lab_setpieces_tick(game,dt,axis_x,axis_y,right_x,right_y,trigger_l,trigger_r,input_buttons)) {
            game->current_time = now;
            game->accumulator = 0;
            football_lab_draw(game);
            challenge_outcome = football_lab_setpieces_result(game);
            return;
        }
    }
    game_play_update(game);
    if (scenario == LAB_ATTACK) {
        const int result = football_lab_attack_result(game);
        if (result) {
            attack_transition = result;
            attack_pause = result == 1 ? .57 : .43;
        }
    } else if (is_setpiece(scenario)) {
        challenge_outcome = football_lab_setpieces_result(game);
    } else if (is_challenge(scenario)) {
        challenge_outcome = football_lab_challenges_result(game);
    }
}

EMSCRIPTEN_KEEPALIVE int football_lab_outcome(void) {
    if (scenario==LAB_ATTACK && attack.outcome) return attack.outcome;
    return challenge_outcome;
}

EMSCRIPTEN_KEEPALIVE int football_lab_attack_stage(void) { return attack.stage; }
EMSCRIPTEN_KEEPALIVE int football_lab_attack_attempt(void) { return attack.attempt; }
EMSCRIPTEN_KEEPALIVE int football_lab_attack_feedback(void) { return attack_transition; }
EMSCRIPTEN_KEEPALIVE int football_lab_attack_seconds(void) {
    return game && scenario == LAB_ATTACK ? football_lab_attack_seconds_remaining(game) : 0;
}
EMSCRIPTEN_KEEPALIVE float football_lab_setpieces_meter(void) {
    return game && is_setpiece(scenario) ? football_lab_setpieces_meter_value() : 0;
}

EMSCRIPTEN_KEEPALIVE int football_lab_scrub_begin(void) {
    return football_lab_history_begin(game);
}

EMSCRIPTEN_KEEPALIVE int football_lab_scrub_span(void) {
    return football_lab_history_span(game);
}

EMSCRIPTEN_KEEPALIVE int football_lab_scrub(int delta_samples) {
    return football_lab_history_seek(game, delta_samples);
}

EMSCRIPTEN_KEEPALIVE void football_lab_resume(void) {
    if (!game) return;
    football_lab_history_branch(game);
    // The branch starts from this frame, not the time spent in the pause menu.
    last_frame = game->current_time = GetTime();
    game->accumulator = 0;
    football_lab_input(0, 0, 0);
    football_lab_setpieces_input(0,0,0,0);
    for (unsigned i = 0; i < MAX_GAME_CONTROLLERS; ++i) {
        struct game_controller *controller = &game->input_manager->game_controllers[i];
        memset(&controller->state, 0, sizeof controller->state);
        memset(&controller->charge_lock, 0, sizeof controller->charge_lock);
    }
}
