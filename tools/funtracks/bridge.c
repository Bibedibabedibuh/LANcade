/* One simulation, no menu or framebuffer. The browser owns projection and drawing.
 * The private pipe carries new resources, cameras and object transforms. */
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#else
#include <errno.h>
#include <unistd.h>
#endif
#include <stdlib.h>
#include <math.h>
#include "game/simulation/dynamic_world_object_pool.h"
#include <stdio.h>
#include <string.h>
#include <limits.h>
#include "game/simulation/car.h"
#include "game/data/global_data_links.h"
#include "game/simulation/car_simulation_runtime.h"
#include "game/application/race_participant.h"
#include "game/application/update_frame_and_race_timers.h"
#include "game/application/application_main_window.h"
#include "game/application/race_session.h"
#include "game/simulation/update_car_physics_state.h"
#include "game/simulation/update_car_track_collision_state.h"
#include "game/application/update_race_cars.h"
#include "game/application/update_script_player_animation.h"
#include "game/application/update_script_player_object_transforms.h"
#include "game/simulation/race_participant_vehicles.h"
#include "game/simulation/process_active_car_effect_set0.h"
#include "game/settings/settings_file.h"
#include "game/world/world.h"
#include "game/world/track_geometry_loading.h"
#include "game/application/world_asset_loading.h"
#include "game/application/race_session_loading.h"
#include "game/application/track_asset_names.h"
#include "game/simulation/animated_object.h"
#include "game/simulation/active_car_auxiliary_position.h"
#include "render/world/world_scene.h"
#include "render/ft_render_resources.h"

enum { SEATS=12, MAX_MESH=4096, MAX_PAGE=256, MAX_OBJECT=8192, WORDS=4194304 };
_Static_assert(sizeof(g_sim_saved_car_command_sets) == SEATS * sizeof(FtActiveCarSavedCommandSet),
               "Every driver needs a separate saved command set");
extern FtSimCar *g_car_state_base;
extern int32_t g_race_has_obstacles;
extern int32_t g_sim_active_car_count, g_race_participant_start_order[SEATS];
extern double g_race_elapsed_seconds, g_race_start_countdown_time;
#include "game/renderer/renderer_byte_lookup.h"
extern FtAnimatedObjectTransform *g_race_car_object_transforms;
static int humans,total;
static int driving_level[SEATS];
int lc_laps=3,lc_water_frame;
int lc_alpine;
static unsigned char keys[SEATS],draft[SEATS],applied[SEATS];
static int draft_enabled;
double lc_recharge=1.0;
static int expanded;
static FtRaceParticipant *field;
extern int32_t g_sim_track_segment_count;
// Bit 4 is reserved for the host. Eliminated drivers cannot make contact.
int lc_out(int seat){return seat>=0 && seat<total && (keys[seat]&16);}
int lc_active(void){return getenv("LANCADE_RACE")!=NULL;}

