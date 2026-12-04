#include <assert.h>
#include <stdio.h>
#include "../football_lab_decisions.h"

int main(void) {
    // Composure on the first touch, but no artificial wait under immediate pressure.
    assert(lab_scan_time(72, 120) > lab_scan_time(72, 55));
    assert(lab_scan_time(72, 55) > lab_scan_time(72, 20));
    assert(lab_scan_time(92, 120) < lab_scan_time(45, 120));
    assert(!lab_take_shot(150, 40, .1f, .1f, 115, .37f));
    assert(lab_take_shot(150, 40, .1f, .1f, 115, .88f));
    assert(!lab_take_shot(150, 10, .1f, .1f, 115, .88f));
    assert(!lab_take_shot(150, 40, .1f, .29f, 115, .88f));
    assert(!lab_take_shot(150, 40, .7f, .1f, 115, .88f));
    // Same debatable standing contest goes differently based on the defender's rating.
    assert(lab_illegal_contact(48, 0, 0, .35f, .30f, .40f));
    assert(!lab_illegal_contact(88, 0, 0, .35f, .30f, .40f));
    assert(!lab_illegal_contact(48, 0, 1, .35f, .30f, .40f));
    assert(lab_illegal_contact(96, 1, 0, 1, 1, .65f));
    assert(lab_illegal_contact(96, 1, 1, 1, 1, .40f));
    assert(!lab_illegal_contact(46, 1, 1, 0, .75f, .10f));
    puts("AI patience and shot quality; clean, marginal and reckless tackles");
}
