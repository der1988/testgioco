#include "game.h"
#include "memory_internal.h"
#include "football_lab_history.h"
#include <assert.h>
#include <stdio.h>

static int draws;
void football_lab_draw(struct game_state *game) { assert(game); draws++; }
int main(void) {
    unsigned level[32] = {0};
    struct memory_arena_handle arena = {
        .base=level, .current=level + 9, .total_size=sizeof level,
    };
    struct game_state game = {0};
    game.memory_by_lifetime[MAL_LEVEL] = &arena;
    football_lab_history_reset(&game,1);
    assert(football_lab_history_steps(&game)==0);
    for (unsigned i=1;i<=480*12;i++){
        game.physics_updates=i;
        level[6]=10000+i;
        football_lab_record_tick(&game);
    }
    assert(football_lab_history_steps(&game)==5);
    for(int i=1;i<=5;i++){
        assert(football_lab_history_back(&game)==1);
        assert(game.physics_updates==5760-i*960);
        assert(level[6]==10000+5760-i*960);
        assert(football_lab_history_steps(&game)==5-i);
    }
    assert(football_lab_history_back(&game)==0 && draws==5);
    football_lab_history_branch(&game);
    assert(game.physics_updates==960);
    for(unsigned i=961;i<=1920;i++){
        game.physics_updates=i;
        level[6]=10;
        football_lab_record_tick(&game);
    }
    assert(football_lab_history_steps(&game)==1);
    assert(football_lab_history_back(&game)==1);
    assert(game.physics_updates==960 && level[6]==10960);
    football_lab_history_reset(NULL,0);
    assert(!football_lab_history_steps(&game));
    puts("rewind: exact 960-tick steps, 10s cap, snapshot memory, branch and reset PASS");
}
