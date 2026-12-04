#include "../football_lab_body.h"
#include <assert.h>

int main(void){
    const struct lab_body normal=lab_body_profile(0,0);
    const struct lab_body short_slim=lab_body_profile(-1,-1);
    const struct lab_body tall_stocky=lab_body_profile(1,1);
    const struct lab_body tall_slim=lab_body_profile(1,-1);
    const struct lab_body short_stocky=lab_body_profile(-1,1);
    assert(normal.wide==1 && normal.tall==1 && normal.mass==1 && normal.turn==1);
    assert(tall_slim.tall>1.035f && tall_slim.wide<.96f);
    assert(short_stocky.tall<.965f && short_stocky.wide>1.04f);
    assert(tall_stocky.mass>short_slim.mass*1.08f);
    assert(tall_stocky.radius>short_slim.radius*1.06f);
    assert(short_slim.turn>tall_stocky.turn*1.06f);
    for(int h=-1;h<=1;h++) for(int b=-1;b<=1;b++){
        const struct lab_body p=lab_body_profile(h,b);
        assert(p.wide>=.939f && p.wide<=1.061f && p.tall>=.945f && p.tall<=1.055f);
        assert(p.mass>=.945f && p.mass<=1.055f && p.radius>=.956f && p.radius<=1.044f);
    }
    assert(lab_body_profile(9,9).mass==tall_stocky.mass);
    return 0;
}
