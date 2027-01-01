# Apply narrowly scoped hooks to generated build copies, never the source checkout.
function(adapt target file)
    set(original "${FT_SOURCE}/${file}")
    set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${original}")
    file(READ "${original}" src)
    set(i 2)
    while(i LESS ARGC)
        set(from "${ARGV${i}}")
        math(EXPR i "${i}+1")
        set(to "${ARGV${i}}")
        math(EXPR i "${i}+1")
        string(FIND "${src}" "${from}" found)
        if(found LESS 0)
            message(FATAL_ERROR "Upstream hook missing in ${file}: ${from}")
        endif()
        string(REPLACE "${from}" "${to}" src "${src}")
    endwhile()
    if(file MATCHES "\\.h$")
        file(CONFIGURE OUTPUT "${CMAKE_CURRENT_BINARY_DIR}/expanded/${file}" CONTENT "@src@" @ONLY)
        return()
    endif()
    set_source_files_properties("${original}" TARGET_DIRECTORY ${target} PROPERTIES HEADER_FILE_ONLY TRUE)
    get_filename_component(name "${file}" NAME)
    set(copy "${CMAKE_CURRENT_BINARY_DIR}/lc_${name}")
    file(CONFIGURE OUTPUT "${copy}" CONTENT "@src@" @ONLY)
    target_sources(${target} PRIVATE "${copy}")
endfunction()
adapt(fun_tracks_recomp game/simulation/update_active_car_sound_and_particle_effects.c
    "*field += *(const double *)(const void *)(((uint8_t *)&g_sim_car_effect_rate_by_model[0])"
    "extern double lc_recharge; *field += lc_recharge * *(const double *)(const void *)(((uint8_t *)&g_sim_car_effect_rate_by_model[0])")

target_sources(fun_tracks_recomp PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/bridge.c")
# Both track-segment paths and the clock use the requested finish lap.
# Keep the original three-entry lap history bounded. LANcade stores all splits.
adapt(fun_tracks_recomp game/simulation/update_car_race_state.c
    # Alpine supplies terrain samples only. Rejoin the original reduction,
    # surface lookup, grip, grade and suspension limits for every half-step.
    "slot_reset_value = -1;"
    "extern int lc_alpine; if(lc_alpine){
        extern void lc_alpine_contacts(int,double *);
        lc_alpine_contacts(car_index,vector_values);
        memset(contact_copies,0,sizeof(contact_copies));
        for(int w=0;w<4;w++)contact_copies[w].surface_code=FT_CAR_STATE_MOTION_RACE_CAR_AT_OFFSET(car_offset)->wheel_surface_codes[w];
        projection_slot=vector_values;
        local_2c=4;
        goto bloc15_reduction_loop;
    }
    slot_reset_value = -1;"
    "after_field_554_transition:" "after_field_554_transition: {extern int lc_alpine; if(lc_alpine)return;}"
    "if (contact_flag_1c <= 0)" "extern int lc_harvester_contact(int); if(!contact_flag_1c && lc_harvester_contact(car_index))contact_flag_1c=1; if (contact_flag_1c <= 0)"
    "->laps_completed++;" "->laps_completed++; extern int lc_laps;"
    "->laps_completed >= 3" "->laps_completed >= lc_laps"
    "->laps_completed != 3" "->laps_completed != lc_laps")
adapt(fun_tracks_recomp game/simulation/change_car_mesh_for_state.c
    "car->laps_completed++;" "car->laps_completed++; extern int lc_laps;"
    "car->laps_completed >= 3" "car->laps_completed >= lc_laps")
adapt(fun_tracks_recomp game/application/update_race_participant_rankings.c
    "void ft_app_update_eligible_car_race_times(void)" "extern int lc_laps; void ft_app_update_eligible_car_race_times(void)"
    ".laps_completed < 3" ".laps_completed < lc_laps")
