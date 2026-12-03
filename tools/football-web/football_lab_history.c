#include "football_lab_history.h"

#include "game.h"
#include "memory_internal.h"
#include <stdlib.h>
#include <string.h>

/* The original engine advances at 480 physics ticks/s. Record live state at
   30 Hz rather than retaining the desktop debugger's full-rate history.
   Each rewind step traverses exactly 60 recorded intervals (960 ticks).
   The starting point is the most recent record, at most 15 ticks old. */
enum {
    ticks_per_sample = 16,
    samples_per_step = 60,
    max_steps = 5,
    capacity = max_steps * samples_per_step + 1,
};

struct frame {
    struct game_state state;
    unsigned char *level;
    size_t size;
    size_t allocated;
};

static struct frame checkpoints[capacity];
static struct game_state *running;
static unsigned newest, count, distance;

static memory_arena_handle_t *level_arena(struct game_state *game) {
    return game->memory_by_lifetime[MAL_LEVEL];
}

static void record(struct game_state *game) {
    memory_arena_handle_t *arena = level_arena(game);
    const size_t size = (unsigned char *)arena->current - (unsigned char *)arena->base;
    const unsigned slot = count ? (newest + 1) % capacity : 0;
    struct frame *frame = &checkpoints[slot];
    if (frame->allocated < size) {
        unsigned char *data = realloc(frame->level, size);
        if (!data) {
            /* Keep playing if this device cannot afford a rewind buffer. */
            running = NULL;
            count = distance = 0;
            return;
        }
        frame->level = data;
        frame->allocated = size;
    }
    /* Restore into the same addresses. The level arena contains the entities,
       colliders, actions, event router, and input manager, including pointers
       connecting them. Renderer assets and the transient arenas stay live. */
    memcpy(frame->level, arena->base, size);
    frame->state = *game;
    frame->size = size;
    newest = slot;
    if (count < capacity) count++;
}

void football_lab_history_reset(struct game_state *game, int enabled) {
    running = enabled ? game : NULL;
    newest = count = distance = 0;
    if (running) {
        record(game);
    } else {
        for (unsigned i = 0; i < capacity; ++i) {
            free(checkpoints[i].level);
            checkpoints[i].level = NULL;
            checkpoints[i].allocated = 0;
        }
    }
}

void football_lab_record_tick(struct game_state *game) {
    if (game == running && !distance && game->physics_updates % ticks_per_sample == 0) record(game);
}

int football_lab_history_steps(const struct game_state *game) {
    if (!game || game != running || count <= distance) return 0;
    const unsigned available = (count - distance - 1) / samples_per_step;
    const unsigned remaining = max_steps - distance / samples_per_step;
    return (int)(available < remaining ? available : remaining);
}

int football_lab_history_back(struct game_state *game) {
    if (!football_lab_history_steps(game)) return 0;
    distance += samples_per_step;
    const struct frame *frame = &checkpoints[(newest + capacity - distance) % capacity];
    memory_arena_handle_t *arena = level_arena(game);
    memcpy(arena->base, frame->level, frame->size);
    arena->current = (unsigned char *)arena->base + frame->size;
    *game = frame->state;
    football_lab_draw(game);
    return 1;
}

void football_lab_history_branch(struct game_state *game) {
    if (game && game == running && distance) {
        newest = (newest + capacity - distance) % capacity;
        count -= distance;
        distance = 0;
    }
}
