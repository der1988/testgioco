#include "../football_lab_free_profile.h"
#include <assert.h>

int main(void){
    const float gentle=lab_free_charge(.12f);
    const float moderate=lab_free_charge(.54f);
    const float full=lab_free_charge(1.06f);
    assert(gentle<.15f&&moderate>.50f&&moderate<.60f);
    assert(lab_free_loft(gentle)<12.f);
    assert(lab_free_loft(moderate)>60.f&&lab_free_loft(moderate)<90.f);
    assert(full==1.f&&lab_free_loft(full)>190.f);
    assert(lab_free_charge(99.f)==full&&lab_free_charge(-1.f)==0.f);
    assert(lab_free_charge(NAN)==0.f);
    for(int i=1;i<=200;i++){
        const float u=i*.005f, before=u-.005f;
        assert(lab_free_loft(u)>lab_free_loft(before));
        assert(lab_free_charge(u)>lab_free_charge(before));
    }
    return 0;
}