# The private worker never paints a native HUD, loading screen or texture.
# Keep the normal entry points for the local reference renderer.
adapt(fun_tracks_recomp game/application/race_loading.c
    "void ft_app_update_loading_progress(int32_t scale)\n{"
    "void ft_app_update_loading_progress(int32_t scale)\n{ extern int lc_active(void); if(lc_active())return;"
    "    sprintf(\n        path,\n        FT_LEVEL_COL_FORMAT,"
    "    extern int lc_active(void);
    if(lc_active()){
        FT_LEVEL_COLOR_FILE_BUFFER=ft_platform_allocate_named_memory_arena_block(FT_MAIN_MEMORY_ARENA,776);
        memset(FT_LEVEL_COLOR_FILE_BUFFER,0,776);
        FT_RENDERER_STATE=FT_RENDER_DATA=FT_LEVEL_SHADOW_DATA=FT_COLOR_LOOKUP_TABLE;
        goto lc_objects;
    }
    sprintf(\n        path,\n        FT_LEVEL_COL_FORMAT,"
    "ft_app_update_loading_progress(5);" "lc_objects: ft_app_update_loading_progress(5);"
    "if (ft_race_load_profile()->loads_interface)" "extern int lc_active(void); if (!lc_active() && ft_race_load_profile()->loads_interface)"
    "FT_RACE_PARTICIPANT_STORAGE_SIZE = 836" "FT_RACE_PARTICIPANT_STORAGE_SIZE = 12 * 76"
    "FT_RACE_PARTICIPANT_RECORDS + 176" "FT_RACE_PARTICIPANT_RECORDS + sizeof(FT_RACE_PARTICIPANT_RECORDS)"
    "if (ft_race_load_profile()->configure_settings != NULL) {"
    "extern int lc_active(void); if(lc_active()){g_settings_race=g_settings_menu;}else if (ft_race_load_profile()->configure_settings != NULL) {"
    "initial_count = FT_ACTIVE_CAR_COUNT;" "extern int lc_active(void); initial_count = lc_active() ? 0 : FT_ACTIVE_CAR_COUNT;"
    "replacement_index = 5;" "replacement_index = 5; if(lc_active())goto assigned_by_lancade;"
    "    participant_index = 0;\n    if (FT_ACTIVE_CAR_COUNT > participant_index) {\n        car_offset = 0;"
    "assigned_by_lancade: participant_index = 0;\n    if (FT_ACTIVE_CAR_COUNT > participant_index) {\n        car_offset = 0;"
    "switch ((uint32_t)g_settings_race.game_mode)"
    "extern void lc_options(FtSettings *); lc_options(&g_settings_race); switch ((uint32_t)g_settings_race.game_mode)"
    "ft_race_view_director_reset();" "extern void lc_assign(void *); lc_assign((void *)g_race_participant_base); ft_race_view_director_reset();")
adapt(fun_tracks_recomp game/application/process_race_frame_input_and_state.c
    "static uint32_t race_key_state(int key)\n{"
    "extern int lc_button(int,int); extern int lc_active(void);\nstatic uint32_t race_key_state(int key)\n{\n    if(lc_active())return lc_button(g_app_active_race_participant_index,key);"
    "static int32_t race_key_amount(int key)\n{"
    "static int32_t race_key_amount(int key)\n{\n    if(lc_active())return lc_button(g_app_active_race_participant_index,key)*100;")
# Keep vehicle physics shared. Only change the AI's steering corrections,
# target speed and willingness to accelerate into a bend. The normal grip and recovery rules still apply.
adapt(fun_tracks_recomp game/simulation/update_car_track_interaction.c
    "g_settings_race.difficulty" "lc_driving_level(input_index,g_settings_race.difficulty)"
    "void ft_sim_update_car_track_interaction(char car_index)"
    "extern int lc_driving_level(int,int); void ft_sim_update_car_track_interaction(char car_index)"
    "base_control /= weight * 0.4 + 1.0;"
    "const int skill = FT_TRACK_INTERACTION_MODE; base_control /= weight * (skill==0 ? 0.60 : skill==2 ? 0.34 : 0.4) + 1.0;"
    "target_value = control_work->top_speed_factor * 60.0 + 120.0;"
    "target_value = control_work->top_speed_factor * 60.0 + (skill==0 ? 102.0 : skill==2 ? 130.0 : 120.0);"
    "scaled_control = control_value * 1.5;"
    "extern double lc_throttle(int,double,double); control_value=lc_throttle(input_index,car->speed_kmh,control_value); scaled_control = control_value * 1.5;")
# Add a bounded acceleration before the normal traction limit. Use the same
# dynamics path for human and computer drivers.
adapt(fun_tracks_recomp game/simulation/integrate_active_car_dynamics.c
    "work_value = work_value * ((double)adjusted_command * 0.01);"
    "extern double lc_draft_force(int,double,int); work_value += lc_draft_force(g_app_active_race_participant_index,FT_SIM_ACTIVE_CAR_BODY->mass_kg,adjusted_command); work_value = work_value * ((double)adjusted_command * 0.01);")
# Observe impacts before the simulation clears its transient contact flags.
adapt(fun_tracks_recomp game/application/update_race_cars.c
    "void ft_app_update_race_cars(double delta)" "extern int lc_alpine; void ft_app_update_race_cars(double delta)"
    "while (g_race_car_update_accumulator > 0.5) {"
    "while (g_race_car_update_accumulator > 0.5) { if(lc_alpine){extern void lc_alpine_probe(void);lc_alpine_probe();}"
    "ft_app_emit_car_recovery_sound_and_particles(car_index);"
    "extern int lc_scripted_height(int); if(!lc_alpine||!lc_scripted_height(car_index))ft_app_emit_car_recovery_sound_and_particles(car_index);"
    "ft_app_update_race_participant_rankings();" "if(!lc_alpine)ft_app_update_race_participant_rankings();"
    "if (fabs(car->position_x - other_car->position_x) < 25.0" "if (!lc_alpine && fabs(car->position_x - other_car->position_x) < 25.0"
    # Only the source of the edges changes. Keep the original wheel-contact
    # gate, impulse, impact threshold and clearing of the per-step flag.
    "if (car->has_wall_contact == 1) {"
    "if (car->has_wall_contact == 1) { if(lc_alpine)transient_value=car->nearby_border_edge_count; else"
    "if (fabs(CAR_AT(car_offset)->position_x -" "extern int lc_out(int); if (!lc_out(car_index) && !lc_out(other_index) && fabs(CAR_AT(car_offset)->position_x -"
    "body->impact_speed = 0.0;" "extern void lc_impact(int); if(lc_alpine||body->impact_speed > 5.0)lc_impact(car_index); body->impact_speed = 0.0;")
# Keep the vertical integrator, including touchdown and rebound. Alpine's
# drop zones and recovery are handled by the host, not donor level events.
adapt(fun_tracks_recomp game/application/emit_car_recovery_sound_and_particles.c
    "->landing_frames = 1;" "->landing_frames = 1; extern int lc_alpine; if(lc_alpine)goto cleanup;")
# Use the pass tangent instead of the donor level's cross-section. There
# are no authored camera height hints on the procedural course.
adapt(fun_tracks_recomp game/simulation/update_car_physics_state.c
    "if (car->track_segment_kind != 3)" "extern int lc_alpine; extern double lc_camera_heading(int); if(lc_alpine)value=lc_camera_heading(g_app_active_race_participant_index); else if (car->track_segment_kind != 3)"
    "table_value = (int32_t)g_world_object_component_table" "table_value = lc_alpine ? 0 : (int32_t)g_world_object_component_table")
adapt(fun_tracks_recomp game/simulation/update_collision_object.c
    "if (fabs(((FtSimCar *)(FT_UPDATE_COLLISION_OBJECT_CARS + car_offset))->position_y -"
    "extern int lc_out(int); if (!lc_out(car_index) && fabs(((FtSimCar *)(FT_UPDATE_COLLISION_OBJECT_CARS + car_offset))->position_y -")
adapt(fun_tracks_recomp game/simulation/emit_car_impact_sound_and_particles.c
    "int32_t volume;" "extern void lc_impact(int); lc_impact(car_a); lc_impact(car_b); int32_t volume;")
# Match the explosion cue itself. Recovery type 3 explodes, type 7 splashes.
adapt(fun_tracks_recomp game/simulation/dynamic_world_simulation.c
    "ft_app_apply_nested_allocation_record_frame_deltas();" "extern int lc_water_frame; ++lc_water_frame; ft_app_apply_nested_allocation_record_frame_deltas();")
adapt(fun_tracks_recomp game/audio/positional_sound.c
    "double delta_x;" "extern void lc_sound(int,int,int,int,int,int,float,float); lc_sound(bank_index,block_index,resource_index,loop_count,level,playback_rate_hz,position_x,position_z); double delta_x;")
adapt(fun_tracks_recomp game/simulation/update_super_plot_object.c
    "ft_sound_start_positional_sound(0, 2, 4, 0, 57344, FT_SOUND_RATE_HZ, 0,"
    "extern void lc_explosion(int); lc_explosion(car_index); ft_sound_start_positional_sound(0, 2, 4, 0, 57344, FT_SOUND_RATE_HZ, 0,")
if(LC_CONTACT_TEST)
    # Batch disk syncs for the offline effects recording, retaining the PCM clock.
    adapt(ft_platform platform/ft_audio.c
        "SDL_FlushIO(s_virtual_record);" "if ((s_virtual_written_frames / frame_count) % 80 == 0) SDL_FlushIO(s_virtual_record);")
    adapt(ft_harness tests/harness/ft_harness.c
        "FtHarnessRaceState state;" "extern long lc_capture; if(getenv(\"LANCADE_RACE\")){if(lc_capture>=0)write_bmp(pixels,pitch,width,height);return;}\n    FtHarnessRaceState state;"
        "snprintf(name, sizeof(name), \"frame_%06ld.bmp\", s_frame);" "extern long lc_capture; snprintf(name, sizeof(name), \"frame_%06ld.bmp\", lc_capture>=0?lc_capture:s_frame);")
else()
    adapt(ft_harness tests/harness/ft_harness.c
        "FtHarnessRaceState state;" "if(getenv(\"LANCADE_RACE\"))return;\n    FtHarnessRaceState state;")
endif()
adapt(ft_platform platform/ft_window.c
    "SDL_ShowWindow(s_window);" "if(SDL_getenv(\"LANCADE_RACE\"))return; SDL_ShowWindow(s_window);")
# The on-disk settings format stays untouched. Extra seats are expanded after
# loading. Resize the per-seat working storage, never the eleven-model tables.
target_include_directories(fun_tracks_recomp BEFORE PRIVATE "${CMAKE_CURRENT_BINARY_DIR}/expanded")
foreach(ext h c)
    adapt(fun_tracks_recomp game/data/unresolved_absolute_tables.${ext}
        "g_sim_car_wheel_meshes[66560]" "g_sim_car_wheel_meshes[12*4*2080]"
        "g_sim_car_special_bounds[1600]" "g_sim_car_special_bounds[12*200]"
        "g_sim_car_shadow_bounds[960]" "g_sim_car_shadow_bounds[12*120]"
        "g_race_is_best_time_recorded[8]" "g_race_is_best_time_recorded[12]")
    adapt(fun_tracks_recomp game/data/global_data_links.${ext}
        # Commands are indexed by driver, not by the eleven vehicle models.
        "g_sim_saved_car_command_sets[176]" "g_sim_saved_car_command_sets[12*16]"
        "g_race_finish_banner_timers[11]" "g_race_finish_banner_timers[12]"
        "g_race_track_scores[8]" "g_race_track_scores[12]")
    adapt(fun_tracks_recomp game/simulation/car_simulation_runtime.${ext}
        "g_sim_car_mesh_buffers[22000]" "g_sim_car_mesh_buffers[12*2000]")
endforeach()
adapt(fun_tracks_recomp game/application/race_session.h
    "key_stack[8]" "key_stack[12]" "index_stack[8]" "index_stack[12]" "group_value_stack[8]" "group_value_stack[12]")
adapt(fun_tracks_recomp game/application/session_asset_loading.c
    "FtTextureLoadWorkspace workspace;"
    "extern int lc_active(void); extern void lc_texture_slots(void);
    if(lc_active()){lc_texture_slots();return;}
    FtTextureLoadWorkspace workspace;")
adapt(fun_tracks_recomp game/application/race_render_and_audio_setup.c
    "engine_info = ft_file_load_file_into_tracked_allocation(sound_path);"
    "extern int lc_active(void); if(!lc_active()){
    engine_info = ft_file_load_file_into_tracked_allocation(sound_path);"
    "ft_platform_release_tracked_allocation(0, engine_info);" "ft_platform_release_tracked_allocation(0, engine_info);}")
adapt(fun_tracks_recomp game/simulation/race_world_initialization.c
    "if (g_race_network_mode != 2) {\n        ft_render_configure_software_render_target"
    "extern int lc_active(void); if (!lc_active() && g_race_network_mode != 2) {\n        ft_render_configure_software_render_target"
    "g_sim_car_name_sprites[8]" "g_sim_car_name_sprites[12]")
adapt(fun_tracks_recomp game/application/game_lifecycle_graphics.h
    "g_race_participant_start_order[8]" "g_race_participant_start_order[12]")
adapt(fun_tracks_recomp game/application/game_lifecycle_graphics.c
    "file_handle = ft_fs_open_read(\"LEVELS\\\\JAPAN\\\\JAPAN.COL\");"
    "extern int lc_active(void); if(!lc_active()){file_handle = ft_fs_open_read(\"LEVELS\\\\JAPAN\\\\JAPAN.COL\");"
    "ft_fs_close(file_handle);\n\n    g_frame_buffer =" "ft_fs_close(file_handle);}\n\n    g_frame_buffer ="
    "ft_app_load_system_graphics_and_fonts();" "if(!lc_active()){ft_app_load_system_graphics_and_fonts();"
    "make_preparing_3d_label();" "make_preparing_3d_label();}"
    "ft_render_upload_graphics_palette(g_app_system_color_data + 8);" "if(!lc_active())ft_render_upload_graphics_palette(g_app_system_color_data + 8);"
    "g_race_participant_start_order[8]" "g_race_participant_start_order[12]"
    "ft_app_finalize_game_initialization();" "ft_app_finalize_game_initialization(); extern int lc_active(void); if(lc_active()){g_game_lifecycle_state=0;g_game_race_loading_step=1;}"
    "if (g_game_paused == 0)\n                ft_gfx_present_frame();" "extern int lc_active(void); if (!lc_active() && g_game_paused == 0) ft_gfx_present_frame();")
