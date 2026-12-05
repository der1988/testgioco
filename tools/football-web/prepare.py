from pathlib import Path
import os
import json
src=Path('src')
out=Path(os.environ['FOOTBALL_BUILD_DIR'])
g=(src/'game_play.c').read_text()
g=g.replace('#include <rlimgui/rlImGui.h>','').replace('#include "debugui.h"','').replace('#include "debugserver.h"','')
import re
g=re.sub(r'^\s*(?:rlImGuiSetup\(true\)|rlImGuiShutdown\(\)|game_state->debugui = debugui_create.*|game_state->debugserver = debugserver_create.*|debugserver_destroy\(game_state->debugserver\)|debugui_destroy\(game_state->debugui\)|debugserver_poll\(game_state->debugserver, game_state\)|debugserver_after_draw\(game_state->debugserver, game_state\));\n','\n',g,flags=re.M)
start=g.index('\tcase GM_VCR:')
end=g.index('\n\tlayer_debug_queue_draw_text(',start)
g=g[:start]+'\tcase GM_VCR: break;\n\t}\n'+g[end:]
start=g.index('\t// mode selection')
end=g.index('\n\tgameplay_update',start)
g=g[:start]+g[end:]
start=g.index('\n\tlayer_hud_draw')
end=g.index('\n\tEndDrawing();',start)
g=g[:start]+g[end:]
g=g.replace('.show_radar = true','.show_radar = false')
g=g.replace('game_state->vars.is_debug_log_shown = true;', 'game_state->vars.is_debug_log_shown = false;')
g=g.replace('game_state->virtual_camera, true);','game_state->virtual_camera, false);')
g=g.replace('\t\t\tPollInputEvents();\n\t\t\tquit |= WindowShouldClose();\n','')
# Attach rewind recording to the original physics tick, not to browser frames.
tick = "\t\t\tgame_state->physics_updates++;"
if g.count(tick) != 1:
    raise RuntimeError("Football Game fixed-step loop changed; review rewind integration")
g = '#include "football_lab_history.h"\n#include "football_lab_replay.h"\n' + g.replace(
    tick, tick + "\n\t\t\tfootball_lab_record_tick(game_state);\n\t\t\tfootball_lab_replay_capture_tick(game_state);"
)
# Inject the Lab-only hooks into temporary copies, not the original game.
def replace_once(contents, old, new):
 if contents.count(old) != 1:
  raise RuntimeError(f"Football Game integration anchor changed: {old}")
 return contents.replace(old, new)

g = '#include "football_lab_give_go.h"\n' + g
g = replace_once(g, 'system_player_control_human(game_state);',
                  'football_lab_give_go_begin_tick();\n\tsystem_player_control_human(game_state);')
g = replace_once(g, 'system_players_off_the_ball(game_state);',
                  'football_lab_give_go_run(game_state);\n\tsystem_players_off_the_ball(game_state);')
human = (src/'system_player_control_human.c').read_text()
human = replace_once(human, 'case PS_NORMAL: {',
    'case PS_NORMAL: {\n'
    '\t\t\tif (football_lab_give_go_request(game_state, entity, game_controller, player_controls->steering)) break;\n'
    '\t\t\tconst b32 r1_held = game_controller_state->current[GAME_CONTROL_STOP].digital.down;\n'
    '\t\t\tconst b32 ball_owned = game_state->vars.ball.possession_at_tick_start.entity_id == entity->header.id;\n'
    '\t\t\tconst b32 face_ball = r1_held && !ball_owned;')
human = replace_once(human,
    '\t\t\t\t\tplayer_controls->steering = entity_player_steer_pursuit(\n'
    '\t\t\t\t\t\tentity, ball_transform->position, V3_TO_V2(ball_physics_3d->velocity));\n'
    '\t\t\t\t\tplayer_controls->steering_assisted = true;',
    '\t\t\t\t\tif (!face_ball) {\n'
    '\t\t\t\t\t\tplayer_controls->steering = entity_player_steer_pursuit(\n'
    '\t\t\t\t\t\t\tentity, ball_transform->position, V3_TO_V2(ball_physics_3d->velocity));\n'
    '\t\t\t\t\t\tplayer_controls->steering_assisted = true;\n'
    '\t\t\t\t\t}')
