#ifndef FOOTBALL_LAB_ATTACK_PROGRESS_H
#define FOOTBALL_LAB_ATTACK_PROGRESS_H

enum { FOOTBALL_LAB_ATTACK_STAGES = 7 };

struct football_lab_attack_progress {
    int stage;
    int attempt;
    int outcome;
};

static inline struct football_lab_attack_progress football_lab_attack_new(void) {
    return (struct football_lab_attack_progress){.stage = 0, .attempt = 1, .outcome = 0};
}

/* The attempt is not over just because it failed. Only a goal clears a stage. */
static inline void football_lab_attack_settle(struct football_lab_attack_progress *p, int result) {
    if (p->outcome || !result) return;
    if (result == 1) {
        if (p->stage == FOOTBALL_LAB_ATTACK_STAGES - 1) p->outcome = 1;
        else {
            p->stage++;
            p->attempt = 1;
        }
    } else if (result == 2 && p->attempt < 999) {
        p->attempt++;
    }
}

#endif
