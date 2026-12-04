#include "../football_lab_body.h"
#include <assert.h>

int main(void){
    const struct lab_body normal=lab_body_profile(0,0);
    const struct lab_body short_slim=lab_body_profile(-2,-2);
    const struct lab_body tall_stocky=lab_body_profile(2,2);
    const struct lab_body tall_slim=lab_body_profile(2,-2);
    const struct lab_body short_stocky=lab_body_profile(-2,2);
    assert(normal.wide==1 && normal.tall==1 && normal.mass==1 && normal.turn==1);
    assert(tall_slim.tall>1.16f && tall_slim.wide<.84f);
    assert(short_stocky.tall<.86f && short_stocky.wide>1.18f);
    assert(tall_stocky.mass>short_slim.mass*1.50f);
    assert(tall_stocky.radius>short_slim.radius*1.45f);
    assert(short_slim.turn>tall_stocky.turn*1.40f);
    assert(lab_body_profile(9,9).mass==tall_stocky.mass);
    return 0;
}
