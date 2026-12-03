#include "game.h"
#include "memory_internal.h"
#include "football_lab_history.h"
#include <assert.h>
#include <limits.h>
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
    assert(football_lab_history_span(&game)==0);
    for (unsigned i=1;i<=480*12+7;i++){
        game.physics_updates=i;
        level[6]=10000+i;
        football_lab_record_tick(&game);
    }
    assert(football_lab_history_begin(&game));
    assert(football_lab_history_span(&game)==299);
    assert(football_lab_history_seek(&game,-1)==-1 && game.physics_updates==5744);
    assert(football_lab_history_seek(&game,INT_MIN)==-299);
    assert(game.physics_updates==976 && level[6]==10976);
    assert(football_lab_history_seek(&game,-1)==-299 && draws==2);
    assert(football_lab_history_seek(&game,140)==-159);
    assert(game.physics_updates==3216 && level[6]==13216);
    assert(football_lab_history_seek(&game,INT_MAX)==0);
    assert(game.physics_updates==5767 && level[6]==15767);
    assert(football_lab_history_seek(&game,1)==0 && draws==4);
    assert(football_lab_history_seek(&game,-40)==-40 && game.physics_updates==5120);
    football_lab_history_branch(&game);
    assert(!football_lab_history_viewing(&game));
    assert(football_lab_history_begin(&game));
    assert(football_lab_history_span(&game)==260);
    assert(football_lab_history_seek(&game,40)==0 && game.physics_updates==5120);
    football_lab_history_branch(&game);
    for(unsigned i=5121;i<=5136;i++){
        game.physics_updates=i;
        level[6]=777;
        football_lab_record_tick(&game);
    }
    assert(football_lab_history_begin(&game));
    assert(football_lab_history_seek(&game,-1)==-1 && level[6]==15120);
    assert(football_lab_history_seek(&game,1)==0 && level[6]==777);
    football_lab_history_reset(NULL,0);
    assert(!football_lab_history_viewing(&game));
    puts("rewind: bidirectional sampling, 10s window, exact present, branch isolation PASS");
}
