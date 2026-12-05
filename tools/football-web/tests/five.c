#include "../football_lab_five.h"
#include <assert.h>

static int near(float a,float b){return fabsf(a-b)<.001f;}
static float gap(struct lab_pos a,struct lab_pos b){return hypotf(a.x-b.x,a.z-b.z);}
int main(void){
    struct lab_five_context c={.ball={.43f,.50f},.attacking=0,.cover_depth=-1};
    assert(lab_five_role(0,4).role==LAB_ST);
    assert(lab_five_role(3,4).role==LAB_CM);
    assert(lab_five_role(4,1).role==LAB_CB&&lab_five_role(4,2).role==LAB_CM);
    assert(lab_five_role(4,3).role==LAB_ST&&lab_five_role(4,4).role==LAB_ST);
    for(int shape=0;shape<LAB_FIVE_SHAPES;shape++){
        assert(lab_five_role(shape,0).role==LAB_GK);
        assert(lab_five_start(shape,0).z<.05f);
        for(int i=1;i<=4;i++)assert(lab_five_start(shape,i).z<.5f);
        for(int i=1;i<=4;i++)for(int j=i+1;j<=4;j++)
            assert(gap(lab_five_target(shape,i,c),lab_five_target(shape,j,c))>.065f);
    }
    assert(near(lab_five_start(1,1).z,lab_five_start(1,2).z));
    assert(near(lab_five_start(1,3).z,lab_five_start(1,4).z));
    assert(lab_five_start(2,4).z-lab_five_start(2,1).z>.15f);
    const struct lab_pos diamond=lab_five_target(0,1,c);
    const struct lab_pos box=lab_five_target(1,1,c);
    assert(gap(diamond,box)>.12f);
    c.plan=LAB_FIVE_HIGH;
    const struct lab_pos high=lab_five_target(0,2,c);
    c.plan=LAB_FIVE_LOW;
    const struct lab_pos low=lab_five_target(0,2,c);
    assert(high.z>low.z+.12f);
    assert(fabsf(low.x-.5f)<fabsf(high.x-.5f));
    c.plan=LAB_FIVE_BALANCED;c.attacking=1;
    const struct lab_pos pivot=lab_five_target(2,4,c);
    assert(pivot.z>.75f);
    c.support=1;
    assert(near(lab_five_target(2,4,c).z,pivot.z));
    assert(lab_five_target(0,2,c).x<c.ball.x);
    c.support=0;
    const struct lab_pos first=lab_five_target(3,2,c);
    c.rotation=1.57f;
    assert(gap(first,lab_five_target(3,2,c))>.17f);
    assert(lab_five_press(LAB_FIVE_HIGH,.65f,157,.1f,1,0,1,1));
    assert(!lab_five_press(LAB_FIVE_LOW,.65f,157,.1f,1,0,1,1));
    assert(!lab_five_press(LAB_FIVE_HIGH,.65f,157,.1f,1,0,1,0));
    c.support=1;c.attacking=1;
    const struct lab_pos forward=lab_five_target(4,3,c), partner=lab_five_target(4,4,c);
    assert(forward.z>c.ball.z+.11f&&partner.z>c.ball.z+.11f);
    assert(fabsf(forward.x-partner.x)>.25f);
    assert(lab_five_cpu_plan(LAB_MOURINHO)==LAB_FIVE_LOW);
    assert(lab_five_cpu_plan(LAB_TIKI)==LAB_FIVE_HIGH);
    assert(lab_five_identity(LAB_TIKI,LAB_FIVE_ROTATION).range<
        lab_five_identity(LAB_TIKI,LAB_FIVE_PIVOT).range);
}