human = replace_once(human,
    '!action_button_pressed && IS_V2_ZERO(player_controls->steering)',
    '!face_ball && !action_button_pressed && IS_V2_ZERO(player_controls->steering)')
human = replace_once(human,
    'if (game_controller_state->current[GAME_CONTROL_STOP].digital.down) {',
    'if (r1_held && ball_owned) {')
(out/'system_player_control_human.c').write_text('#include "football_lab_give_go.h"\n' + human)

on_ball = (src/'system_player_on_the_ball.c').read_text()
pass_kick = 'entity_ball_short_pass(ball_entity,'
start = on_ball.index(pass_kick)
finish = on_ball.index('kicked_ball = true;', start)
on_ball = (on_ball[:finish] +
    'football_lab_give_go_passed(game_state, player_entity, teammate_entity);\n\t\t\t\t' +
    on_ball[finish:])
(out/'system_player_on_the_ball.c').write_text('#include "football_lab_give_go.h"\n' + on_ball)

selection = (src/'system_player_selection.c').read_text()
switch_pressed = 'game_controller_state->current[GAME_CONTROL_SWITCH_PLAYER].digital.pressed &&'
selection = replace_once(selection, switch_pressed,
                         switch_pressed + '\n'
                         '\t\t\t\t!football_lab_give_go_guards_switch(game_state, human_player, game_controller_state) &&')
selection = replace_once(selection,
    'void system_player_selection(struct game_state *game_state)\n{',
    'void system_player_selection(struct game_state *game_state)\n{\n'
    '\tif (football_lab_direction_holds(game_state)) return;')
(out/'system_player_selection.c').write_text('#include "football_lab_give_go.h"\n'
    'int football_lab_direction_holds(struct game_state *);\n' + selection)
g = '#include "football_lab_match.h"\n#include "football_lab_local_art.h"\n' + g
# The 5v5 game can use 240Hz contact resolution without the full 11v11
# budget. Training remains at 480Hz to preserve existing rewind samples.
g = replace_once(g, 'fg_time_t fixed_timestep = 1 / 480.0;',
    'fg_time_t fixed_timestep = lab_match_local_step(game_config.gameplay_mode);')
g = replace_once(g, 'game_state->accumulator += frame_time;',
    'game_state->accumulator += fmin(frame_time, 0.05) * lab_match_time_scale(game_state);')
# Drop timing calls and formatting for the native debugger, which isn't
# drawn by the web edition. This used to format five strings per frame.
for debug_line in ('f64 total_update_time = 0;', 'u32 physics_iterations = 0;', 'f64 update_time = GetTime();',
                   'total_update_time += GetTime() - update_time;', 'physics_iterations++;'):
 g = replace_once(g, debug_line, '')
begin = g.index('\t\tif (physics_iterations > 0) {')
end = g.index('\n\t} break;', begin)
g = g[:begin] + g[end:]
# The low-res render is positioned at integer world pixels. Its fractional
# follow correction must be in zoomed output pixels, including 5v5 zoom.
for axis in ('x','y'):
 g = replace_once(g, f'game_state->camera.target.{axis} *= virtual_ratio;',
    f'game_state->camera.target.{axis} *= virtual_ratio * game_state->virtual_camera.zoom;')
g = replace_once(g, 'system_ball(game_state);', 'system_ball(game_state);\n\tlab_match_tick(game_state);')
g = replace_once(g, 'DrawTexture(pitch_texture, 0, 0, WHITE);',
    'if (!football_lab_draw_local_pitch(game_state, lab_match_ground_mode(game_state))) DrawTexture(pitch_texture, 0, 0, WHITE);\n\tlab_match_draw(game_state);\n\tlab_match_draw_setpiece(game_state);')
