#include "game.h"
#include "football_lab_match.h"
#include "football_lab_direction.h"
#include "entity_ball.h"
#include "entity_player.h"
#include "input.h"
#include "constants.h"
#include "macro.h"
#include "math_ext.h"
#include "football_lab_history.h"
#include "football_lab_replay.h"
#include "football_lab_scenarios.h"
#include "football_lab_sandbox_restart.h"
#include "football_lab_attack.h"
#include "football_lab_attack_progress.h"
#include "football_lab_give_go.h"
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
enum { LAB_TRAINING = 3, LAB_ATTACK = 5, LAB_MATCH = 6 };
static int scenario, input_buttons, challenge_outcome, attack_transition;
static float axis_x, axis_y;
static double last_frame, attack_pause, direction_until;
static unsigned run_seed;
static struct football_lab_attack_progress attack;

static struct { int home, away, difficulty; } setup = {.home=5,.away=2,.difficulty=0};

static int bounded(int n, int lo, int hi) {
    return n < lo ? lo : n > hi ? hi : n;
}
static float unit_axis(float x) { return isfinite(x) ? fmaxf(-1,fminf(1,x)) : 0; }

EMSCRIPTEN_KEEPALIVE void football_lab_configure(int home, int away, int difficulty) {
    setup.home = bounded(home, 1, 10);
    setup.away = bounded(away, 0, 10);
    setup.difficulty = bounded(difficulty, 0, 2);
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
    return !(mask&15 && lab_sandbox_restart_consumes_fire(game)) && (input_buttons & mask)!=0;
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
    direction_until=0;
    if (!prepare_video()) return 0;
    football_lab_replay_reset(NULL);
    lab_sandbox_restart_reset(NULL);
    if (game) game_play_destroy(game);
    memory_arena_reset(scene);
    football_lab_input(0,0,0);
    game=game_play_init((struct game_config){
        .screen_width=1280,.screen_height=720,.virtual_screen_width=640,.virtual_screen_height=360,
        .gameplay_mode=scenario==LAB_MATCH?GPM_MATCH:GPM_SANDBOX
    },loaded_assets,scene);
    if (!game) return 0;
    if (scenario == LAB_TRAINING) {
        football_lab_free_setup(game,LAB_TRAINING,setup.home,setup.away,setup.difficulty,
                                NULL,0,0,run_seed);
    } else if (scenario == LAB_ATTACK) {
        // Retry keeps the same stage and setup, with no reset of the player's progress.
        football_lab_attack_setup(game,attack.stage,run_seed + (unsigned)attack.stage * 0x9e3779b9u);
    }
    if(scenario==LAB_MATCH)lab_match_begin(game);
    football_lab_give_go_reset(game);
    lab_sandbox_restart_reset(game);
    football_lab_history_reset(game,scenario == LAB_TRAINING);
    football_lab_replay_reset(game);
    last_frame = game->current_time = GetTime();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int football_lab_start(int mode, unsigned seed) {
    if (mode != LAB_TRAINING && mode != LAB_ATTACK && mode != LAB_MATCH)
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
    const int replay=football_lab_replay_step(game,dt);
    if(replay==1){
        game->current_time=now;
        game->accumulator=0;
        return;
    }
    if(replay==2&&scenario==LAB_MATCH)lab_match_finish_goal_replay(game);
    if(scenario==LAB_MATCH && !lab_match_frame(game,dt,axis_x,axis_y,input_buttons)){
        direction_until=0;
        game->current_time=now;
        game->accumulator=0;
        football_lab_draw(game);
        return;
    }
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
    if(scenario!=LAB_MATCH&&lab_sandbox_restart_frame(game,dt,axis_x,axis_y,input_buttons)){
        game->current_time=now;
        game->accumulator=0;
        football_lab_draw(game);
        return;
    }
    game_play_update(game);
    if (scenario == LAB_ATTACK) {
        const int result = football_lab_attack_result(game);
        if (result) {
            attack_transition = result;
            attack_pause = result == 1 ? .57 : .43;
        }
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
EMSCRIPTEN_KEEPALIVE int football_lab_scrub_begin(void) {
    return !football_lab_replay_busy(game)&&football_lab_history_begin(game);
}

EMSCRIPTEN_KEEPALIVE int football_lab_scrub_span(void) {
    return football_lab_history_span(game);
}

EMSCRIPTEN_KEEPALIVE int football_lab_scrub(int delta_samples) {
    return football_lab_history_seek(game, delta_samples);
}

EMSCRIPTEN_KEEPALIVE void football_lab_resume(void) {
    if (!game) return;
    if(football_lab_history_viewing(game)){
        football_lab_history_branch(game);
        football_lab_replay_branch(game);
    }
    // The branch starts from this frame, not the time spent in the pause menu.
    last_frame = game->current_time = GetTime();
    game->accumulator = 0;
    football_lab_input(0, 0, 0);
    if(scenario==LAB_MATCH)lab_match_setpiece_cancel_charge(game);
    for (unsigned i = 0; i < MAX_GAME_CONTROLLERS; ++i) {
        struct game_controller *controller = &game->input_manager->game_controllers[i];
        memset(&controller->state, 0, sizeof controller->state);
        memset(&controller->charge_lock, 0, sizeof controller->charge_lock);
    }
}

// A directional switch takes precedence over ball-nearest auto-selection long
// enough to move the chosen player. The native pass and L1 logic is otherwise unchanged.
int football_lab_direction_holds(struct game_state *state) {
    if(!lab_match_is_running(state)||state->time>=direction_until) return 0;
    if(input_buttons&16){direction_until=0;return 0;}
    struct entity *p=entity_get(state->entity_repository,state->human_players[0].controlled_player.entity_id);
    if(!p||!p->header.alive||p->player.state_machine.current_state==PS_FALL||p->player.kicked_ball){
        direction_until=0;return 0;
    }
    return 1;
}

EMSCRIPTEN_KEEPALIVE int football_lab_match_switch(float x,float y) {
    if(!game||scenario!=LAB_MATCH||!lab_match_is_running(game)) return 0;
    x=unit_axis(x);y=unit_axis(y);
    struct human_player *human=&game->human_players[0];
    struct entity *from=entity_get(game->entity_repository,human->controlled_player.entity_id);
    if(!from||!from->header.alive) return 0;
    struct lab_switch_pick score={0};
    struct entity *best=NULL;
    FOR_EACH_ENTITY(p,game->entity_repository){
        if(p==from||!entity_is_alive_and_has_components(p,3,C_PLAYER,C_TRANSFORM,C_PHYSICS)||
           p->player.team_side!=human->team_side)continue;
        if(p->player.state_machine.current_state!=PS_NORMAL&&
           !(entity_player_is_goalie(p)&&p->goalie.state_machine.current_state==GS_HOLD_BALL))continue;
        const struct lab_switch_pick next=lab_switch_score(
            p->transform.position.x-from->transform.position.x,
            p->transform.position.y-from->transform.position.y,x,y);
        if(lab_switch_better(next,score)){score=next;best=p;}
    }
    if(!best)return 0;
    input_reset(&game->input_manager->game_controllers[human->game_controller_id]);
    human->controlled_player.entity_id=best->header.id;
    human->controlled_player.last_switch_time=game->time;
    human->controlled_player.is_manually_selected=true;
    direction_until=game->time+1.25f*lab_match_time_scale(game);
    return 1;
}

EMSCRIPTEN_KEEPALIVE int football_lab_match_selected(void){
    return game && scenario==LAB_MATCH ? lab_match_selected(game) : -1;
}

EMSCRIPTEN_KEEPALIVE int football_lab_match_cpu_player(void) {
    return game && scenario==LAB_MATCH ? lab_match_cpu_player(game) : -1;
}

EMSCRIPTEN_KEEPALIVE int football_lab_match_radar(int i) {
    return game && scenario==LAB_MATCH ? lab_match_radar(game,i) : -1;
}
EMSCRIPTEN_KEEPALIVE int football_lab_match_selected_slot(void) {
    return game && scenario==LAB_MATCH ? lab_match_selected_slot(game) : -1;
}
EMSCRIPTEN_KEEPALIVE int football_lab_setpiece_active(void){
    if(!game)return 0;
    return scenario==LAB_MATCH?lab_match_setpiece_active(game):lab_sandbox_restart_active(game);
}
EMSCRIPTEN_KEEPALIVE int football_lab_replay_active(void){
    return football_lab_replay_running(game);
}
EMSCRIPTEN_KEEPALIVE void football_lab_cancel_kick_charge(void){
    if(!game)return;
    if(scenario==LAB_MATCH)lab_match_setpiece_cancel_charge(game);
    for(unsigned i=0;i<MAX_GAME_CONTROLLERS;i++)input_reset(&game->input_manager->game_controllers[i]);
}
EMSCRIPTEN_KEEPALIVE int football_lab_power(void){
    if(!game||football_lab_replay_running(game)||football_lab_history_viewing(game)||attack_transition||attack.outcome||challenge_outcome)return 0;
    if(scenario==LAB_MATCH){
        const int restart_power=lab_match_setpiece_charge(game);
        if(restart_power||!lab_match_is_running(game))return restart_power;
    }else if(game->gameplay.state_machine.current_state!=FS_PLAY)return 0;
    const struct human_player *human=&game->human_players[0];
    if(!human->enabled||entity_ball_team_in_possession(game->vars.ball.entity,game)!=human->team_side)return 0;
    const struct game_controller *controller=&game->input_manager->game_controllers[human->game_controller_id];
    const enum input_charge_lock_state state=controller->charge_lock.state;
    if(state!=INPUT_CHARGE_LOCK_CHARGING&&state!=INPUT_CHARGE_LOCK_CHARGED)return 0;
    const fg_time_t end=state==INPUT_CHARGE_LOCK_CHARGING?game->time:controller->charge_lock.end_time;
    const fg_time_t held=fmax(0.,end-controller->charge_lock.start_time);
    switch(controller->charge_lock.control_id){
    case GAME_CONTROL_AUTOMATIC_PASS:
    case GAME_CONTROL_PASS:return 1000+(int)roundf(PASS_POWER(held)*100.f);
    case GAME_CONTROL_LONG_PASS:return 2000+(int)roundf(LONG_PASS_POWER(held)*100.f);
    case GAME_CONTROL_SHOOT:return 3000+(int)roundf(SHOOT_POWER(held)*100.f);
    default:return 0;
    }
}

#ifdef LAB_MATCH_QA
#include "events_router.h"
// Sandbox fixture: 0/1 = west/east touchline, 2/3 = north/south byline,
// 4/5 = goal in north/south net. The normal gameplay listener sees the event.
EMSCRIPTEN_KEEPALIVE void football_lab_sandbox_restart_qa(int edge,int last){
    if(!game||scenario==LAB_MATCH||edge<0||edge>5)return;
    struct entity *b=game->vars.ball.entity;
    struct entity *p=NULL;
    FOR_EACH_ENTITY(q,game->entity_repository){
        if(q->header.alive&&q->header.type==ET_PLAYER&&q->player.team_side==(enum team_side)last){
            p=q;break;
        }
    }
    const Rectangle f=game->vars.pitch.field;
    const v2 mid=game->vars.pitch.midfield_spot;
    v2 spot=mid;
    if(edge<=1)spot.x=edge?f.x+f.width+13:f.x-13;
    else {spot.y=edge%2?f.y+f.height+13:f.y-13;if(edge<4)spot.x=f.x+55;}
    entity_ball_set_position_and_velocity(b,(v3){spot.x,3.f,spot.y},(v3){0});
    b->ball.last_touch_entity_id=p?p->header.id:EID_NOT_VALID;
    b->ball.last_touch_time=0;
    game->gameplay.state_machine.current_state=FS_PLAY;
    if(edge>=4){
        game->vars.pitch.goal[edge%2].entity->goal.scored=true;
        events_router_publish(game->events_router,EVT_GOAL_SCORED,game);
    }
}
EMSCRIPTEN_KEEPALIVE double football_lab_sandbox_restart_qa_read(int key){
    if(!game||scenario==LAB_MATCH)return -1;
    const struct entity *b=game->vars.ball.entity;
    if(key==0)return game->gameplay.state_machine.current_state;
    if(key==1)return game->time;
    if(key==2)return b->physics3d.velocity.x;
    if(key==3)return b->physics3d.velocity.y;
    if(key==4)return b->physics3d.velocity.z;
    if(key==5)return b->ball.after_touch.activation_direction.y;
    if(key==6)return b->ball.after_touch.activation_direction.x;
    return -1;
}
void lab_match_qa(struct game_state *, int);
EMSCRIPTEN_KEEPALIVE int football_lab_match_qa_ticks(void) {
    return game && scenario==LAB_MATCH ? game->physics_updates : 0;
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_qa_switch_setup(void){
    if(!game||scenario!=LAB_MATCH||!lab_match_is_running(game))return;
    const v2 mid=game->vars.pitch.midfield_spot;
    struct human_player *human=&game->human_players[0];
    direction_until=game->time+1.25f*lab_match_time_scale(game);
    FOR_EACH_ENTITY(p,game->entity_repository){
        if(!p->header.alive||p->header.type!=ET_PLAYER||p->player.team_side!=human->team_side||
           entity_player_is_goalie(p))continue;
        const int i=p->player.team_formation_position_idx+1;
        switch(i){
        case 10: p->transform.position=mid; human->controlled_player.entity_id=p->header.id;break;
        case 8: p->transform.position=(v2){mid.x+68,mid.y};break;
        case 7: p->transform.position=(v2){mid.x+111,mid.y};break;
        case 6: p->transform.position=(v2){mid.x+36,mid.y+15};break;
        default: p->transform.position=(v2){mid.x-190-i*6,mid.y+55};break;
        }
        p->player.state_machine.current_state=PS_NORMAL;
        p->player.kicked_ball=false;
        p->physics.velocity=(v2){0};p->physics.accel=(v2){0};
    }
    human->controlled_player.is_manually_selected=true;
}
EMSCRIPTEN_KEEPALIVE void football_lab_match_qa(int code) {
    if(game&&scenario==LAB_MATCH)lab_match_qa(game,code);
}
#endif
