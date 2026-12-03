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