g = replace_once(g, 'system_team_play_context(game_state);',
    'system_team_play_context(game_state);\n\tlab_match_prepare_shape(game_state);')

g = '#include "football_lab_sandbox_restart.h"\n' + g
g = replace_once(g, '\n\tgameplay_update(game_state);',
    '\n\tif (lab_sandbox_restart_hold_tick(game_state)) return;\n\tgameplay_update(game_state);')
g = replace_once(g, 'system_render_hud_front(game_state);',
    'system_render_hud_front(game_state);\n\tlab_sandbox_restart_draw(game_state);')

def patch_file(name, changes):
 text = (src/name).read_text()
 for old, new in changes:
  text = replace_once(text, old, new)
 (out/name).write_text('#include "football_lab_match.h"\n' + text)

patch_file('gameplay_match.c', [
 ('gameplay_setup_common(MATCH_OUTFIELD_PLAYERS_PER_TEAM, game_state);',
  'gameplay_setup_common(lab_match_outfielders(game_state), game_state);')])
patch_file('football_pitch.c', [
 ('\n\t// Set up goals', """
    if (lab_match_ground_mode(game_state)) {
        // Preserve the goal sprites' native 100-world-unit width, but use
        // a real five-a-side field and proportionate penalty areas.
        game_state->vars.pitch.field = (rect_t){299,386,520,740};
        game_state->vars.pitch.penalty_box_width = 250;
        game_state->vars.pitch.penalty_box_height = 102;
        game_state->vars.pitch.goal_area_width = 148;
        game_state->vars.pitch.goal_area_height = 34;
        game_state->vars.pitch.midfield_spot = (v2){559,756};
    }

    // Set up goals"""),
 ('game_state->vars.pitch.goal_area_height);',
  """game_state->vars.pitch.goal_area_height);
        if (lab_match_ground_mode(game_state))
            game_state->vars.pitch.goal[i].penalty_spot.y = goal_center.y + (i == PSI_NORTH ? 68.f : -68.f);"""),
])
# Share preselected restart spin between actual ball simulation and its
# intercept forecasts (including the keeper) without affecting open play.
ball_system = (src/'system_ball.c').read_text()
ball_system = replace_once(ball_system, '\n\t\tb32 on_the_ground;',
    '\n\t\tafter_touch_accel = Vector3Add(after_touch_accel,\n'
    '\t\t\tlab_guided_ball_curve(ball_entity, velocity, position.y, game_state->time));\n'
    '\n\t\tb32 on_the_ground;')
ball_system = replace_once(ball_system,
    '\n\t\t\t\tphysics_ball_simulation(&lookahead_position,',
    '\n\t\t\t\tafter_touch_accel = Vector3Add(after_touch_accel,\n'
    '\t\t\t\t\tlab_guided_ball_curve(ball_entity, lookahead_velocity, lookahead_position.y,\n'
    '\t\t\t\t\t\tgame_state->time + dts * game_state->dt));\n'
    '\n\t\t\t\tphysics_ball_simulation(&lookahead_position,')
(out/'system_ball.c').write_text('#include "football_lab_guided.h"\n' + ball_system)

