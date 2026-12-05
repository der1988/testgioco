#include "../football_lab_master_tactics.h"
#include <assert.h>

static struct lab_pos target(int style,int line,int intent,enum lab_role role,unsigned cards,float attack){
    const struct lab_master_plan config=lab_master_plan(style,line,intent);
    const struct lab_style_profile identity=lab_master_identity(config);
    const struct lab_shape_context c={.ball={.48f,.52f},.attacking=attack,.front=.67f,.cover_depth=-1,
        .identity=&identity,.runner=role==LAB_ST,.support=role==LAB_CM,.transition=.87f};
    const struct lab_role_slot slot={role,.65f,role==LAB_ST?2:role==LAB_CM?1:0,1,3};
    return lab_master_shape(config,slot,c,lab_shape_target(slot,c),cards,76,78,79);
}
int main(void){
    for(int s=0;s<ML_STYLE_COUNT;s++)
        assert(target(s,1,0,LAB_CB,0,0).z>target(s,-1,0,LAB_CB,0,0).z+.075f);
    assert(target(ML_BALANCED,0,1,LAB_CM,0,0).z>target(ML_BALANCED,0,-1,LAB_CM,0,0).z+.03f);
    assert(target(ML_COUNTER,0,0,LAB_ST,0,1).z>target(ML_TIKI,0,0,LAB_ST,0,1).z+.035f);
    const struct lab_pos tiki=target(ML_TIKI,0,0,LAB_CM,0,1),counter=target(ML_COUNTER,0,0,LAB_CM,0,1);
    assert(hypotf(tiki.x-.48f,tiki.z-.52f)<hypotf(counter.x-.48f,counter.z-.52f));
    assert(target(ML_BALANCED,0,0,LAB_ST,LAB_CARD_RUN,1).z>target(ML_BALANCED,0,0,LAB_ST,0,1).z+.03f);
    assert(lab_master_press_range(lab_master_plan(ML_GEGEN,0,0),0,.55f,.15f,0)>
           lab_master_press_range(lab_master_plan(ML_GEGEN,0,0),0,.55f,6.f,0)+60);
    assert(lab_master_press_range(lab_master_plan(ML_COMPACT,1,1),0,.55f,.15f,0)==0);
    assert(lab_master_plan(42,4,-3).style==0);
    return 0;
}
