#include <assert.h>
#include <stdio.h>
#include "../football_lab_decisions.h"

int main(void) {
    // Composure on the first touch, but no artificial wait under immediate pressure.
    assert(lab_scan_time(72, 120) > lab_scan_time(72, 55));
    assert(lab_scan_time(72, 55) > lab_scan_time(72, 20));
    assert(lab_scan_time(92, 120) < lab_scan_time(45, 120));
    const struct lab_style_profile tiki=lab_style_profile(LAB_TIKI), direct=lab_style_profile(LAB_MOURINHO);
    const float typical=lab_attacking_range(tiki,72,71,0,0,1);
    const float specialist=lab_attacking_range(tiki,94,91,1,0,1);
    const float strong_without_card=lab_attacking_range(direct,95,85,0,0,1);
    assert(lab_attacking_shot(245,strong_without_card,40,.12f,.09f,80,1.1f,.62f,.76f));
    assert(!lab_attacking_shot(245,typical,40,.12f,.09f,80,1.1f,.62f,.76f));
    assert(specialist>typical+75);
    assert(lab_attacking_range(direct,72,71,0,0,1)>typical);
    assert(lab_attacking_range(tiki,72,71,0,1,1)<typical);
    assert(lab_attacking_shot(295,specialist,44,.12f,.09f,80,1.1f,.62f,.76f));
    assert(!lab_attacking_shot(295,typical,44,.12f,.09f,80,1.1f,.62f,.76f));
    assert(!lab_attacking_shot(295,specialist,9,.12f,.09f,80,1.1f,.62f,.76f));
    assert(!lab_attacking_shot(295,specialist,44,1.05f,.09f,80,1.1f,.62f,.76f));
    assert(!lab_attacking_shot(295,specialist,44,.12f,.09f,80,.2f,.62f,.76f));
    assert(!lab_attacking_retreat(-.12f,85,69,90,.16f));
    assert(!lab_attacking_retreat(-.12f,27,45,90,.16f));
    assert(lab_attacking_retreat(-.12f,27,18,71,.16f));
    assert(!lab_attacking_retreat(-.12f,27,18,33,.16f));
    assert(lab_attacking_pass_utility(.125f,.15f,1,71,45,direct)>
           lab_attacking_pass_utility(.125f,.15f,1,71,45,tiki));
    assert(lab_attacking_pass_utility(.125f,.15f,1,71,45,tiki)>
           lab_attacking_pass_utility(-.125f,.15f,1,71,45,tiki));
    // Same debatable standing contest goes differently based on the defender's rating.
    assert(lab_illegal_contact(48, 0, 0, .35f, .30f, .40f));
    assert(!lab_illegal_contact(88, 0, 0, .35f, .30f, .40f));
    assert(!lab_illegal_contact(48, 0, 1, .35f, .30f, .40f));
    assert(lab_illegal_contact(96, 1, 0, 1, 1, .65f));
    assert(lab_illegal_contact(96, 1, 1, 1, 1, .40f));
    assert(!lab_illegal_contact(46, 1, 1, 0, .75f, .10f));
    puts("Attacking lanes, situational retreat, player shot range, composure and fouls");
}
