#include <assert.h>
#include <stdio.h>
#include "../football_lab_decisions.h"

int main(void) {
    const struct lab_style_profile tiki=lab_style_profile(LAB_TIKI);
    const struct lab_style_profile counter=lab_style_profile(LAB_MOURINHO);
    const struct lab_style_profile zac=lab_style_profile(LAB_ZACCHERONI);
    const struct lab_style_profile allegri=lab_style_profile(LAB_ALLEGRI);
    assert(tiki.press>counter.press && tiki.search>counter.search);
    assert(tiki.triangles>counter.triangles && tiki.range<counter.range*.55f);
    assert(lab_style_scan(counter,1,80,100,1)<lab_style_scan(counter,1,80,100,0)*.66f);
    assert(lab_style_scan(tiki,0,85,90,0)>lab_style_scan(tiki,2,85,90,0)*1.5f);
    assert(lab_level_press(0)<lab_level_press(1)&&lab_level_press(1)<lab_level_press(2));
    const float short_tiki=lab_style_pass_rating(tiki,1,65,58,.045f,.095f,64,1,101,0,0);
    const float long_tiki=lab_style_pass_rating(tiki,1,65,58,.28f,.12f,144,0,101,0,0);
    const float short_counter=lab_style_pass_rating(counter,1,65,58,.045f,.095f,64,1,101,1,0);
    const float long_counter=lab_style_pass_rating(counter,1,65,58,.28f,.12f,144,0,101,1,0);
    assert(short_tiki>long_tiki);
    assert(long_counter>short_counter);
    const struct lab_role_slot cb=lab_role_for(1,2), wb=lab_role_for(2,4), st=lab_role_for(0,10), mid=lab_role_for(1,5);
    struct lab_shape_context c={.ball={.35f,.48f},.front=.64f,.cover_depth=-1,.wing_go=1};
    c.identity=&counter;
    const struct lab_pos deep=lab_shape_target(cb,c);
    c.identity=&tiki;
    assert(lab_shape_target(cb,c).z>deep.z+.075f);
    c.attacking=1;c.identity=&zac;
    const struct lab_pos flank=lab_shape_target(wb,c);
    c.identity=&allegri;
    assert(flank.z>lab_shape_target(wb,c).z+.075f);
    c.identity=&counter;c.runner=1;c.ball.z=.59f;
    const float slow=lab_shape_target(st,c).z;
    c.transition=1;
    assert(lab_shape_target(st,c).z>slow+.04f);
    c.identity=&tiki;c.transition=0;c.runner=0;c.false_nine=1;
    assert(lab_shape_target(st,c).z<slow);
    c.false_nine=0;c.support=1;c.support_side=-1;
    const struct lab_pos left=lab_shape_target(mid,c);
    c.support=2;c.support_side=1;
    const struct lab_pos right=lab_shape_target(mid,c);
    assert(left.x<right.x-.12f);
    for(int i=0;i<LAB_STYLE_COUNT;i++){
        struct lab_style_profile profile=lab_style_profile(i);
        for(int shape=0;shape<LAB_SHAPES;shape++){
            for(int j=0;j<11;j++){
                c=(struct lab_shape_context){.ball={.99f,.98f},.front=.998f,.cover_depth=.9f,.cover_lane=.92f,
                    .identity=&profile,.attacking=1,.runner=1,.support=2,.transition=1,.plan=1};
                const struct lab_pos point=lab_shape_target(lab_role_for(shape,j),c);
                assert(point.x>0&&point.x<1&&point.z>0&&point.z<1);
            }
        }
    }
    puts("Team-specific blocks, triangle options, runs, pass weights and difficulty verified");
}
