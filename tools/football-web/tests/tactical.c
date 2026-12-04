#include "../football_lab_tactical.h"
#include <assert.h>
#include <stdio.h>
static int near(float a,float b){return fabsf(a-b)<.00001f;}
int main(void){
    // Both halves, both directions, every role slot in each offered module.
    for(int f=0;f<LAB_SHAPES;f++){
        for(int i=0;i<11;i++){
            struct lab_pos base=lab_restart_spot(f,i), up=lab_orient(base,0), down=lab_orient(base,1);
            assert(base.z<.5f);
            assert(up.z>.5f&&down.z<.5f);
            assert(near(up.x+down.x,1)&&near(up.z+down.z,1));
            const struct lab_role_slot slot=lab_role_for(f,i);
            for(int plan=0;plan<3;plan++)for(int x=0;x<=10;x++)for(int y=0;y<=10;y++){
                const struct lab_shape_context c={.ball={x*.1f,y*.1f},.attacking=.63f,.front=.67f,.cover_depth=-1,
                    .cover_lane=.5f,.plan=plan,.runner=1,.support=1,.wing_go=x<=5};
                const struct lab_pos p=lab_shape_target(slot,c);
                assert(isfinite(p.x)&&isfinite(p.z)&&p.x>0&&p.x<1&&p.z>0&&p.z<1);
            }
        }
    }
    assert(lab_role_for(4,4).role==LAB_WB && lab_role_for(4,7).role==LAB_WB);
    assert(lab_role_for(5,8).role==LAB_AM && lab_role_for(5,9).role==LAB_ST);
    assert(lab_role_for(6,8).role==LAB_AM && lab_role_for(6,10).role==LAB_ST);
    assert(lab_role_for(7,8).role==LAB_AM && lab_role_for(7,9).role==LAB_ST);
    const struct lab_role_slot cb=lab_role_for(0,2),fb=lab_role_for(0,1),mid=lab_role_for(0,6),st=lab_role_for(0,10);
    assert(cb.role==LAB_CB&&fb.role==LAB_FB&&mid.role==LAB_CM&&st.role==LAB_ST);
    assert(lab_role_for(2,4).role==LAB_WB&&lab_role_for(2,8).role==LAB_WB);
    assert(lab_role_for(3,8).role==LAB_AM);
    struct lab_shape_context c={.ball={.24f,.43f},.attacking=0,.front=.66f,.cover_depth=-1,.cover_lane=.5f,.wing_go=1};
    const struct lab_pos back=lab_shape_target(cb,c);
    struct lab_pos defending=lab_shape_target(fb,c);
    c.cover_depth=.16f;c.cover_lane=.48f;
    const struct lab_pos marked=lab_shape_target(cb,c);
    assert(marked.z<back.z);
    c.cover_depth=-1;c.attacking=1;
    struct lab_pos overlap=lab_shape_target(fb,c);
    assert(overlap.z>defending.z+.07f&&overlap.x<defending.x);
    c.attacking=0;
    struct lab_pos compact=lab_shape_target(fb,c);c.plan=2;
    struct lab_pos low=lab_shape_target(fb,c);assert(low.x>compact.x&&low.z<compact.z);
    c.plan=0;c.attacking=1;
    const struct lab_pos stand=lab_shape_target(mid,c);c.support=1;
    const struct lab_pos outlet=lab_shape_target(mid,c);assert(fabsf(outlet.x-stand.x)>.015f&&fabsf(outlet.x-c.ball.x)>.08f);
    c.runner=0;const struct lab_pos check=lab_shape_target(st,c);
    c.runner=1;const struct lab_pos run=lab_shape_target(st,c);
    assert(run.z>check.z+.12f&&run.z>c.front&&check.z>outlet.z);
    puts("Mirrored shapes, zones, marking, cover, width, midfield support and staggered runs pass");
    return 0;
}