double lc_draft_force(int seat,double mass,int throttle){
    if(!draft_enabled||lc_out(seat)||!draft[seat])return 0;
    FtSimCar *car=&g_car_state_base[seat];
    if(throttle<=50||car->has_finished||car->gear<1||car->turbo_mode||car->turbo_request||
       car->is_airborne||car->is_recovering_fall||car->is_recovering_crash||
       car->is_recovering_drowned||car->speed_kmh<65||car->speed_kmh>=205)return 0;
    double factor=car->speed_kmh>185?(205-car->speed_kmh)/20:1;
    if(car->catch_up_bonus>0)factor/=1+car->catch_up_bonus*.09;
    applied[seat]=(unsigned char)(draft[seat]*factor);
    return mass*2.4*applied[seat]/100.0;
}
// Indexed by simulation seat, independent of start position and current rank.
int lc_driving_level(int seat,int fallback){
    if(seat<humans||seat>=total)return fallback;
    return driving_level[seat];
}
// Ease off gradually on fast sections. Leave starts and low-speed recovery
// alone. This is a pedal input, never a change to the car's engine or grip.
double lc_throttle(int seat,double speed,double command){
    if(seat<humans||seat>=total||command<=0)return command;
    int level=driving_level[seat];
    if(level==2)return command;
    double target=level==0?132.0:155.0;
    if(speed>=target)return 0;
    if(speed<=target-20)return command;
    return command*(target-speed)/20;
}
void lc_options(FtSettings *s){
    const char *args=getenv("LANCADE_RACE");
    int track,difficulty,obstacles;
    if(!args)return;
    if(sscanf(args,"%d,%d,%d,%d,%d",&humans,&total,&track,&difficulty,&obstacles)!=5 ||
       humans<1 || humans>total || total>SEATS || track<0 || track>6 || difficulty<0 || difficulty>2)_Exit(21);
    const char *levels=getenv("LANCADE_BOT_LEVELS");
    if(levels&&strlen(levels)!=(size_t)(total-humans))_Exit(29);
    for(int i=humans;i<total;i++){
        int level=levels?levels[i-humans]-'0':difficulty;
        if(level<0||level>2)_Exit(29);
        driving_level[i]=level;
    }
    const char *laps=getenv("LANCADE_LAPS");
    if(laps){
        if(strlen(laps)!=1||!strchr("0135",laps[0]))_Exit(24);
        // Zero means the host ends the session on the clock, never at the line.
        lc_laps=laps[0]=='0'?INT_MAX:laps[0]-'0';
    }
    draft_enabled=getenv("LANCADE_DRAFT")!=NULL;
    expanded=getenv("LANCADE_NITRO")!=NULL;
    lc_recharge=expanded?0.5:1.0;
#ifdef LC_CONTACT_TEST
    if(getenv("LC_REFERENCE_FRAMES"))s->sfx_volume=10;
#endif
    s->game_mode=1;
    s->network_mode=2;
    s->track_index=track;
    s->difficulty=difficulty;
    s->participant_count=total>8?8:total;
    s->has_obstacles=obstacles!=0;
    s->is_two_players=0;
    s->resolution=0;
    s->view_size_index=0;
    s->is_ghost_car_enabled=0;
}
void lc_assign(void *p){
    if(!humans)return;
    const char *models=getenv("LANCADE_MODELS");
    if(!models || strlen(models)!=(size_t)humans)_Exit(22);
    field=p;
    g_sim_active_car_count=total;
    int used[11]={0};
    for(int i=0;i<total;i++){
        int model=i<humans?models[i]-'A':i%11;
        if(model<0||model>10)_Exit(23);
        if(i>=humans)for(int j=0;j<11 && used[model];j++)model=(model+1)%11;
        used[model]=1;
        g_race_participant_start_order[i]=i;
        field[i]=(FtRaceParticipant){0};
        field[i].vehicle_id=model;
        field[i].control_type=i>=humans;
        field[i].gearbox=1;
        field[i].direction_change_threshold=30;
        sprintf(field[i].name,"P%d",i+1);
    }
}
int lc_button(int seat,int key){
    return seat>=0 && seat<humans && key>=0 && key<8 && (keys[seat] & (1<<key));
}
static void send_bytes(const void *src,unsigned size){
#ifdef _WIN32
    DWORD written=0;
    if(size&&(!WriteFile(GetStdHandle(STD_OUTPUT_HANDLE),src,size,&written,NULL)||written!=size))_Exit(24);
#else
    while(size){
        ssize_t n=write(STDOUT_FILENO,src,size);
        if(n<0&&errno==EINTR)continue;
        if(n<=0)_Exit(24);
        src=(const char *)src+n;
        size-=n;
    }
#endif
}
static void read_bytes(void *dest,unsigned size){
    while(size){
#ifdef _WIN32
        DWORD n;
        if(!ReadFile(GetStdHandle(STD_INPUT_HANDLE),dest,size,&n,NULL)||!n)_Exit(0);
#else
        ssize_t n=read(STDIN_FILENO,dest,size);
        if(n<0&&errno==EINTR)continue;
        if(n<=0)_Exit(0);
#endif
        dest=(char *)dest+n;
        size-=n;
    }
}

// Alpine supplies the road contacts in place of the loaded level's spatial
// queries. Keep the native bodies, drivetrain, controls and 72 Hz integrator
// alive for the entire race. Car contacts run in Alpine world space.
typedef struct {
    double keys,yaw,speed,road_yaw,charge,flags,x,y,z;
    FtCarBarrierSegment edges[5];
} AlpineInput;
static AlpineInput in[SEATS];
static double peak_hit[SEATS];
// Probe modes sent by alpine-contact.mjs: full, half, half after a wall.
enum { ALPINE_FULL=0, ALPINE_HALF=1, ALPINE_WALL=2 };
typedef struct {double heights[4],surface[4],probe_mode;} AlpineGround;
static AlpineGround ground[SEATS];
enum { ALPINE_PROBE=1, ALPINE_FRAME=2 };

