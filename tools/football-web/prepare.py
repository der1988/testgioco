from pathlib import Path
import os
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
g = '#include "football_lab_history.h"\n' + g.replace(
    tick, tick + "\n\t\t\tfootball_lab_record_tick(game_state);"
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
    '\t\t\tif (football_lab_give_go_request(game_state, entity, game_controller, player_controls->steering)) break;')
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
(out/'system_player_selection.c').write_text('#include "football_lab_give_go.h"\n' + selection)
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
