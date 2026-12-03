#include "game.h"
#include "football_lab_history.h"
#include "football_lab_scenarios.h"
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
static int scenario, input_buttons;
static float axis_x, axis_y;

static struct {
    int home, away, difficulty;
    float positions[2][10][2];
    unsigned masks[2];
} setup = {.home=3,.away=3,.difficulty=1};

static int bounded(int n, int lo, int hi) {
    return n < lo ? lo : n > hi ? hi : n;
}

EMSCRIPTEN_KEEPALIVE void football_lab_configure(int home, int away, int difficulty) {
    setup.home = bounded(home, 1, 10);
    setup.away = bounded(away, 0, 10);
    setup.difficulty = bounded(difficulty, 0, 2);
    setup.masks[0] = setup.masks[1] = 0;
}

EMSCRIPTEN_KEEPALIVE int football_lab_set_position(int team, int slot, float x, float y) {
    if (team < 0 || team > 1 || slot < 0 || slot >= 10 || !isfinite(x) || !isfinite(y)) return 0;
    setup.positions[team][slot][0] = fmaxf(0, fminf(1, x));
    setup.positions[team][slot][1] = fmaxf(0, fminf(1, y));
    setup.masks[team] |= 1u << slot;
    return 1;
}

EMSCRIPTEN_KEEPALIVE void football_lab_input(float x, float y, int buttons) {
    axis_x=isfinite(x)?fmaxf(-1,fminf(1,x)):0;
    axis_y=isfinite(y)?fmaxf(-1,fminf(1,y)):0;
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

EMSCRIPTEN_KEEPALIVE int football_lab_start(int mode, unsigned seed) {
    if(mode<0 || mode>4) return 0;
    if(!pool) {
        SetTraceLogLevel(LOG_WARNING);
        SetExitKey(KEY_NULL);
        InitWindow(1280,720,"Moonybaboon LAB | Calcio");
        if(!IsWindowReady()) return 0;
        void *base=malloc(Megabytes(24));
        if(!base) return 0;
        pool=memory_arena_create_default("assets",base,Megabytes(24));
        loaded_assets=asset_manager_load_everything(pool);
        void *scene_memory=memory_arena_push(pool,Megabytes(12));
        if(!scene_memory) return 0;
        scene=memory_arena_create_default("drill",scene_memory,Megabytes(12));
    }
    if(!scene) return 0;
    if(game) game_play_destroy(game);
    memory_arena_reset(scene);
    football_lab_input(0,0,0);
    scenario=mode;
    game=game_play_init((struct game_config){
        .screen_width=1280,.screen_height=720,.virtual_screen_width=640,.virtual_screen_height=360,
        .gameplay_mode=GPM_SANDBOX
    },loaded_assets,scene);
    if(!game) return 0;
    if (mode < 3) {
        football_lab_setup(game,scenario,seed);
    } else {
        int n_home = mode == 4 ? bounded(setup.home, 1, 5) : setup.home;
        int n_away = mode == 4 ? bounded(setup.away, 1, 5) : setup.away;
        football_lab_free_setup(game, mode, n_home, n_away, setup.difficulty,
                                setup.positions, setup.masks[0], setup.masks[1], seed);
    }
    football_lab_history_reset(game, mode == 3);
    game->current_time = GetTime();
    return 1;
}

EMSCRIPTEN_KEEPALIVE void football_lab_frame(void) {
    if(!game || football_lab_history_viewing(game)) return;
    game_play_update(game);
}

EMSCRIPTEN_KEEPALIVE int football_lab_outcome(void) {
    return game && scenario < 3 ? football_lab_result(game) : 0;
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
    game->current_time = GetTime();
    game->accumulator = 0;
    football_lab_input(0, 0, 0);
    for (unsigned i = 0; i < MAX_GAME_CONTROLLERS; ++i) {
        struct game_controller *controller = &game->input_manager->game_controllers[i];
        memset(&controller->state, 0, sizeof controller->state);
        memset(&controller->charge_lock, 0, sizeof controller->charge_lock);
    }
}
