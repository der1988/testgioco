#!/usr/bin/env bash
# Build the browser arcade using a separate checkout/export of Football Game.
# Requires Emscripten 4.0.19 activated and Raylib 5.5.
set -euo pipefail
if [[ $# != 2 ]]; then
  echo "Usage: $0 /path/to/footballgame /path/to/raylib" >&2
  exit 2
fi
recipe=$(cd "$(dirname "$0")" && pwd)
source_tree=$(cd "$1" && pwd)
raylib=$(cd "$2/src" && pwd)
output=${FOOTBALL_WEB_OUTPUT:-$(cd "$recipe/../.." && pwd)/public/football}
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
export FOOTBALL_BUILD_DIR="$build"
cd "$source_tree"
test -f "$raylib/libraylib.a" || {
  echo "First build Raylib with PLATFORM=PLATFORM_WEB GRAPHICS=GRAPHICS_API_OPENGL_ES3." >&2
  exit 2
}
python3 "$recipe/prepare.py"
srcs=()
while IFS= read -r f; do
  case "$f" in
    src/asset_shader.c|src/ai_player.c|src/gameplay.c|src/entity_player.c|src/football_tactics.c|src/football_pitch.c|src/gameplay_match.c|src/physics.c|src/system_render.c|src/system_player_physics.c|src/system_player_collisions.c|src/entity_ball.c|src/system_goal.c|src/system_ball.c|src/main.c|src/game_loop.c|src/game_play.c|src/system_player_control_human.c|src/system_player_on_the_ball.c|src/system_player_selection.c|src/debug*.c|src/inspect*.c|src/time_machine.c|src/system_time_machine.c|src/platform*.c|src/video_export.c|src/layer_debug.c|src/football_lab_scenarios.c) continue;;
  esac
  srcs+=("$f")
done < <(find src -maxdepth 1 -name '*.c' | sort)
srcs+=(src/libs/cJSON/cJSON.c src/libs/hashmap/hashmap.c "$build/game_play.c"
      "$recipe/football_lab_replay.c"
      "$recipe/football_lab_sandbox_restart.c"
      "$build/system_player_control_human.c" "$build/system_player_on_the_ball.c" "$build/system_player_selection.c"
      "$recipe/football_lab_give_go.c"
      "$recipe/football_lab_scenarios.c" "$recipe/football_lab_history.c" "$recipe/football_lab_attack.c"
      "$recipe/football_lab_match.c" "$recipe/web_bridge.c"
      "$recipe/football_lab_guided.c" "$build/system_ball.c"
      "$build/asset_shader.c" "$build/ai_player.c" "$build/gameplay.c" "$build/entity_player.c" "$build/football_tactics.c"
      "$build/football_pitch.c" "$build/gameplay_match.c" "$build/physics.c"
      "$build/system_render.c" "$build/system_player_physics.c" "$build/system_player_collisions.c" "$build/entity_ball.c" "$build/system_goal.c")

mkdir -p "$output"
qa_flags=()
if [[ ${FOOTBALL_BUILD_QA:-0} == 1 ]]; then
  if [[ -z "${FOOTBALL_WEB_OUTPUT:-}" ]]; then
    echo "QA builds need a separate FOOTBALL_WEB_OUTPUT." >&2; exit 2
  fi
  qa_flags+=(-DLAB_MATCH_QA)
fi
emcc -Oz -g0 "${srcs[@]}" "$raylib/libraylib.a" --no-entry -std=gnu99 \
  -DPLATFORM_WEB -DNDEBUG -DDISABLE_TIME_MACHINE -DFOOTBALL_LAB_SCENARIOS \
  -I./src -I./src/libs -I./src/libs/cJSON -I./src/libs/hashmap -I"$raylib" -I"$recipe" \
  -ffile-prefix-map="$build"=football-web -ffile-prefix-map="$recipe"=football-web \
  -sUSE_GLFW=3 -sMIN_WEBGL_VERSION=2 -sMAX_WEBGL_VERSION=2 -sENVIRONMENT=web \
  "${qa_flags[@]}" -sSTACK_SIZE=524288 -sINITIAL_MEMORY=33554432 -sALLOW_MEMORY_GROWTH=1 \
  -sEXPORTED_FUNCTIONS=_football_lab_start,_football_lab_frame,_football_lab_input,_football_lab_outcome,_football_lab_configure,_football_lab_attack_stage,_football_lab_attack_attempt,_football_lab_attack_feedback,_football_lab_attack_seconds,_football_lab_scrub_begin,_football_lab_scrub_span,_football_lab_scrub,_football_lab_resume \
  --preload-file "$build/res@res" -o "$output/football-engine.js"
chmod 644 "$output"/football-engine.{js,wasm,data}
