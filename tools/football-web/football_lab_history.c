#include "football_lab_history.h"

#include "game.h"
#include "memory_internal.h"
#include <stdlib.h>
#include <string.h>

/* The original engine advances at 480 physics ticks/s. Record live state at
   30 Hz rather than retaining the desktop debugger's full-rate history.
   Keep the exact present separately so scrubbing forward never skips it. */
enum {
    ticks_per_sample = 16,
    max_seconds = 10,
    samples_per_second = 30,
    capacity = max_seconds * samples_per_second + 1,
};

struct frame {
    struct game_state state;
    unsigned char *level;
    size_t size;
    size_t allocated;
};

static struct frame checkpoints[capacity], present;
static struct game_state *running;
static unsigned newest, count, distance, limit;
static int viewing;

static memory_arena_handle_t *level_arena(struct game_state *game) {
    return game->memory_by_lifetime[MAL_LEVEL];
}

static int capture(struct frame *frame, struct game_state *game) {
    memory_arena_handle_t *arena = level_arena(game);
    const size_t size = (unsigned char *)arena->current - (unsigned char *)arena->base;
    if (frame->allocated < size) {
        unsigned char *data = realloc(frame->level, size);
        if (!data) return 0;
        frame->level = data;
        frame->allocated = size;
    }
    /* Restore into the same addresses. The level arena contains the entities,
       colliders, actions, event router, and input manager, including pointers
       connecting them. Renderer assets and the transient arenas stay live. */
    memcpy(frame->level, arena->base, size);
    frame->state = *game;
    frame->size = size;
    return 1;
}

static void restore(const struct frame *frame, struct game_state *game) {
    memory_arena_handle_t *arena = level_arena(game);
    memcpy(arena->base, frame->level, frame->size);
    arena->current = (unsigned char *)arena->base + frame->size;
    *game = frame->state;
    football_lab_draw(game);
}

static void record(struct game_state *game) {
    const unsigned slot = count ? (newest + 1) % capacity : 0;
    if (!capture(&checkpoints[slot],game)) {
        /* Keep playing if this device cannot afford a rewind buffer. */
        running = NULL;
        count = distance = limit = 0;
        viewing = 0;
        return;
    }
    newest = slot;
    if (count < capacity) count++;
}

static void free_frame(struct frame *frame) {
    free(frame->level);
    frame->level = NULL;
    frame->allocated = 0;
}

void football_lab_history_reset(struct game_state *game, int enabled) {
    running = enabled ? game : NULL;
    newest = count = distance = limit = 0;
    viewing = 0;
    if (running) {
        record(game);
    } else {
        for (unsigned i = 0; i < capacity; ++i) free_frame(&checkpoints[i]);
        free_frame(&present);
    }
}

void football_lab_record_tick(struct game_state *game) {
    if (game && game == running && !viewing && game->physics_updates % ticks_per_sample == 0) record(game);
}

int football_lab_history_begin(struct game_state *game) {
    if (!game || game != running || !count) return 0;
    if (viewing) return 1;
    if (!capture(&present,game)) return 0;
    const unsigned max_ticks = max_seconds * samples_per_second * ticks_per_sample;
    const u64 unsampled = present.state.physics_updates - checkpoints[newest].state.physics_updates;
    const unsigned fit = unsampled < max_ticks ? (max_ticks - (unsigned)unsampled) / ticks_per_sample : 0;
    limit = count - 1 < fit ? count - 1 : fit;
    distance = 0;
    viewing = 1;
    return 1;
}

int football_lab_history_viewing(const struct game_state *game) {
    return game && game == running && viewing;
}

int football_lab_history_span(const struct game_state *game) {
    return football_lab_history_viewing(game) ? (int)limit : 0;
}

int football_lab_history_seek(struct game_state *game, int delta_samples) {
    if (!football_lab_history_viewing(game)) return 0;
    const int clipped = delta_samples < -capacity ? -capacity :
                        delta_samples > capacity ? capacity : delta_samples;
    const int desired = (int)distance - clipped;
    const unsigned next = desired < 0 ? 0 : desired > (int)limit ? limit : (unsigned)desired;
    if (next != distance) {
        distance = next;
        const struct frame *frame = distance ?
            &checkpoints[(newest + capacity - distance) % capacity] : &present;
        restore(frame,game);
    }
    return -(int)distance;
}

void football_lab_history_branch(struct game_state *game) {
    if (!football_lab_history_viewing(game)) return;
    if (distance) {
        newest = (newest + capacity - distance) % capacity;
        count -= distance;
    }
    distance = limit = 0;
    viewing = 0;
}
