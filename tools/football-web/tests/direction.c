#include <assert.h>
#include "../football_lab_direction.h"
int main(void) {
    struct lab_switch_pick east=lab_switch_score(50,0,1,0);
    assert(east.band==2);
    assert(lab_switch_better(lab_switch_score(28,5,1,0),east));
    assert(!lab_switch_better(lab_switch_score(15,6,1,0),east));
    assert(lab_switch_score(15,6,1,0).band==1);
    assert(lab_switch_score(0,20,1,0).band==0);
    assert(lab_switch_score(-20,0,1,0).band==0);
    assert(lab_switch_score(0,20,0,1).band==2);
    assert(lab_switch_score(0,20,0,.1f).band==0);
}