patch_file('physics.c', [
 ('\tv3 velocity = *out_velocity;',
  '\tv3 velocity = *out_velocity;\n\tf32 pitch_roll=game_state->constants.ball_rolling_resistance_mult, pitch_cr=game_state->constants.ball_cr;\n'
  '\tlab_match_ground_roll(game_state,position,velocity,radius,&pitch_roll,&pitch_cr,&accel);'),
 ('rolling_resistance = game_state->constants.ball_rolling_resistance_mult *','rolling_resistance = pitch_roll *'),
 ('accel.y *= game_state->constants.ball_cr;','accel.y *= pitch_cr;'),
 ('velocity.y *= -game_state->constants.ball_cr;','velocity.y *= -pitch_cr;'),
 ('\n\t*out_velocity = velocity;','\n\tlab_match_ground_bounce(game_state,&position,&velocity,radius);\n\t*out_velocity = velocity;'),
])
patch_file('ai_player.c', [
 ('f32 distance_from_goal = Vector2Distance(goal_center, player_entity->transform.position);',
  """f32 distance_from_goal = Vector2Distance(goal_center, player_entity->transform.position);
        if (lab_match_on_ball(game_state, player_entity, goal_center, &decision)) break;"""),
 ('if (game_state->vars.teams[player_entity->player.team_side]\n',
  'if ((game_state->gameplay.mode == GPM_MATCH &&\n'
  '             ((!team_has_humans && lab_match_press(game_state, player_entity) &&\n'
  '               game_state->vars.teams[player_entity->player.team_side].play_context.player_nearest_to_the_ball == player_entity->header.id) ||\n'
  '              (team_has_humans && (game_state->vars.teams[player_entity->player.team_side].play_context.player_in_charge_of_pressing == player_entity->header.id ||\n'
  '                  lab_match_master_auto_press(game_state, player_entity))))) ||\n'
  '            (game_state->gameplay.mode != GPM_MATCH && (game_state->vars.teams[player_entity->player.team_side]\n'),
 (' .play_context.player_nearest_to_the_ball == player_entity->header.id)) {'.lstrip(),
  '.play_context.player_nearest_to_the_ball == player_entity->header.id)))) {'),
])
patch_file('gameplay.c', [('switch (event_type) {',
 'if (lab_match_event(game_state, event_type)) return;\n'
 '\tif (event_type==EVT_GOAL_SCORED&&game_state->gameplay.state_machine.current_state==FS_PLAY)\n'
 '\t\tfootball_lab_replay_goal(game_state);\n\tswitch (event_type) {')])
gameplay_native=out/'gameplay.c'
gameplay_native.write_text('#include "football_lab_replay.h"\n'+gameplay_native.read_text())
patch_file('football_tactics.c', [(
 '\n\tstruct team_formation_position *team_formation_position =',
 '\n\tv2 lab_target;\n\tif (lab_match_position(game_state, player_entity, &lab_target)) return lab_target;\n\tstruct team_formation_position *team_formation_position =')])
patch_file('entity_player.c', [
 ('physics_apply_velocity(&player_entity->transform, &player_entity->physics, game_state->dt);',
  'physics_apply_velocity(&player_entity->transform, &player_entity->physics, game_state->dt);\n\tlab_match_ground_keep_in(game_state,player_entity);'),
 ('\tconst f32 distance = Vector2Length(to_aim);\n\treturn (struct player_pass){',
  '\tconst f32 distance = Vector2Length(to_aim);\n\tconst v2 adjusted=lab_match_skill_direction(game_state,passer_entity->header.id,Vector2Normalize(to_aim),0);\n\treturn (struct player_pass){'),
 ('V2_TO_V3(Vector2Normalize(to_aim), pass_lift(pass_height, distance, max_distance))),',
  'V2_TO_V3(adjusted, pass_lift(pass_height, distance, max_distance))),'),
 ('const f32 max_distance = game_state->constants.ball_pass_auto_max_distance;',
  'pass_height *= lab_match_ground_pass_lift(game_state, passer_entity);\n\tconst f32 max_distance = game_state->constants.ball_pass_auto_max_distance;'),
 (
 'SetShaderValueV(assets_shader->shader, location_idx, palette, SHADER_UNIFORM_IVEC4, 12);',
 'lab_match_palette(game_state, entity, palette, assets_shader->shader);\n\tSetShaderValueV(assets_shader->shader, location_idx, palette, SHADER_UNIFORM_IVEC4, 12);')])
patch_file('system_goal.c', [('if (collision.woodwork != GW_NONE) {',
 'if (collision.woodwork != GW_NONE) {\n\t\t\tlab_match_woodwork(game_state);')])
