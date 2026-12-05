#ifndef FOOTBALL_LAB_LOCAL_ART_H
#define FOOTBALL_LAB_LOCAL_ART_H

/* Local Grounds uses the exact same world rectangles as the simulation.
 * Drawn as an integer pixel layer into the engine's virtual render target. */
#include "game.h"
#include "football_lab_surface.h"
#include <math.h>

#define LG(r,g,b) ((Color){r,g,b,255})
static unsigned lg_bits(unsigned n)
{
    n ^= n >> 16; n *= 0x7feb352du; n ^= n >> 15;
    n *= 0x846ca68bu; return n ^ (n >> 16);
}
static Image *lg_canvas;
static int lg_origin_x,lg_origin_y;
static void lg_rect(int x,int y,int w,int h,Color c)
{
    if(w<=0||h<=0)return;
    if(!lg_canvas){DrawRectangle(x,y,w,h,c);return;}
    x-=lg_origin_x;y-=lg_origin_y;
    if(c.a==255){
        ImageDrawRectangle(lg_canvas,x,y,w,h,c);
    }else{
        Color *pixels=(Color *)lg_canvas->data;
        const int right=(x+w<lg_canvas->width?x+w:lg_canvas->width);
        const int bottom=(y+h<lg_canvas->height?y+h:lg_canvas->height);
        for(int j=y>0?y:0;j<bottom;j++)for(int i=x>0?x:0;i<right;i++){
            Color *p=&pixels[j*lg_canvas->width+i];
            p->r=(unsigned char)((p->r*(255-c.a)+c.r*c.a)/255);
            p->g=(unsigned char)((p->g*(255-c.a)+c.g*c.a)/255);
            p->b=(unsigned char)((p->b*(255-c.a)+c.b*c.a)/255);
        }
    }
}
static void lg_ring(int x,int y,int r,Color color)
{
    for(int q=0;q<360;q+=3){
        const float a=(float)q*0.017453293f;
        lg_rect(x+(int)roundf(cosf(a)*r)-1,y+(int)roundf(sinf(a)*r)-1,3,3,color);
    }
}
static void lg_tile_oval(int x,int y,int a,int b,Color color)
{
    for(int j=-b;j<b;j+=3){
        int s=(int)(a*sqrtf(fmaxf(0.f,1.f-((float)j*j)/(b*b))));
        lg_rect(x-s,y+j,s*2,3,color);
    }
}
static void lg_tuft(int x,int y,unsigned a,int wild,Color base,Color tip)
{
    lg_rect(x,y,5+(a&3),2,base);
    lg_rect(x+1,y-2-(a&1)*wild,1,3+(a&1)*wild,tip);
    lg_rect(x+3,y-3-wild,1,4+wild,tip);
    if((a&4)!=0)lg_rect(x+5,y-2,1,3,tip);
}
static void lg_tree(int x,int y,unsigned seed,int muddy)
{
    const Color shadow={18,33,24,108};
    lg_tile_oval(x-3,y+10,29,17,shadow);
    lg_rect(x-3,y-1,6,17,LG(88,65,41));lg_rect(x-3,y+3,2,12,LG(136,102,57));
    lg_tile_oval(x,y-16,26,23,muddy?LG(43,53,33):LG(41,75,45));
    lg_tile_oval(x+11,y-22,17,17,muddy?LG(53,61,37):LG(48,86,52));
    lg_tile_oval(x-6,y-29,16,14,muddy?LG(62,68,39):LG(65,105,56));
    for(unsigned i=0;i<20;i++){
        unsigned a=lg_bits(seed+i*661u);
        int dx=(int)(a%37)-18,dy=(int)((a>>10)%26)-12;
        if(dx*dx+dy*dy*2<390)lg_rect(x+dx,y-19+dy,2+(a&3),2,
            (a&8)?(muddy?LG(83,81,43):LG(80,121,55)):(muddy?LG(54,60,35):LG(51,92,53)));
    }
}
static void lg_bench(int x,int y,int side)
{
    lg_rect(x-7,y+3,16,44,LG(34,40,33));
    lg_rect(x-8,y,16,44,LG(105,65,47));
    for(int i=0;i<3;i++){
        lg_rect(x-7+i*5,y,4,43,LG(172,113,63));
        lg_rect(x-7+i*5,y,2,42,LG(201,146,78));
    }
    lg_rect(x-8,y,16,3,LG(63,58,48));
    lg_rect(x-8,y+40,16,3,LG(63,58,48));
    lg_rect(x+side*9-1,y,3,43,LG(48,56,48));
}
static void lg_outside_park(int x,int y,int w,int h,int mud)
{
    lg_rect(x-500,y-400,w+1000,h+800,mud?LG(67,78,43):LG(50,87,46));
    const Color banks[]={LG(65,99,49),LG(54,91,50),LG(63,88,49)};
    const Color wetbanks[]={LG(77,82,44),LG(61,74,45),LG(84,84,47)};
    for(int a=-110;a<h+112;a+=27)
        for(int side=0;side<2;side++){
            unsigned s=lg_bits((unsigned)(a*17+side*150));
            int q=side?x+w+16:x-123;
            lg_rect(q+(s&15),y+a,81+((s>>5)&15),15+((s>>8)&15),(mud?wetbanks:banks)[s%3]);
            lg_tuft(q+14+((s>>12)&31),y+a+9,s,2,mud?LG(58,72,41):LG(50,89,47),mud?LG(116,113,51):LG(106,139,56));
        }
    for(int side=0;side<2;side++){
        const int e=side?x+w:x, d=side?1:-1;
        const int px=e+d*48-8;
        lg_rect(px,y-190,17,h+380,mud?LG(99,80,54):LG(131,115,72));
        lg_rect(px+2,y-190,13,h+380,mud?LG(129,99,65):LG(153,132,84));
        for(int a=-110;a<h+100;a+=9){
            unsigned u=lg_bits((unsigned)(a*93+side*2000));
            lg_rect(px+2+(u%10),y+a,2+(u&1),1,mud?LG(90,74,49):LG(185,159,97));
        }
        lg_bench(e+d*67,y+h/3+9,d);
        lg_bench(e+d*70,y+h*2/3-14,d);
        for(int a=14;a<h+62;a+=145){
            unsigned u=lg_bits((unsigned)(a*81+side*109));
            lg_tree(e+d*(79+(u&15)),y+a+(u>>10)%50,u,mud);
        }
    }
    for(int a=10;a<w;a+=85){
        unsigned u=lg_bits((unsigned)a*17);
        if(a<w/2-72||a>w/2+72) {
            lg_tree(x+a-4,y-70-(u&15),u,mud);
            lg_tree(x+a+11,y+h+91+(u&15),u+911,mud);
        }
    }
}
static void lg_inside_building(int x,int y,int w,int h,int net)
{
    const Color black=net?LG(25,39,47):LG(39,31,43);
    const Color wall=net?LG(44,59,65):LG(65,47,54);
    const Color aisle=net?LG(58,71,71):LG(97,72,70);
    const Color crease=net?LG(39,55,62):LG(76,58,59);
    lg_rect(x-500,y-400,w+1000,h+800,black);
    lg_rect(x-112,y-106,w+224,h+212,wall);
    lg_rect(x-66,y-63,w+132,h+126,aisle);
    lg_rect(x-53,y-54,w+106,h+108,net?LG(64,78,78):LG(104,79,75));
    for(int side=0;side<2;side++){
        const int e=side?x+w:x,d=side?1:-1, px=e+d*38-18;
        for(int a=-58;a<h+64;a+=26){
            lg_rect(px,y+a,36,1,crease);
            lg_rect(px+(a&1?4:20),y+a,1,26,crease);
        }
        for(int a=12;a<h;a+=148){
            const int xx=e+d*62-11,yy=y+a;
            lg_rect(xx-3,yy+4,27,72,black);
            lg_rect(xx,yy,21,66,net?LG(63,89,99):LG(124,82,77));
            lg_rect(xx+3,yy+3,15,58,net?LG(41,69,76):LG(110,69,66));
            lg_rect(xx+12,yy+30,4,2,LG(228,186,109));
        }
    }
    for(int a=32;a<w;a+=82){
        lg_rect(x+a,y-88,41,11,black);
        lg_rect(x+a+3,y-87,35,3,net?LG(135,191,187):LG(219,169,112));
        lg_rect(x+a,y+h+76,41,10,black);
        lg_rect(x+a+3,y+h+77,35,3,net?LG(135,191,187):LG(219,169,112));
    }
}
static void lg_concrete(int x,int y,int w,int h)
{
    const Color floor[]={LG(88,87,101),LG(92,89,104),LG(93,92,108),LG(90,90,103)};
    lg_rect(x,y,w,h,floor[0]);
    for(int a=0;a<h;a+=28){
        lg_rect(x,y+a,w,(int)fminf(28,h-a),floor[(a/28)%4]);
        if(a%112==0)lg_rect(x,y+a,w,1,LG(80,80,94));
    }
    for(int a=0;a<w;a+=104)lg_rect(x+a,y,1,h,LG(81,81,96));
    for(int n=0;n<340;n++){
        const unsigned u=lg_bits((unsigned)n*6181u+94u);
        const int xx=x+5+u%(w-45),yy=y+5+(u>>11)%(h-11);
        const Color col=(u&16)?LG(80,81,95):LG(100,96,109);
        lg_rect(xx,yy,4+(u&9),1+(u&1),col);
        if((u&7)==0){
            lg_rect(xx+5,yy+1,13+(u&7),2,col);
            lg_rect(xx+16,yy+2,9,1,col);
        }
        if((u&31)==0){
            lg_rect(xx,yy+3,11,1,LG(74,76,88));
            lg_rect(xx+9,yy+4,7,1,LG(75,76,88));
        }
    }
}
static void lg_turf(int x,int y,int w,int h)
{
    const Color field[]={LG(38,109,91),LG(44,121,101)};
    const Color blade[]={LG(49,127,104),LG(44,118,99),LG(64,135,112),LG(34,105,88)};
    lg_rect(x,y,w,h,field[0]);
    for(int a=0;a<h;a+=52){
        const int z=(int)fminf(52,h-a);
        lg_rect(x,y+a,w,z,field[(a/52)%2]);
        lg_rect(x,y+a,w,1,LG(55,127,112));
    }
    for(int k=0;k<710;k++){
        unsigned u=lg_bits((unsigned)k*827u+43u);
        int px=x+2+u%(w-12),py=y+2+(u>>11)%(h-5);
        lg_rect(px,py,2+(u&5),1+(u&1),blade[(u>>5)&3]);
    }
}
static void lg_terrain(int x,int y,int w,int h,int muddy)
{
    const Color greens[]={LG(87,122,53),LG(80,118,52),LG(76,113,51),LG(71,109,48),LG(65,105,46),LG(60,102,45)};
    const Color muds[]={LG(92,108,49),LG(85,101,46),LG(114,95,55),LG(118,87,53),LG(106,78,53),LG(95,73,55)};
    const Color *pal=muddy?muds:greens;
    lg_rect(x,y,w,h,pal[1]);
    for(int j=0;j<h;j+=13)for(int i=0;i<w;i+=16){
        const unsigned u=lg_bits((unsigned)(i*11+j*193));
        const float fx=(i+8.f)/w,fy=(j+6.5f)/h;
        const float damp=lab_ground_mud(fx,fy);
        const float meadow=.50f+.25f*sinf(fx*17.f+fy*11.f)+.17f*sinf(fy*31.f-fx*12.f);
        const float falloff=.32f+.20f*sinf(fx*19.f+fy*5.f)+.13f*sinf(fx*25.f-fy*20.f);
        const float shade=muddy? falloff+damp*.68f : meadow;
        int patch=(int)fminf(5,fmaxf(0,shade*5.8f+((int)(u%5)-2)*.31f));
        lg_rect(x+i,y+j,(int)fminf(16,w-i),(int)fminf(13,h-j),pal[patch]);
        if(i+15<w && j+12<h && (u&3)!=0) {
            lg_rect(x+i+2+(u&3),y+j+2,10,3,pal[patch==5?4:patch+1]);
            if((u&15)>10)lg_rect(x+i+5,y+j+6,8,4,pal[patch==0?1:patch-1]);
        }
    }
    for(int n=0;n<290;n++){
        const unsigned u=lg_bits((unsigned)n*371u+981u);
        const int px=x+10+u%(w-27),py=y+10+(u>>12)%(h-21);
        const float fx=(float)(px-x)/w,fy=(float)(py-y)/h;
        const float damp=lab_ground_mud(fx,fy);
        if(muddy && ((u&3)!=0||damp>.55f)) {
            lg_rect(px,py,4+(u&5),1+(u&1),(u&16)?LG(133,105,68):LG(88,66,48));
            if((u&29)==0)lg_rect(px+4,py+2,9,1,LG(155,119,72));
        }else {
            const float meadow=.50f+.25f*sinf(fx*17.f+fy*11.f)+.17f*sinf(fy*31.f-fx*12.f);
            int wild=!muddy&&meadow>.56f?2:0;
            lg_tuft(px,py,u,wild,muddy?LG(67,85,40):LG(56,96,43),muddy?LG(109,121,51):LG(110,143,62));
        }
    }
    if(!muddy) {
        for(int j=0;j<25;j++){
            const unsigned u=lg_bits((unsigned)j*267u+72u);
            const int px=x+w/2+(int)((u>>5)%102)-51,yy=y+(j&1?h-48:12)+(u%23);
            lg_rect(px,yy,7+(u&7),2,LG(126,127,75));
        }
    } else {
        for(int j=24;j<h-24;j+=39)for(int i=24;i<w-24;i+=46){
            const unsigned u=lg_bits((unsigned)j*912u+(unsigned)i*731u+123u);
            const int dx=i+(int)(u&13)-5,dy=j+(int)((u>>5)&13)-5;
            if(lab_ground_mud((float)dx/w,(float)dy/h)<.58f||(u&3)==0)continue;
            const int px=x+dx,py=y+dy,a=9+(u&11),b=4+(u&7);
            lg_tile_oval(px,py,a+7,b+5,LG(88,67,54));
            lg_tile_oval(px,py,a,b,LG(63,66,59));
            lg_tile_oval(px-2,py-2,a-4,b-1,LG(88,97,88));
            lg_rect(px-a/2,py-3,a/2,1,LG(128,133,108));
            if((u&32)!=0)lg_rect(px+2,py,a/3,1,LG(104,115,107));
        }
    }
}
static void lg_penalty_markings(Rectangle b,int north,int size,Color line)
{
    int x=b.x,y=b.y,w=b.width,h=b.height;
    lg_rect(x,y,size,h,line);lg_rect(x+w-size,y,size,h,line);
    lg_rect(x,north?y+h-size:y,w,size,line);
}
static void lg_pitch_lines(const struct pitch *p,int ground)
{
    const int x=(int)p->field.x,y=(int)p->field.y,w=(int)p->field.width,h=(int)p->field.height;
    const int mx=p->midfield_spot.x,my=p->midfield_spot.y,k=3;
    const Color ink[]={LG(234,212,159),LG(225,234,209),LG(211,216,163),LG(213,190,145)};
    const Color color=ink[ground-1];
    lg_rect(x,y,w,k,color);lg_rect(x,y+h-k,w,k,color);
    lg_rect(x,y,k,h,color);lg_rect(x+w-k,y,k,h,color);
    lg_rect(x,my,w,k,color);lg_rect(mx-3,my-2,6,6,color);
    lg_ring(mx,my,w/9,color);
    for(int side=0;side<PSI_COUNT;side++){
        const struct goal *g=p->goal+side;
        lg_penalty_markings(g->penalty_box,side==PSI_NORTH,k,color);
        lg_penalty_markings(g->goal_area,side==PSI_NORTH,2,color);
        if(g->penalty_spot.y>y+8 && g->penalty_spot.y<y+h-8)
            lg_rect((int)g->penalty_spot.x-2,(int)g->penalty_spot.y-2,4,4,color);
    }
    if(ground>=3) {
        for(int a=12;a<w-12;a+=17){
            unsigned u=lg_bits((unsigned)a*142u);
            if((u&3)!=0)continue;
            const Color wear=ground==4?LG(139,103,63):LG(96,129,64);
            lg_rect(x+a,y+(u&1),2+(u&1),2,wear);
            lg_rect(x+a,y+h-2-(u&1),2,2,wear);
            lg_rect(x+a,my+(u&1),2,2,wear);
        }
    }
}
static void lg_wall_piece(int x,int y,int w,int h,int horizontal)
{
    lg_rect(x,y,w,h,LG(55,44,52));
    lg_rect(x+1,y+1,w-2,h-2,LG(131,102,101));
    lg_rect(x+1,y+2,w-2,h-5,LG(149,120,115));
    lg_rect(x+1,y+1,w-2,2,LG(187,151,134));
    lg_rect(x+1,y+h-4,w-2,2,LG(98,78,82));
    if(horizontal) {
        for(int i=15;i<w-3;i+=33)lg_rect(x+i,y+3,1,h-8,LG(113,90,89));
    } else {
        for(int j=20;j<h-3;j+=29) {
            lg_rect(x+2,y+j,w-4,2,LG(104,78,80));
            lg_rect(x+3,y+j+2,w-5,1,LG(178,140,123));
        }
        lg_rect(x+3,y+4,2,h-7,LG(178,141,124));
    }
}
static void lg_walls(const struct pitch *p)
{
    const int x=p->field.x,y=p->field.y,w=p->field.width,h=p->field.height, z=15;
    lg_rect(x,y+3,9,h-7,(Color){46,36,50,82});
    lg_rect(x+w-7,y+3,7,h-7,(Color){46,36,50,82});
    lg_wall_piece(x-z,y-z,z,h+z*2,0);
    lg_wall_piece(x+w,y-z,z,h+z*2,0);
    const int gap=p->goal_width+5;
    const int left=(w-gap)/2;
    for(int end=0;end<2;end++){
        const int ey=end?y+h:y-z;
        lg_wall_piece(x,ey,left,z,1);
        lg_wall_piece(x+left+gap,ey,w-left-gap,z,1);
    }
    for(int a=12;a<h-11;a+=70){
        const Color post=LG(231,180,111), shade=LG(111,73,71);
        lg_rect(x-7,y+a,7,9,shade);
        lg_rect(x-6,y+a,5,7,post);
        lg_rect(x+w,y+a+13,7,9,shade);
        lg_rect(x+w+1,y+a+13,5,7,post);
    }
}
static void lg_side_nets(const struct pitch *p)
{
    const int x=p->field.x,y=p->field.y,w=p->field.width,h=p->field.height;
    for(int s=0;s<2;s++){
        const int e=s?x+w:x, z=s?e:e-17;
        lg_rect(z-2,y,21,h,LG(31,51,60));
        lg_rect(z,y,17,h,LG(48,83,84));
        for(int j=0;j<h-5;j+=7) {
            lg_rect(z+2,y+j,13,1,LG(101,137,135));
            lg_rect(z+3,y+j+1,1,6,LG(80,116,117));
            lg_rect(z+10,y+j+1,1,6,LG(80,116,117));
        }
        lg_rect(e-1,y,2,h,LG(137,166,156));
        lg_rect(z+(s?15:0),y,2,h,LG(103,150,149));
        for(int j=0;j<h;j+=57){
            lg_rect(z-2,y+j-2,21,5,LG(30,52,62));
            lg_rect(z-1,y+j-2,19,2,LG(157,171,149));
        }
        lg_rect(z-2,y+h-4,21,5,LG(30,52,62));
        lg_rect(z-1,y+h-4,19,2,LG(157,171,149));
    }
}
static void lg_paint_local(const struct pitch *p,int ground)
{
    const int x=p->field.x,y=p->field.y,w=p->field.width,h=p->field.height;
    if(ground<=2)lg_inside_building(x,y,w,h,ground==2);
    else lg_outside_park(x,y,w,h,ground==4);
    if(ground==1)lg_concrete(x,y,w,h);
    else if(ground==2)lg_turf(x,y,w,h);
    else lg_terrain(x,y,w,h,ground==4);
    lg_pitch_lines(p,ground);
    if(ground==1)lg_walls(p);
    if(ground==2)lg_side_nets(p);
}
static inline int football_lab_draw_local_pitch(const struct game_state *g,int ground)
{
    if(ground<1||ground>4)return 0;
    const struct pitch *p=&g->vars.pitch;
    const int x=p->field.x,y=p->field.y,w=p->field.width,h=p->field.height;
    if(w<110||h<110)return 0;

    // Bake one nearest-neighbour layer when the ground changes. This avoids
    // thousands of fixed ground strokes on every render, including phones.
    static Texture2D cache={0};
    static int cached_ground, cached_x, cached_y, cached_w, cached_h;
    if(!cache.id||cached_ground!=ground||cached_x!=x||cached_y!=y||cached_w!=w||cached_h!=h){
        if(cache.id)UnloadTexture(cache);
        cached_ground=ground;cached_x=x;cached_y=y;cached_w=w;cached_h=h;
        lg_origin_x=x-340;lg_origin_y=y-220;
        Image image=GenImageColor(w+680,h+440,BLACK);
        cache=(Texture2D){0};
        if(image.data){
            lg_canvas=&image;
            lg_paint_local(p,ground);
            lg_canvas=NULL;
            cache=LoadTextureFromImage(image);
            UnloadImage(image);
            if(cache.id)SetTextureFilter(cache,TEXTURE_FILTER_POINT);
        }
    }
    if(cache.id)DrawTexture(cache,lg_origin_x,lg_origin_y,WHITE);
    else lg_paint_local(p,ground);
    return 1;
}
#undef LG
#endif