// One batched query for the entire grid at the actual integration positions.
// The host owns the terrain triangles. No client can submit a contact.
void lc_alpine_probe(void){
    double query[1+4*SEATS]={ALPINE_PROBE};
    for(int i=0;i<total;i++){
        FtSimCar *c=&g_car_state_base[i];
        double *p=query+1+4*i;
        p[0]=c->position_x;p[1]=c->position_z;p[2]=c->heading_rad;p[3]=c->speed_kmh;
    }
    send_bytes(query,(1+4*total)*sizeof(double));
    read_bytes(ground,total*sizeof(*ground));
}
void lc_alpine_contacts(int i,double *heights){
    FtSimCar *c=&g_car_state_base[i];
    c->uses_close_probes=ground[i].probe_mode!=ALPINE_FULL;
    c->has_wall_contact=ground[i].probe_mode==ALPINE_WALL && c->nearby_border_edge_count>0;
    for(int j=0;j<4;j++){
        int surface=(int)ground[i].surface[j];
        if(surface<0||surface>=30)_Exit(28);
        c->wheel_surface_codes[j]=surface;
        heights[j]=-ground[i].heights[j];
    }
}
double lc_camera_heading(int i){return in[i].road_yaw+1.5707963267949;}
int lc_scripted_height(int i){return (int)in[i].flags & 5;}

