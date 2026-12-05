// Included after pixel_person() by football_lab_match.c. All stadium
// geometry is scenery: no rings, props, or rails alter pitch collision/rules.
enum venue_feature {VS_SPIRALS=1,VS_MASTS,VS_WEB,VS_TRUSS,VS_MARATONA,VS_RED_TOWERS,VS_BRICK,VS_WRAP,VS_ARCH,VS_LAKE,VS_CANOPY,VS_GATE,VS_PANELS,VS_DEEP,VS_SILVER};
enum venue_shape {VS_SQUARE,VS_OCT,VS_OVAL};
enum venue_roof {VS_ALL,VS_SIDE,VS_WEST};
struct venue { int shape,tiers,roof,feature; float gap,step; Color wall,accent,outer; };
static const struct venue venues_native[]={
    {0}, // Original generic bowl fallback.
    {VS_OCT,3,VS_ALL,VS_SPIRALS,68,35,{114,119,118,255},{185,64,64,255},{56,52,61,255}},
    {VS_OCT,2,VS_ALL,VS_MASTS,39,45,{157,154,143,255},{231,223,200,255},{59,55,61,255}},
    {VS_OVAL,2,VS_ALL,VS_WEB,140,51,{164,155,136,255},{200,192,171,255},{54,68,60,255}},
    {VS_OVAL,2,VS_SIDE,VS_TRUSS,120,56,{132,144,154,255},{98,180,215,255},{53,57,67,255}},
    {VS_OVAL,1,VS_WEST,VS_MARATONA,82,91,{162,156,133,255},{135,104,159,255},{65,67,58,255}},
    {VS_SQUARE,3,VS_ALL,VS_RED_TOWERS,38,27,{166,86,75,255},{202,117,96,255},{72,52,57,255}},
    {VS_OVAL,1,VS_WEST,VS_BRICK,110,79,{152,96,76,255},{181,111,82,255},{71,56,60,255}},
    {VS_SQUARE,2,VS_ALL,VS_WRAP,41,48,{73,72,88,255},{83,145,189,255},{43,55,52,255}},
    {VS_OCT,1,VS_ALL,VS_ARCH,43,78,{153,154,146,255},{223,221,204,255},{63,68,58,255}},
    {VS_SQUARE,1,VS_WEST,VS_LAKE,49,33,{160,156,139,255},{105,173,208,255},{63,67,69,255}},
    {VS_OVAL,2,VS_ALL,VS_CANOPY,90,36,{160,142,131,255},{153,96,82,255},{66,57,62,255}},
    {VS_SQUARE,1,VS_WEST,VS_GATE,54,60,{151,144,126,255},{214,185,96,255},{64,60,62,255}},
    {VS_SQUARE,1,VS_SIDE,VS_PANELS,60,64,{125,137,126,255},{100,157,120,255},{55,62,55,255}},
    {VS_OVAL,3,VS_WEST,VS_DEEP,68,54,{136,138,142,255},{170,94,102,255},{61,57,66,255}},
    {VS_OCT,4,VS_ALL,VS_SILVER,57,31,{157,158,156,255},{185,201,226,255},{58,57,67,255}},
};
static int venue_id=0;
static int venue_home_cpu=0;
EMSCRIPTEN_KEEPALIVE void football_lab_set_venue(int which){
    venue_id=which>=0&&which<(int)(sizeof venues_native/sizeof *venues_native)?which:0;
}
EMSCRIPTEN_KEEPALIVE void football_lab_set_venue_host(int cpu){venue_home_cpu=!!cpu;}
static Color venue_tone(Color c,float k){
    return (Color){(unsigned char)Clamp(c.r*k,0,255),(unsigned char)Clamp(c.g*k,0,255),
        (unsigned char)Clamp(c.b*k,0,255),255};
}
static int venue_contour(v2 out[24],v2 centre,float a,float b,int shape){
    if(shape==VS_SQUARE){
        out[0]=(v2){centre.x-a,centre.y-b};out[1]=(v2){centre.x+a,centre.y-b};
        out[2]=(v2){centre.x+a,centre.y+b};out[3]=(v2){centre.x-a,centre.y+b};
        return 4;
    }
    if(shape==VS_OCT){
        float x=centre.x,y=centre.y,d=fminf(a,b)*.14f;
        const v2 oct[8]={{x-a+d,y-b},{x+a-d,y-b},{x+a,y-b+d},{x+a,y+b-d},
            {x+a-d,y+b},{x-a+d,y+b},{x-a,y+b-d},{x-a,y-b+d}};
        for(int i=0;i<8;i++)out[i]=oct[i];
        return 8;
    }
    for(int i=0;i<24;i++){
        const float q=i*(2*PI/24),x=sinf(q),y=-cosf(q);
        out[i]=(v2){centre.x+copysignf(cbrtf(fabsf(x))*a,x),
                    centre.y+copysignf(cbrtf(fabsf(y))*b,y)};
    }
    return 24;
}
static void venue_tri(v2 a,v2 b,v2 c,Color ink){
    if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<0)DrawTriangle(a,b,c,ink);
    else DrawTriangle(a,c,b,ink);
}
static void venue_quad(v2 a,v2 b,v2 c,v2 d,Color ink){
    venue_tri(a,b,c,ink);venue_tri(a,c,d,ink);
}
static int venue_seen(Rectangle view,float x,float y,float nx,float ny){
    return fmaxf(x,nx)>=view.x&&fminf(x,nx)<=view.x+view.width&&
           fmaxf(y,ny)>=view.y&&fminf(y,ny)<=view.y+view.height;
}
static void venue_strip(v2 centre,float a,float b,float widen,int shape,Color c){
    v2 low[24],high[24];
    const int n=venue_contour(low,centre,a,b,shape);
    venue_contour(high,centre,a+widen,b+widen,shape);
    for(int i=0;i<n;i++){
        const int j=(i+1)%n;
        venue_quad(low[i],low[j],high[j],high[i],c);
    }
}
static Color venue_club_ink(int kit){
    const Color colors[]={{207,60,71,255},{62,117,211,255},{116,68,160,255},{222,215,207,255},
        {221,219,216,255},{69,168,218,255},{166,62,80,255},{239,223,185,255},{147,86,180,255},
        {55,123,217,255},{221,179,73,255},{140,201,223,255},{233,217,209,255},{72,84,151,255},
        {75,139,190,255},{211,134,73,255},{80,170,99,255},{206,92,102,255},{223,220,213,255}};
    return colors[kit>=0&&kit<19?kit:0];
}
static void venue_city_tower(int x,int y,int w,int h,Color base,Color cap,int spiral){
    DrawRectangle(x-w+11,y-h+11,w*2,h*2,(Color){38,38,44,175});
    if(spiral){
        DrawCircle(x,y,w,venue_tone(base,.76f));DrawCircle(x-1,y-2,w-5,base);
        for(int r=w-6;r>0;r-=7)DrawCircleLines(x,y,r,venue_tone(base,1.31f));
        DrawLineEx((v2){x-w+2,y},(v2){x+w-2,y},3,cap);
    }else{
        DrawRectangle(x-w,y-h,w*2,h*2,venue_tone(base,.69f));
        DrawRectangle(x-w+4,y-h+4,w*2-8,h*2-8,base);
        DrawRectangle(x-w+5,y-h+5,w*2-10,4,cap);
        for(int t=y-h+13;t<y+h-5;t+=9)
            DrawRectangle(x-w+4,t,w*2-9,3,venue_tone(base,.76f));
    }
}
static void venue_trimmings(const struct venue *v,v2 c,float a,float b,Color home){
    const int L=(int)(c.x-a),R=(int)(c.x+a),T=(int)(c.y-b),B=(int)(c.y+b);
    const Color dark=venue_tone(v->wall,.57f), light=venue_tone(v->wall,1.27f);
    if(v->feature==VS_SPIRALS||v->feature==VS_RED_TOWERS||v->feature==VS_SILVER){
        for(int i=0;i<4;i++)venue_city_tower(i%2?L:R,i/2?T:B,
            v->feature==VS_SPIRALS?48:32,34,v->wall,v->accent,v->feature==VS_SPIRALS);
    }
    if(v->feature==VS_SPIRALS||v->feature==VS_TRUSS||v->feature==VS_WRAP||v->feature==VS_PANELS){
        for(int i=0;i<2;i++){
            int y=i?B:T;
            DrawRectangle(L-12,y-7,R-L+24,14,dark);
            DrawRectangle(L-12,y-4,R-L+24,7,v->accent);
            for(int x=L+16;x<R;x+=39)
                DrawLineEx((v2){x,y-8},(v2){x+15,y+8},2,light);
        }
    }
    if(v->feature==VS_WEB||v->feature==VS_CANOPY){
        v2 low[24],high[24];
        int n=venue_contour(low,c,a-44,b-44,v->shape);venue_contour(high,c,a+2,b+2,v->shape);
        for(int i=0;i<n;i++)DrawLineEx(low[i],high[i],3,light);
    }
    if(v->feature==VS_MASTS){
        for(int s=-1;s<=1;s+=2){
            const int y=(int)c.y+s*((int)b+12),x=R+15,tip=x+31;
            DrawLineEx((v2){x,y},(v2){tip,y-s*38},6,light);
            DrawLineEx((v2){tip,y-s*38},(v2){L+40,y-s*13},2,light);
            DrawLineEx((v2){tip,y-s*38},(v2){R-8,c.y},2,v->accent);
        }
    }
    if(v->feature==VS_ARCH){
        for(int i=0;i<24;i++){
            float y=c.y-b+i*(2*b/24),yy=y+2*b/24;
            float x=L-64*sinf(PI*i/24),xx=L-64*sinf(PI*(i+1)/24);
            DrawLineEx((v2){x,y+8},(v2){xx,yy+8},12,dark);
            DrawLineEx((v2){x,y},(v2){xx,yy},5,light);
        }
    }
    if(v->feature==VS_BRICK||v->feature==VS_MARATONA){
        int y=(int)c.y+(v->feature==VS_BRICK?100:-148);
        venue_city_tower(L-24,y,36,49,v->wall,light,0);
        DrawRectangle(L-63,y-3,78,6,dark);
        DrawRectangle(L-70,y-8,65,15,light);
    }
    if(v->feature==VS_GATE){
        DrawRectangle((int)c.x-67,B+18,134,12,v->wall);
        venue_city_tower((int)c.x-58,B+18,16,19,light,v->accent,0);
        venue_city_tower((int)c.x+58,B+18,16,19,light,v->accent,0);
    }
    if(v->feature==VS_WRAP){
        for(int y=T;y<B;y+=28){DrawRectangle(L-12,y,12,16,v->accent);DrawRectangle(R,y,12,16,home);}
    }
    if(v->feature==VS_PANELS){
        for(int x=L;x<R;x+=30)DrawRectangle(x,T-10,24,10,v->accent);
    }
}
static int lab_venue_draw(struct game_state *g,int ground,int home_kit,int away_kit,int goal){
    if(!venue_id||ground)return 0;
    const struct venue *v=&venues_native[venue_id];
    const Rectangle f=g->vars.pitch.field;
    const v2 c=g->vars.pitch.midfield_spot;
    if(venue_home_cpu){int temp=home_kit;home_kit=away_kit;away_kit=temp;}
    const Color home=venue_club_ink(home_kit),away=venue_club_ink(away_kit);
    const float a=f.width*.5f+v->gap,b=f.height*.5f+v->gap;
    const float cap=v->tiers*v->step;
    const float ox=a+cap+29,oy=b+cap+29,limit=890;
    const Color aisle=venue_tone(v->wall,.77f),rail=venue_tone(v->wall,1.16f);
    DrawRectangle(c.x-ox-limit,c.y-oy-limit,limit+ox-a,2*(oy+limit),v->outer);
    DrawRectangle(c.x+a,c.y-oy-limit,limit+ox-a,2*(oy+limit),v->outer);
    DrawRectangle(c.x-a,c.y-oy-limit,2*a,oy+limit-b,v->outer);
    DrawRectangle(c.x-a,c.y+b,2*a,oy+limit-b,v->outer);
    const Color street=venue_tone(v->outer,1.29f);
    DrawRectangle(c.x-ox-18,c.y-oy-limit,14,2*(oy+limit),street);
    if(v->feature!=VS_LAKE)DrawRectangle(c.x+ox+6,c.y-oy-limit,14,2*(oy+limit),street);
    if(v->feature==VS_LAKE){
        const int offset=(int)(c.x+ox+24);
        DrawRectangle(offset,c.y-oy-limit,limit,2*(oy+limit),(Color){72,101,135,255});
        for(int i=0;i<24;i++)DrawRectangle(offset+9+i%4*11,c.y-oy+i*68,35+i%7*8,2,(Color){111,135,150,255});
    }else{
        for(int i=0;i<12;i++){
            const int x=(int)(c.x+ox+28),y=(int)(c.y-oy+i*125);
            if(i%3||v->outer.g<v->outer.r)DrawRectangle(x,y,53+i%4*10,26+(i*13)%26,venue_tone(v->outer,1.48f));
            else DrawCircle(x+13,y+13,12,(Color){62,78,64,255});
        }
    }
    const int has_track=v->feature==VS_WEB||v->feature==VS_TRUSS||v->feature==VS_BRICK||v->feature==VS_CANOPY;
    if(has_track){
        const float border=fmaxf(60.f,v->gap*.38f);
        const float aa=f.width*.5f+border,bb=f.height*.5f+border;
        const float track=fmaxf(0.f,v->gap-border-4.f);
        venue_strip(c,aa,bb,track,VS_OVAL,(Color){145,100,98,255});
        for(int i=0;i<5;i++)venue_strip(c,aa+track*(i+1)/6,bb+track*(i+1)/6,1.1f,VS_OVAL,(Color){184,147,136,255});
    }
    const struct entity *cam=g->vars.camera_entity;
    const float zoom=fmaxf(.35f,g->virtual_camera.zoom);
    const v2 here=cam?cam->transform.position:c;
    const float vx=(float)g->config.virtual_screen_width/zoom+44,vy=(float)g->config.virtual_screen_height/zoom+44;
    const Rectangle view={here.x-vx*.5f,here.y-vy*.5f,vx,vy};
    for(int t=0;t<v->tiers;t++){
        const int rows=v->tiers==1?7:4;
        for(int row=0;row<rows;row++){
            v2 in[24],out[24];
            const float width=v->step/rows,r=v->step*t+row*width;
            const int n=venue_contour(in,c,a+r,b+r,v->shape);
            venue_contour(out,c,a+r+width,b+r+width,v->shape);
            for(int i=0;i<n;i++){
                const int j=(i+1)%n;
                const float mx=(in[i].x+in[j].x)*.5f;
                if(v->feature==VS_LAKE&&mx>c.x+a*.82f&&row>0)continue;
                const Color ink=venue_tone(row%2?v->wall:v->accent,.63f+.08f*t+.04f*(i%3));
                venue_quad(in[i],in[j],out[j],out[i],ink);
                if(!venue_seen(view,in[i].x,in[i].y,in[j].x,in[j].y))continue;
                const v2 gap=Vector2Subtract(in[j],in[i]);
                const float length=fmaxf(1,Vector2Length(gap));
                const v2 delta=Vector2Scale(gap,1/length);
                for(float s=4;s<length-4;s+=8.7f){
                    const v2 pt=Vector2Add(in[i],Vector2Scale(delta,s));
                    if(!venue_seen(view,pt.x,pt.y,pt.x+4,pt.y+4)||((int)s+13)%118<8)continue;
                    const unsigned r=hash((unsigned)(i*83+row*289+t*6587+s*11));
                    if((r%13)<2)continue;
                    const Color clothes=pt.y>c.y-b*.7f&&r%7<4?home:r%7<2?away:r%5<2?aisle:rail;
                    const int hop=goal&&r%6==0?2:0;
                    DrawRectangle((int)pt.x-2,(int)pt.y-2-hop,5,4,clothes);
                    DrawRectangle((int)pt.x,(int)pt.y-4-hop,2,2,(Color){199,161,131,255});
                }
            }
        }
        venue_strip(c,a+v->step*(t+1)-1,b+v->step*(t+1)-1,3,v->shape,rail);
    }
    v2 ri[24],ro[24];
    const int n=venue_contour(ri,c,a+cap-11,b+cap-11,v->shape);
    venue_contour(ro,c,a+cap+10,b+cap+10,v->shape);
    for(int i=0;i<n;i++){
        const int j=(i+1)%n;
        const float mx=(ri[i].x+ri[j].x)*.5f-c.x;
        const int roof=(v->roof==VS_ALL)||(v->roof==VS_SIDE&&fabsf(mx)>a*.59f)||(v->roof==VS_WEST&&mx<-a*.59f);
        if(roof){
            venue_quad(ri[i],ri[j],ro[j],ro[i],venue_tone(v->wall,i%2?1.12f:1.26f));
            DrawLineEx(ri[i],ri[j],2,rail);
        }
    }
    venue_trimmings(v,c,a+cap+6,b+cap+6,home);
    // Negative-X player tunnel, with a walking route from exterior into both benches.
    const int ny=(int)c.y;
    const Color tunnel=venue_tone(v->wall,.43f);
    DrawRectangle(f.x-v->gap-cap-1,ny-44,v->gap+cap-10,88,tunnel);
    DrawRectangle(f.x-v->gap-cap-1,ny-42,v->gap+cap-10,4,rail);
    DrawRectangle(f.x-v->gap-cap-1,ny+38,v->gap+cap-10,4,rail);
    for(int i=0;i<2;i++){
        int y=ny+(i?112:-116),x=(int)f.x-35;
        DrawRectangle(x-18,y-25,31,56,tunnel);
        DrawRectangle(x-18,y-25,31,4,i?away:home);
        DrawRectangle(x-17,y+27,28,2,rail);
        for(int j=0;j<5;j++)pixel_person(x-2,y-9+j*9,i?away:home,(Color){179,142,117,255},0,j%2);
    }
    // A few supporters' banners near the goal lines and along the short stands.
    for(int i=0;i<6;i++){
        const float coord=c.x+(i-2.5f)*63;
        DrawRectangle(coord-22,f.y+f.height+v->gap-14,42,6,i%2?home:venue_tone(home,.79f));
        DrawRectangle(coord-22,f.y-v->gap+9,42,5,i%2?away:rail);
    }
    return 1;
}
