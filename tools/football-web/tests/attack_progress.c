#include "football_lab_attack_progress.h"
#include <assert.h>

int main(void) {
    struct football_lab_attack_progress p = football_lab_attack_new();
    assert(p.stage == 0 && p.attempt == 1 && p.outcome == 0);
    for (int i = 0; i < 7; i++) {
        football_lab_attack_settle(&p, 0);
        assert(p.stage == i && p.attempt == 1 && p.outcome == 0);
        football_lab_attack_settle(&p, 2);
        football_lab_attack_settle(&p, 2);
        assert(p.stage == i && p.attempt == 3 && p.outcome == 0);
        football_lab_attack_settle(&p, 1);
        if (i < 6) assert(p.stage == i + 1 && p.attempt == 1 && p.outcome == 0);
    }
    assert(p.stage == 6 && p.outcome == 1);
    football_lab_attack_settle(&p, 2);
    assert(p.stage == 6 && p.outcome == 1);
}