static void alpine_loop(void){
    typedef struct {double dx,dz,yaw,speed,charge,boost,skid,rpm,yaw_rate,hit,pitch,roll,cam_x,cam_z,height,tilt,view,lift,airborne;} Output;
    struct {double kind; Output cars[SEATS];} out={ALPINE_FRAME};
    FtSimCarBody initial[SEATS];
    int scripted[SEATS]={0};
    memcpy(initial,g_car_motion_base,total*sizeof(*initial));
    lc_alpine=1;
    humans=total;
    for(int tick=0;;tick++){
        read_bytes(in,total*sizeof(AlpineInput));
        for(int i=0;i<total;i++){
            AlpineInput a=in[i];
            peak_hit[i]=0;
            FtSimCar *c=&g_car_state_base[i];
            FtSimCarBody *b=&g_car_motion_base[i];
            int flags=(int)a.flags;
            int count=flags>>16;
            if(count<0||count>5)_Exit(28);
            c->nearby_border_edge_count=count;
            memcpy(c->nearby_border_edges,a.edges,count*sizeof(*a.edges));
            field[i].control_type=0;
            keys[i]=(unsigned char)a.keys;
            if(flags&(1|4|16))keys[i]|=16;
            draft[i]=(unsigned char)(flags>>8);
            applied[i]=0;
            if(!tick||(flags&1)){
                *b=initial[i];
                b->drive_force=b->steering_rad=b->yaw_rate_rad=0;
                c->gear=1;
                c->forced_skid_frames=c->is_rear_skidding=c->is_front_skidding=0;
                c->turbo_mode=c->turbo_frames=c->previous_turbo_request=0;
                c->engine_overrev_frames=c->engine_overrev_bonus=0;
                c->pitch_rad=c->roll_rad=0;
                if(!tick){
                    FtSimCarCamera *cam=FT_SIM_CAR_CAMERA(i);
                    cam->yaw_rad=a.yaw;cam->rear_yaw_rad=a.yaw+3.1415926535898;
                    cam->distance=400;cam->height=a.y+400;
                    cam->terrain_height_offset=cam->pitch_tenth_deg=0;
                }
            }
            double u=cos(a.yaw),v=sin(a.yaw);
            if(!tick||(flags&3)||fabs(a.speed-b->forward_speed_mps*3.6)>.0001){
                b->forward_speed_mps=a.speed/3.6;
                b->velocity_x_mps=u*b->forward_speed_mps;
                b->velocity_z_mps=v*b->forward_speed_mps;
                b->lateral_speed_mps=b->yaw_rate_rad=0;
            }
            b->position_x_m=(c->position_x=a.x)/21.76;
            b->position_z_m=(c->position_z=a.z)/21.76;
            c->front_axle_x=a.x+u*c->front_axle_distance;c->front_axle_z=a.z+v*c->front_axle_distance;
            c->rear_axle_x=a.x-u*c->rear_axle_distance;c->rear_axle_z=a.z-v*c->rear_axle_distance;
            b->heading_rad=c->heading_rad=a.yaw;
            if(!tick || scripted[i] || lc_scripted_height(i)){
                c->position_y=a.y;
                c->ground_height=a.y-5.0;
                c->velocity_y=c->airborne_pitch_rate_rad=0;
                c->is_airborne=(flags&4)!=0;
                c->landing_frames=0;
            }
            scripted[i]=lc_scripted_height(i);
            ft_sim_update_car_pair_averages(i);
            c->race_time_s=tick*.028;
            c->speed_kmh=fabs(a.speed);
            c->turbo_charge=a.charge;
            if(flags&8)c->turbo_mode=c->turbo_frames=0;
        }
        // Continue both native clocks from the green frame, including the
        // occasional extra half-step and extra 36 Hz control update.
        g_application_clock_milliseconds+=28;
        g_app_simulation_frame_delta=ft_app_compute_frame_delta();
        ft_app_update_race_cars(g_app_simulation_frame_delta);
        for(int i=0;i<total;i++){
            g_app_active_race_participant_index=i;
            ft_sim_update_car_camera();
            ft_sim_process_active_car_effect_set0();
        }
        g_race_simulation_step_accumulator+=g_app_simulation_frame_delta;
        while(g_race_simulation_step_accumulator>1.0){
            for(int i=0;i<total;i++){
                g_app_active_race_participant_index=i;
                ft_app_update_active_participant_controls();
            }
            g_race_simulation_step_accumulator-=1.0;
        }
        for(int i=0;i<total;i++){
            FtSimCar *c=&g_car_state_base[i];
            FtSimCarBody *b=&g_car_motion_base[i];
            FtSimCarCamera *cam=FT_SIM_CAR_CAMERA(i);
            int rear=keys[i]&128;
            out.cars[i]=(Output){c->position_x-in[i].x,c->position_z-in[i].z,c->heading_rad,b->forward_speed_mps*3.6,
                c->turbo_charge,c->turbo_mode,c->is_front_skidding||c->is_rear_skidding,(int)c->engine_rpm_percent*2,
                b->yaw_rate_rad,peak_hit[i],c->pitch_rad,c->roll_rad,
                (rear?cam->rear_view_x:cam->chase_x)-c->position_x,(rear?cam->rear_view_z:cam->chase_z)-c->position_z,
                cam->height+cam->extra_height,cam->pitch_tenth_deg+cam->base_pitch_tenth_deg,
                rear?cam->rear_yaw_tenth_deg:cam->yaw_tenth_deg,
                scripted[i]?0:fmax(0,c->position_y-c->ground_height-5.0),!scripted[i]&&c->is_airborne};
            b->impact_speed=0;
        }
        send_bytes(&out,sizeof(double)+total*sizeof(Output));
    }
}
static const int *meshes[MAX_MESH];
static const unsigned char *sets[MAX_MESH],*pages[MAX_PAGE];
static int mesh_count,page_count,asset[WORDS],used_words;
static int *reserve_words(int n){
    if(n<0||n>WORDS-used_words)_Exit(25);
    used_words+=n;
    return asset+used_words-n;
}
static int blend[MAX_PAGE];
// Mesh commands refer to 64 KiB-aligned page addresses. Reserve address
// space for those references only. The client owns the baked RGBA pixels.
void lc_texture_slots(void){
    static unsigned char slots[32*65536];
    static const int first[]={0,17,29,24,25,26,27,28,30};
    unsigned char *base=(unsigned char *)(((uintptr_t)slots+65535)&~(uintptr_t)65535);
    for(int i=0;i<9;i++)g_race_level_texture_addresses[i]=base+first[i]*65536;
    g_race_level_texture_size=17*65536;
    ft_render_resource_declare(FT_RENDER_RESOURCE_TEXTURE_PAGES,base,31*65536,FT_RENDER_OWNER_PERMANENT,0);
}
static int page_index(const unsigned char *set,unsigned int offset,int mode){
    if(!set)return -1;
    const unsigned char *page=(const unsigned char *)(((uintptr_t)set+offset)&~(uintptr_t)65535);
    for(int j=0;j<page_count;j++)if(pages[j]==page&&blend[j]==mode)return j;
    if(page_count>=MAX_PAGE||ft_render_resource_find(FT_RENDER_RESOURCE_TEXTURE_PAGES,page,65536,NULL)<0)return -1;
    pages[page_count]=page;
    blend[page_count]=mode;
    return page_count++;
}
// Mesh records contain packed commands of variable length. Never transmit native
// addresses. Convert page offsets into dense texture-array layers.
static int mesh_index(const FtSpatialObject *o){
    const int *m=(const int *)o->mesh_04;
    const unsigned char *set=NULL;
    if(o->user_08<1000u){
        unsigned char **res=(unsigned char **)g_world_dword_pool1000[o->user_08];
        if(res)set=res[-5];
    }
    for(int j=0;j<mesh_count;j++)if(meshes[j]==m&&sets[j]==set)return j;
    size_t off;
    int resource=ft_render_resource_find(FT_RENDER_RESOURCE_MESHES,m,8,&off);
    if(resource<0||mesh_count>=MAX_MESH)return -1;
    size_t available=(ft_render_resource_size(resource)-off)/4;
    if(m[0]<0||m[0]>65535||m[1]<0||m[1]>65535||2+3*m[0]>available)return -1;
    static const int size[]={0,3,3,0,0,0,0,9,9,0,0,4,4,6,0,5,5,11,11,11,5,11,11,11};
    int pos=2+3*m[0],start=used_words;
    int *out=reserve_words(pos+1);
    memcpy(out+1,m,pos*4);
    for(int i=0;i<m[1];i++){
        if(pos>=available)goto invalid;
        unsigned code=m[pos]&255;
        if(code>=24||!size[code]||pos+size[code]>available)goto invalid;
        int *face=reserve_words(size[code]);
        memcpy(face,m+pos,size[code]*4);
        if(size[code]==11)face[10]=page_index(set,(unsigned int)face[10],(code-17)%4);
        if(code==7||code==8)face[6]=page_index(set,(unsigned int)face[6],code==7?2:3);
        pos+=size[code];
    }
    out[0]=pos;
    meshes[mesh_count]=m;
    sets[mesh_count]=set;
    return mesh_count++;
invalid:
    used_words=start;
    return -1;
}
static unsigned char impact[SEATS],explosions[SEATS];
void lc_explosion(int i){
    if(i>=0&&i<total)explosions[i]++;
}
void lc_impact(int i){
    if(i<0||i>=total)return;
    if(lc_alpine){
        peak_hit[i]=fmax(peak_hit[i],g_car_motion_base[i].impact_speed);
    }else impact[i]=1;
}
// The harvester in the first course has only scenery faces (79/80).
// The other moving hazards use the original 300-series contact surfaces.
extern int32_t g_app_selected_track_index;
int lc_harvester_contact(int seat){
    if(!field||!g_race_has_obstacles||g_app_selected_track_index!=0||lc_out(seat))return 0;
    FtSimCar *car=&g_car_state_base[seat];
    if(car->has_finished||car->is_recovering_fall||car->is_recovering_crash||
       car->is_recovering_drowned||car->is_just_recovered)return 0;
    for(int i=0;i<g_sim_level_placements->count;i++){
        if(g_sim_level_placements->records[i].kind!=300)continue;
        const FtAnimatedObjectTransform *t=&g_sim_level_object_transforms[i];
        if(!t->movement_mode||!t->spatial_object)continue;
        const int *m=(const int *)t->spatial_object->mesh_04;
        if(!m||m[0]!=81||m[1]!=118)continue;
        double dx=car->position_x-t->position_x,dz=car->position_z-t->position_z;
        double dy=car->position_y-t->position_y;
        if(dy < -53||dy>68||fabs(dx)>115||fabs(dz)>115)continue;
        // The cutter is modelled at 20 degrees in mesh space.
        double a=(200+t->angle_y)*0.00174532925199433;
        double side=dx*cos(a)+dz*sin(a),along=dz*cos(a)-dx*sin(a);
        if(fabs(side)<78 && fabs(along)<75)return 1;
    }
    return 0;
}

