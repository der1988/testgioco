#include "../football_lab_cards.h"
#include <assert.h>

int main(void){
    // Identical football geometry, with and without a specialist.
    assert(!lab_card_long_chance(0,304,38,.22f,.06f,60,.75f,.49f,.95f));
    assert(lab_card_long_chance(LAB_CARD_LONG_SHOT,304,38,.22f,.06f,60,.75f,.49f,.95f));
    assert(!lab_card_long_chance(LAB_CARD_LONG_SHOT,304,16,.22f,.06f,60,.75f,.49f,.95f));
    assert(!lab_card_long_chance(LAB_CARD_LONG_SHOT,410,38,.22f,.06f,60,.75f,.49f,.95f));
    assert(!lab_card_long_chance(LAB_CARD_LONG_SHOT,304,38,.22f,.24f,60,.75f,.49f,.95f));
    assert(lab_card_long_force(LAB_CARD_LONG_SHOT,300)>1.12f);
    assert(lab_card_long_force(LAB_CARD_LONG_SHOT,170)==1.f);

    assert(lab_card_dribble_chance(LAB_CARD_DRIBBLE,.55f,47,30,.82f));
    assert(!lab_card_dribble_chance(LAB_CARD_DRIBBLE,.55f,18,30,.82f));
    assert(!lab_card_dribble_chance(LAB_CARD_DRIBBLE,.55f,47,15,.82f));
    assert(!lab_card_dribble_chance(0,.55f,47,30,.82f));
    assert(lab_card_running_touch(LAB_CARD_DRIBBLE)<lab_card_running_touch(0));

    assert(lab_card_shield(LAB_CARD_HOLD,1)>1.f);
    assert(lab_card_shield(LAB_CARD_HOLD,0)==1.f);
    assert(lab_card_def_reaction(LAB_CARD_ANTICIPATE)<lab_card_def_reaction(0));
    assert(lab_card_gk_reaction(LAB_CARD_REFLEX)<lab_card_gk_reaction(0));
    assert(lab_card_pass_lift(LAB_CARD_PLAYMAKER)<lab_card_pass_lift(0));
    return 0;
}