patch_file('entity_ball.c', [
 ('\tv3 shot_direction;','\tdirection=lab_match_skill_direction(game_state,kicker_entity_id,direction,1);\n\tv3 shot_direction;'),
 ('shot_force = game_state->constants.ball_shot_force * power;',
 'shot_force = game_state->constants.ball_shot_force * power * lab_match_shot(game_state, kicker_entity_id);'),
 ('math_ext_split_lerp(game_state->constants.ball_run_force, 0.25f, difficulty));',
  'math_ext_split_lerp(game_state->constants.ball_run_force, 0.25f, difficulty) *\n\t\t\t\t\t lab_match_run_touch(game_state, player_entity_id));'),
])
patch_file('system_render.c', [
 ('component_transform_local_to_world(transform, &position, &rotation, &scale);',
  'component_transform_local_to_world(transform, &position, &rotation, &scale);\n\t\tlab_match_sprite_scale(game_state, entity, &scale);'),
])
patch_file('system_player_physics.c', [
 ('DECLARE_ENTITY_COMPONENT(entity, transform);',
  'if (lab_match_skip_native_motion(game_state, entity)) continue;\n\t\tDECLARE_ENTITY_COMPONENT(entity, transform);'),
 ('b32 charging_kick = false;', 'b32 charging_kick = false;\n\t\t\tb32 face_ball = false;'),
 ('if (input_charge_lock_is_held(gc)) {',
  'face_ball = gc->state.current[GAME_CONTROL_STOP].digital.down && possession.entity_id != entity_id;\n'
  '\t\t\t\tif (!face_ball && input_charge_lock_is_held(gc)) {'),
 ('else if (!player_controls->steering_assisted &&',
  'else if (!face_ball && !player_controls->steering_assisted &&'),
 ('if (player_controls->stop) {', 'if (player_controls->stop && !face_ball) {'),
 ('if (normal_state_data->dribble.active) {',
  'if (face_ball) normal_state_data->dribble.active = false;\n'
  '\t\t\tif (normal_state_data->dribble.active) {'),
 ('const b32 is_goalie = entity_player_is_goalie(entity);\n\t\t\t\tentity_player_anim_calculate_running_frame(',
  '''const b32 is_goalie = entity_player_is_goalie(entity);
                v2 facing = physics->velocity;
                if (face_ball) {
                    // Face the live ball independently of the unassisted stick and velocity.
                    const v2 to_ball = Vector2Subtract(ball_transform->position, transform->position);
                    if (Vector2LengthSqr(to_ball) > .25f) {
                        facing = to_ball;
                        sprite->orientation = sprite_calculate_orientation(facing);
                    } else {
                        facing = ORIENTATION_VECTORS[sprite->orientation];
                    }
                }
                entity_player_anim_calculate_running_frame('''),
 ('\n\t\t\t\t\tphysics->velocity,\n\t\t\t\t\t3,',
  '\n\t\t\t\t\tfacing,\n\t\t\t\t\t3,'),
 ('if (entity_player_should_dribble(entity, player_controls->steering, game_state)) {',
  'if (!face_ball && entity_player_should_dribble(entity, player_controls->steering, game_state)) {'),
])
patch_file('system_player_collisions.c', [
 ('entity_player_update_colliders(entity);',
  'entity_player_update_colliders(entity);\n\t\t\tlab_match_collider(game_state, entity);'),
 ('const enum state_machine_player_state victim_state =',
  'if (!victim_entity) continue;\n\t\t\tconst enum state_machine_player_state victim_state ='),
 ('tackle_data->victim_touch_time = game_state->time;',
  'tackle_data->victim_touch_time = game_state->time;\n\t\t\t\tlab_match_foul(game_state, tackling_player_entity, victim_entity, tackle_data->touched_ball, 0);'),
 ('\n\t\t\t\tentity_player_tackled(tackled_player_entity,\n\t\t\t\t\t\t\t\t\t  tackling_player_entity,\n\t\t\t\t\t\t\t\t\t  SLIDING_TACKLE_KNOCKDOWN_PROBABILITY,',
  '\n\t\t\t\tlab_match_foul(game_state, tackling_player_entity, tackled_player_entity, tackler_state_machine->state_data.sliding_tackle.touched_ball, 1);\n\t\t\t\tentity_player_tackled(tackled_player_entity,\n\t\t\t\t\t\t\t\t\t  tackling_player_entity,\n\t\t\t\t\t\t\t\t\t  SLIDING_TACKLE_KNOCKDOWN_PROBABILITY,')
])
g += "\nvoid football_lab_draw(struct game_state *game_state) { draw(game_state); }\n"
(out/'game_play.c').write_text(g)
res=out/'res'
for path in ('pitch.png','spritesheets/sprites.png','spritesheets/sprites.json','animations/animations.json','shaders/base.vert','shaders/palette.frag'):
 target=res/path
 target.parent.mkdir(parents=True,exist_ok=True)
 data=Path('res',path).read_bytes()
 if path.startswith('shaders/'):
  data=data.replace(b'#version 330',b'#version 300 es\nprecision highp float;\nprecision highp int;',1)
 target.write_bytes(data)
 if path.endswith('palette.frag'):
  data = data.replace(b'uniform ivec4 palette',b'uniform int labStripes;\nuniform int labHair;\nuniform ivec4 palette',1)
  data = data.replace(b'if (texelColor.a < 0.01) {\n        discard;',b'''if (texelColor.a < 0.01) {
        ivec2 at = ivec2(floor(fragTexCoord * vec2(textureSize(texture0, 0))));
        if (labHair == 5 && at.y > 1) {
            vec4 above = texelFetch(texture0, at - ivec2(0,1), 0);
            vec4 root = texelFetch(texture0, at - ivec2(0,2), 0);
            if ((above.a > .99 && above.r < .001) ||
                (root.a > .99 && root.r < .001 && at.x % 2 == 0)) {
                finalColor = withHiddenBall(vec4(palette[0]) / 255.0 * fragColor);
                return;
            }
        }
        discard;''',1)
  data = data.replace(b'ivec4 color = palette[index];',b"""ivec4 color = palette[index];
    vec2 px = floor(fragTexCoord * vec2(textureSize(texture0, 0)));
    if (labStripes > 0 && (index == 3 || index == 9) && mod(px.x, 5.0) < 2.0) {
        color.rgb = labStripes == 2 ? (index == 3 ? ivec3(180, 39, 68) : ivec3(127, 24, 51)) :
                    (index == 3 ? ivec3(31, 31, 43) : ivec3(17, 18, 30));
    }
    if (labHair > 0) {
        if (labHair == 1 && index == 0 && mod(px.x + px.y, 4.0) == 0.0) color.rgb += ivec3(30, 18, 12);
        if (labHair == 2 && index == 0 && mod(px.x, 3.0) == 0.0) color = palette[2];
        if (labHair == 3 && index == 0 && mod(px.x + px.y, 3.0) == 0.0) color.rgb += ivec3(43, 26, 13);
        if (labHair == 4 && index == 0) color = palette[2];
        if (labHair == 5 && index == 0 && mod(px.y, 4.0) == 0.0) color.rgb += ivec3(55, 39, 23);
    }""",1)
  # Keep the original .data package byte-for-byte; only the WASM embeds this extension.
  shader = (src/'asset_shader.c').read_text()
  selector = 'if ((shader = LoadShader(vs_filename, fs_filename)).id == 0) {'
  shader = replace_once(shader, selector, """
 if (strcmp(name, "shader_palette") == 0 && vs_filename) {
  char *source = LoadFileText(vs_filename);
  if (source) {
   shader = LoadShaderFromMemory(source, lab_palette_source);
   UnloadFileText(source);
  }
 } else shader = LoadShader(vs_filename, fs_filename);
 if (shader.id == 0) {""")
  # Place the embedded string after includes, using C-compatible escaping.
  const = 'static const char lab_palette_source[] = ' + '\n'.join(
    json.dumps(line) for line in data.decode().splitlines(keepends=True)
  ) + ';\n'
  (out/'asset_shader.c').write_text(replace_once(shader, 'struct asset_shader_cache {', const+'\nstruct asset_shader_cache {'))
