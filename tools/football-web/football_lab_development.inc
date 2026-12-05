/* Included in football_lab_match.c after the match/profile definitions. Only
 * career fixtures enable this path. IDs are match roster IDs, not entity IDs:
 * an entity is reused when a substitute takes over a formation slot. */
enum {DEV_MILLIS,DEV_START,DEV_GOAL,DEV_ASSIST,DEV_PASS,DEV_DRIBBLE,
      DEV_RECOVERY,DEV_TACKLE,DEV_SAVE,DEV_YELLOW,DEV_RED,DEV_FIELDS};
enum {DA_SPEED,DA_ACCEL,DA_STAMINA,DA_STRENGTH,DA_CONTROL,DA_DRIBBLE,
      DA_PASS,DA_ACCURACY,DA_SHOT,DA_FINISH,DA_CURVE,DA_SETPIECE,
      DA_TACKLE,DA_POSITION,DA_KEEP,DA_FOOT,DA_COUNT};
static int dev_enabled;
static struct dev_config {int attr[DA_COUNT],energy;} dev_setup[2][32];
static struct dev_stat {float seconds;int stat[DEV_FIELDS];} dev_stat[2][32];
static struct {
    double play_time,touch_time,pass_time,assist_time,challenge_time;
    int holder,held_side, passer,receiver,assister,shoot_side,challenge,challenge_player;
    v2 challenge_origin;
} dev_obs;
static int dev_index(int id){return (id>=100&&id<132)||(id>=200&&id<232);}
static struct dev_config *dev_cfg(int id){return dev_index(id)?&dev_setup[id>=200][id%100]:NULL;}
static struct dev_stat *dev_row(int id){return dev_index(id)?&dev_stat[id>=200][id%100]:NULL;}
static int lab_dev_attr(int id,int index,int fallback){
    const struct dev_config *d=dev_enabled?dev_cfg(id):NULL;
    return d&&d->energy&&index>=0&&index<DA_COUNT?d->attr[index]:fallback;
}
EMSCRIPTEN_KEEPALIVE void football_lab_development(int enabled){
    dev_enabled=!!enabled;
    memset(dev_setup,0,sizeof dev_setup);
}
EMSCRIPTEN_KEEPALIVE void football_lab_development_player(int id,int energy,
    int speed,int accel,int stamina,int strength,int control,int dribble,int passing,
    int accuracy,int power,int finishing,int curve,int placed,int tackle,int position,int keep,int foot){
    struct dev_config *d=dev_cfg(id);
    if(!d)return;
    const int attrs[]={speed,accel,stamina,strength,control,dribble,passing,accuracy,power,finishing,curve,placed,tackle,position,keep,foot};
    for(int i=0;i<DA_COUNT;i++)d->attr[i]=(int)Clamp(attrs[i],i==DA_FOOT?-1:1,i==DA_FOOT?1:99);
    d->energy=(int)Clamp(energy,35,100);
}
EMSCRIPTEN_KEEPALIVE int football_lab_development_get(int id,int field){
    const struct dev_stat *s=dev_enabled?dev_row(id):NULL;
    if(!s||field<0||field>=DEV_FIELDS)return 0;
    return field==DEV_MILLIS?(int)roundf(s->seconds*1000):s->stat[field];
}
static void dev_add(int id,int field){
    struct dev_stat *s=dev_enabled?dev_row(id):NULL;
    if(s)++s->stat[field];
}
static int dev_id(const struct entity *p){
    if(!p||p->header.type!=ET_PLAYER)return -1;
    return profile[p->player.team_side][slot(p)].id;
}
static void dev_first_tick(void){
    if(!dev_enabled)return;
    memset(dev_stat,0,sizeof dev_stat);
    memset(&dev_obs,0,sizeof dev_obs);
    dev_obs.play_time=dev_obs.touch_time=-1;
    dev_obs.holder=dev_obs.held_side=dev_obs.passer=dev_obs.receiver=dev_obs.assister=dev_obs.shoot_side=dev_obs.challenge=dev_obs.challenge_player=-1;
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++)dev_add(profile[t][i].id,DEV_START);
}
static void dev_reset_play(struct game_state *g){
    if(!dev_enabled)return;
    dev_obs.holder=dev_obs.held_side=dev_obs.passer=dev_obs.receiver=dev_obs.assister=dev_obs.shoot_side=dev_obs.challenge=dev_obs.challenge_player=-1;
    dev_obs.play_time=g->vars.ball.entity->ball.last_play_time;
    dev_obs.touch_time=g->vars.ball.entity->ball.last_touch_time;
}
static void dev_minutes(float dt){
    if(!dev_enabled||dt<=0)return;
    for(int t=0;t<2;t++)for(int i=0;i<slots();i++){
        const int id=profile[t][i].id;
        struct dev_stat *s=dev_row(id);
        if(s)s->seconds+=dt;
    }
}
static void dev_observe(struct game_state *g,struct ball_possession holder){
    if(!dev_enabled)return;
    struct entity *b=g->vars.ball.entity;
    const double now=g->time;
    if(b->ball.last_play_time>dev_obs.play_time){
        const struct entity *author=find(g,b->ball.last_play_entity_id);
        dev_obs.play_time=b->ball.last_play_time;
        if(author&&author->header.type==ET_PLAYER){
            const int kind=b->ball.last_play_type;
            if(kind==BPT_PASS||kind==BPT_LONG_PASS){
                dev_obs.passer=dev_id(author);dev_obs.pass_time=now;
            }else if(kind!=BPT_SHOT)dev_obs.passer=-1;
            if(kind==BPT_SHOT)dev_obs.shoot_side=author->player.team_side;
            else dev_obs.shoot_side=-1;
        }
    }
    struct entity *occupant=find(g,holder.entity_id);
    const int owns=dev_id(occupant);
    if(owns>=0&&owns!=dev_obs.holder){
        const int side=occupant->player.team_side;
        if(dev_obs.passer>=0&&dev_obs.passer!=owns&&(dev_obs.passer>=200)==side&&now-dev_obs.pass_time<6.){
            dev_add(dev_obs.passer,DEV_PASS);
            dev_obs.assister=dev_obs.passer;dev_obs.receiver=owns;dev_obs.assist_time=now;
            dev_obs.passer=-1;
        }else if(dev_obs.held_side>=0&&side!=dev_obs.held_side){
            dev_add(owns,DEV_RECOVERY);dev_obs.passer=dev_obs.assister=-1;
        }
        dev_obs.holder=owns;dev_obs.held_side=side;dev_obs.challenge=-1;
    }
    if(b->ball.last_touch_time>dev_obs.touch_time){
        dev_obs.touch_time=b->ball.last_touch_time;
        struct entity *touch=find(g,b->ball.last_touch_entity_id);
        if(touch&&touch->header.type==ET_PLAYER&&dev_obs.shoot_side>=0&&
           touch->player.team_side!=dev_obs.shoot_side){
            if(entity_player_is_goalie(touch))dev_add(dev_id(touch),DEV_SAVE);
            dev_obs.shoot_side=-1;
        }
    }
    if(owns<0||entity_player_is_goalie(occupant)){dev_obs.challenge=-1;return;}
    if(dev_obs.challenge_player==owns&&dev_obs.challenge>=0){
        const struct entity *other=m.players[1-occupant->player.team_side][dev_obs.challenge];
        if(Vector2Distance(occupant->transform.position,dev_obs.challenge_origin)>34.f&&
            Vector2Distance(occupant->transform.position,other->transform.position)>47.f){
            dev_add(owns,DEV_DRIBBLE);dev_obs.challenge=-1;dev_obs.challenge_time=now+1.1;
        }else if(now>dev_obs.challenge_time)dev_obs.challenge=-1;
    }else if(now>=dev_obs.challenge_time&&Vector2LengthSqr(occupant->physics.velocity)>900){
        for(int i=1;i<slots();i++){
            const struct entity *other=m.players[1-occupant->player.team_side][i];
            if(Vector2DistanceSqr(occupant->transform.position,other->transform.position)>31*31)continue;
            dev_obs.challenge=i;dev_obs.challenge_player=owns;
            dev_obs.challenge_origin=occupant->transform.position;dev_obs.challenge_time=now+2.3;break;
        }
    }
}
static void dev_goal(int scorer,int own,double now){
    if(!dev_enabled||own)return;
    dev_add(scorer,DEV_GOAL);
    if(dev_obs.receiver==scorer&&dev_obs.assister>=0&&now-dev_obs.assist_time<9.)
        dev_add(dev_obs.assister,DEV_ASSIST);
}
static float dev_energy(int id){
    const struct dev_config *c=dev_enabled?dev_cfg(id):NULL;
    return c&&c->energy?c->energy*.01f:1.f;
}
v2 lab_match_skill_direction(struct game_state *g,entity_id_t entity,v2 dir,int shot){
    if(!dev_enabled||!active(g))return dir;
    const int id=dev_id(find(g,entity));
    const float value=shot?(lab_dev_attr(id,DA_ACCURACY,75)*.68f+lab_dev_attr(id,DA_FINISH,75)*.32f):lab_dev_attr(id,DA_PASS,75);
    const float severity=fmaxf(0,(86.f-value))*(shot?.0016f:.00135f);
    const unsigned key=(unsigned)(g->time*1333.f)*1664525u+(unsigned)id*1013904223u;
    return Vector2Rotate(dir,severity*((float)((key>>16)&65535u)/32767.5f-1.f));
}