static int poses[MAX_OBJECT][8];
enum { EVENTS=24, EXTRA=200+EVENTS };
static int sounds[EVENTS][8],serial,tick;
// Observe before attenuation. Each client listens from its followed car,
// including spectators. Expire one-shots after four network frames.
void lc_sound(int bank,int group,int sample,int loops,int level,int rate,float x,float z){
    if(!field||loops||level<=0||bank<0||bank>1||group<0||group>4||sample<0||sample>15)return;
    const int id=bank?80+g_app_selected_track_index*16+sample:group*16+sample;
    int *e=sounds[serial%EVENTS];
    e[0]=-802;e[1]=(int)x;e[2]=id;e[3]=(int)z;e[4]=level;e[5]=rate;e[6]=++serial;e[7]=tick;
}
static int uv_pair(int u,int v){return ((u>>8)&511)|(((v>>8)&511)<<9);}
// Dynamic meshes reuse the same storage for consecutive animation frames.
// Send the active atlas rectangle and scale, never cache a pointer as a frame.
static void dynamic_pose(int index,int slot){
    int *v=poses[index];
    memset(v,0,8*sizeof(int));
    v[0]=-1;
    int type=g_dynamic_world_objects[slot].type;
    if(!type)return;
    const FtAnimatedObjectTransform *t=&g_sim_dynamic_world_owner_slots[slot];
    if(!t->movement_mode||!t->spatial_object)return;
    const FtSpatialObject *o=t->spatial_object;
    const int *m=(const int *)o->mesh_04;
    if(!m)return;
    v[1]=o->coord_0c;v[2]=o->coord_10;v[3]=o->coord_14;
    if(type==11){
        // Recovery stars orbit the owner's origin. The native sprite's
        // single vertex travels from 250 to 50 units along its local X.
        v[0]=-302;v[4]=o->angle_x;v[5]=o->angle_y;v[6]=o->angle_z;
        v[7]=m[2];
    }else if(type==1||type==4||type==9){
        if(o->user_08>=1000u)return;
        unsigned char **res=(unsigned char **)g_world_dword_pool1000[o->user_08];
        if(!res)return;
        const int *f=m+2+3*m[0];
        if(type==9){
            if(m[0]!=4||m[1]!=2||(f[0]&255)!=19)return;
            int layer=page_index(res[-5],(unsigned)f[10],4);
            if(layer<0)return;
            v[0]=-512-layer;
            v[4]=uv_pair(f[4],f[7]);v[5]=uv_pair(f[8],f[5]);
            v[6]=(m[2]&65535)|((unsigned)m[4]<<16);
            v[7]=(m[5]&65535)|((unsigned)m[7]<<16);
        }else{
            if(m[0]!=1||m[1]!=1||((f[0]&255)!=7&&(f[0]&255)!=8))return;
            int layer=page_index(res[-5],(unsigned)f[6],(f[0]&255)==7?2:3);
            if(layer<0)return;
            v[0]=-2-layer;
            v[4]=uv_pair(f[2],f[3]);v[5]=uv_pair(f[4],f[5]);
            v[6]=f[7];v[7]=f[8];
        }
    }else if(type==5&&m[0]==3&&m[1]==2){
        v[0]=-300;v[4]=o->angle_x;v[5]=o->angle_y;v[6]=o->angle_z;
        v[7]=m[15]&255;
    }else if(type==2||type==8){
        v[0]=-301;v[7]=type;
    }else if(type==6){
        v[0]=mesh_index(o);v[7]=301;
        v[4]=o->angle_x;v[5]=o->angle_y;v[6]=o->angle_z;
    }
}
static void pose(int id,const FtAnimatedObjectTransform *t){
    const FtSpatialObject *o=t?t->spatial_object:NULL;
    int *v=poses[id];
    v[0]=o?mesh_index(o):-1;
    if(!o)return;
    v[1]=o->coord_0c;v[2]=o->coord_10;v[3]=o->coord_14;
    v[4]=o->angle_x;v[5]=o->angle_y;v[6]=o->angle_z;v[7]=o->object_tag;
}
#ifdef LC_CONTACT_TEST
long lc_capture=-1;
static void reference_frame(double delta){
    extern void ft_original_render_race_frame(double);
    extern int32_t ft_gfx_present_frame(void);
    static long step=-1;
    const char *list=getenv("LC_REFERENCE_FRAMES");
    if(!list||total!=1||(int)g_race_start_countdown_time>=0)return;
    ++step;
    ft_original_render_race_frame(delta);
    while(*list){
        char *end;
        long target=strtol(list,&end,10);
        if(end==list)break;
        if(target==step){
            extern long ft_harness_peek_clock_ms(void);
            const char *path=getenv("LC_REFERENCE_TIMES");
            FILE *times=path?fopen(path,"a"):NULL;
            if(times){
                fprintf(times,"%ld %ld\n",step,ft_harness_peek_clock_ms());
                fclose(times);
            }
            lc_capture=step;
            ft_gfx_present_frame();
            lc_capture=-1;
            break;
        }
        list=end+(*end==',');
    }
}
#endif
void lc_render(double delta){
    // Let the same native countdown establish the integrator phase on all
    // tracks. The host draws Alpine's own starting grid during this time.
    if(getenv("LANCADE_ALPINE") && g_race_start_countdown_time>=0)return;
#ifdef LC_CONTACT_TEST
    reference_frame(delta);
#endif
    (void)delta;
    if(!field||g_sim_active_car_count!=total)_Exit(26);
    const int count=g_sim_level_placements->count;
    if(count<1||count+EXTRA+total*6>MAX_OBJECT)_Exit(27);
    int prev=page_count;
    used_words=0;
    int status[2+SEATS*7]={0};
    float cameras[SEATS][8]={0};
    status[0]=(int)(g_race_elapsed_seconds*1000);
    status[1]=(int)g_race_start_countdown_time;
    for(int i=0;i<total;i++){
        FtSimCar *car=&g_car_state_base[i];
        int *values=status+2+i*7;
        values[0]=car->laps_completed;
        values[1]=car->has_finished?car->finish_position:0;
        values[2]=(int)(car->race_time_s*1000+0.5);
        values[3]=(int)car->speed_kmh;
        values[4]=car->race_position;
        values[5]=car->turbo_mode | ((int)car->turbo_charge*256) | (applied[i]<<16);
        applied[i]=0;
        values[6]=field[i].vehicle_id;
        const FtSimCarCamera *cam=FT_SIM_CAR_CAMERA(i);
        int rear=(keys[i]&128)!=0;
        float *c=cameras[i];
        c[0]=(float)(rear?cam->rear_view_x:cam->chase_x);
        c[1]=(float)(cam->extra_height+cam->height);
        c[2]=(float)(rear?cam->rear_view_z:cam->chase_z);
        c[3]=(float)(cam->pitch_tenth_deg+cam->base_pitch_tenth_deg+cam->recovery_tilt_tenth_deg);
        c[4]=(float)(rear?cam->rear_yaw_tenth_deg:cam->yaw_tenth_deg);
        c[5]=(float)cam->projection_scale_x;
        c[6]=(float)cam->projection_scale_y;
        c[7]=(float)cam->depth_bias;
        pose(i*5,&g_car_world_object_base[i]);
        // The scene object stops moving during recovery. Positional sound,
        // lights and the minimap still follow the simulation's listener.
        if(!g_car_world_object_base[i].movement_mode){
            poses[i*5][1]=(int)car->position_x;
            poses[i*5][2]=(int)car->position_y;
            poses[i*5][3]=(int)car->position_z;
        }
        // Car placements use the otherwise unused object tag for visual effects.
        // Never feed these flags back into controls or the result calculation.
        int flags=(car->is_airborne?1:0) | (car->is_front_skidding||car->is_rear_skidding?2:0)
            | (keys[i]&8?4:0) | (car->turbo_mode?8:0) | (impact[i]?16:0)
            | (car->is_recovering_drowned?32:0) | (car->is_full_throttle?64:0)
            | (car->is_recovering_crash||car->is_recovering_fall?128:0);
        poses[i*5][7]=flags | ((car->wheel_surface_codes[0]&255)<<8)
            | ((values[3]&1023)<<16) | (field[i].vehicle_id<<26);
        impact[i]=0;
        pose(total*5+count+EXTRA+i,&g_race_car_object_transforms[i]);
        for(int w=0;w<4;w++)pose(i*5+w+1,&g_race_car_wheel_transforms[i*4+w]);
        // Second wheel tag carries validated progress in thousandths of a lap.
        // Behind the start line the segment index can already be near 100%.
        int segment=abs(car->track_segment),length=g_sim_track_segment_count;
        int progress=(length>0 && segment<length)?segment*1000/length:0;
        if(progress>car->lap_quarter*250+260)progress=0;
        poses[i*5+2][7]=progress;
        poses[i*5+4][7]=status[1];
        // Per-seat weather audio. Moosebit uses a signed segment, Gold Rush
        // also includes the corresponding branches (absolute segment).
        int weather_zone=(g_app_selected_track_index==0&&car->track_segment>45&&car->track_segment<120)
            ||(g_app_selected_track_index==1&&segment>0&&segment<30);
        poses[i*5+3][7]=(g_car_world_object_base[i].movement_mode==0) | (car->is_flattened?2:0) | (weather_zone?4:0);
        // First wheel tag is visual metadata. Match update_car_looping_sound_voices.c.
        int response=(int)car->engine_rpm_percent*2;
        poses[i*5+1][7]=(response<1?1:response>199?199:response) |
            ((int)explosions[i]<<8);
    }
    for(int i=0;i<count;i++){
        FtSimPlacement *p=&g_sim_level_placements->records[i];
        int k=p->kind;
        int off=!g_race_has_obstacles&&((k>=300&&k<350)||(k>=150&&k<200)||k==357||((k==350||k==351)&&g_sim_level_pos_entries[i]!=-1));
        // Audio and smoke emitter locators are not visible scenery.
        if(k>=400&&k<500){
            int *sound=poses[total*5+i];
            const FtAnimatedObjectTransform *t=&g_sim_level_object_transforms[i];
            int muted=!g_race_has_obstacles&&((g_app_selected_track_index==1&&k==406)||g_sim_level_pos_entries[i]!=-1);
            sound[0]=muted?-1:-801;sound[1]=t->position_x;sound[2]=80+g_app_selected_track_index*16+k-400;
            sound[3]=t->position_z;
            continue;
        }
        if((k==350||k==351)&&g_sim_level_pos_entries[i]!=-1)off=1;
        pose(total*5+i,off?NULL:&g_sim_level_object_transforms[i]);
        poses[total*5+i][7]=k==250?k+((lc_water_frame&16383)<<10):k;
    }
    for(int i=0;i<200;i++)dynamic_pose(total*5+count+i,i);
    for(int i=0;i<EVENTS;i++){
        int *v=poses[total*5+count+200+i];
        if(sounds[i][0]&&tick-sounds[i][7]<4)memcpy(v,sounds[i],sizeof(poses[0]));
        else{memset(v,0,sizeof(poses[0]));v[0]=-1;}
    }
    tick++;
    int objects=count+EXTRA+total*6;
    // Send the two road centre lines only with the initial scene.
    static int mapped,route[1500][4];
    static int edges[1500][6];
    int bytes=0;
    // Alpine builds its own road. Send the native contact offsets in place
    // of the donor route, in the order used by ft_sim_update_car_race_state.
    int alpine=getenv("LANCADE_ALPINE")!=NULL;
    double probes[SEATS][8];
    if(alpine){
        for(int i=0;i<total;i++)for(int j=0;j<4;j++){
            probes[i][2*j]=g_car_state_base[i].body_corner_x[j];
            probes[i][2*j+1]=g_car_state_base[i].body_corner_z[j];
        }
        bytes=total*sizeof(probes[0]);
    }else if(!mapped && g_track_segment_node_lists && g_sim_track_segment_count<=1500){
        mapped=1;
        for(int i=0;i<g_sim_track_segment_count;i++){
            FtTrackNodeEntry *list=g_track_segment_node_lists[i];
            for(int j=0;list && j<2 && list[j];j++){
                const FtTrackRoadNode *node=(const FtTrackRoadNode *)list[j];
                if(node->node_kind!=FT_TRACK_NODE_ROAD)continue;
                route[i][j*2]=(node->edge_a_x+node->edge_b_x)/2;
                route[i][j*2+1]=(node->edge_a_z+node->edge_b_z)/2;
                if(expanded && j==0){
                    int *v=edges[i];
                    v[0]=node->edge_a_x;v[1]=-node->edge_a_y;v[2]=node->edge_a_z;
                    v[3]=node->edge_b_x;v[4]=-node->edge_b_y;v[5]=node->edge_b_z;
                }
            }
        }
        bytes=g_sim_track_segment_count*sizeof(route[0]);
    }
    int extra=!alpine && expanded && bytes?g_sim_track_segment_count*sizeof(edges[0]):0;
    int header[]={bytes+extra+sizeof(status)+sizeof(cameras)+(page_count-prev)*4+used_words*4+objects*32,page_count-prev,used_words,objects};
    send_bytes(header,sizeof(header));
    send_bytes(status,sizeof(status));
    send_bytes(cameras,sizeof(cameras));
    for(int j=prev;j<page_count;j++){
        unsigned int id=(unsigned int)((pages[j]-g_race_level_texture_addresses[0])/65536)*8u+blend[j];
        send_bytes(&id,4);
    }
    send_bytes(asset,used_words*4);
    send_bytes(poses,objects*32);
    if(alpine){
        send_bytes(probes,bytes);
        alpine_loop();
    }
    if(bytes)send_bytes(route,bytes);
    if(extra)send_bytes(edges,extra);
    read_bytes(keys,SEATS);
    if(draft_enabled)read_bytes(draft,SEATS);
    if(expanded){
        unsigned char refill[SEATS];
        read_bytes(refill,SEATS);
        for(int i=0;i<total;i++)if(refill[i] && !lc_out(i)){
            FtSimCar *car=&g_car_state_base[i];
            if(!car->turbo_mode)car->turbo_charge=fmin(100.0,car->turbo_charge+refill[i]);
        }
    }
    for(int i=0;i<humans;i++)if(keys[i]&32)field[i].control_type=1;
#ifdef LC_CONTACT_TEST
    // Test build only. Move all three reference points together, then let
    // the regular spatial queries, effects, and recovery run unmodified.
    if(total==1 && keys[11]==0xAC){
        FtSimCar *c=g_car_state_base;
        short xyz[3];
        memcpy(xyz,keys+1,sizeof(xyz));
        double dx=xyz[0]-c->position_x,dz=xyz[2]-c->position_z;
        c->front_axle_x+=dx;c->front_axle_z+=dz;
        c->rear_axle_x+=dx;c->rear_axle_z+=dz;
        c->position_x=xyz[0];c->position_y=xyz[1];c->position_z=xyz[2];
        g_car_motion_base[0].position_x_m=xyz[0]*.04596;
        g_car_motion_base[0].position_z_m=xyz[2]*.04596;
        c->ground_height=-c->position_y;
    }
#endif
}
