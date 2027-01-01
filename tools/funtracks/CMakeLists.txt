cmake_minimum_required(VERSION 3.28)
project(LANcadeFunTracks LANGUAGES C CXX)
set(FT_SOURCE "${CMAKE_CURRENT_LIST_DIR}/../../Privatarchiv/Quellen/FUNTRACKS-SRC" CACHE PATH "Local fun-tracks-recomp checkout")
add_subdirectory("${FT_SOURCE}" engine EXCLUDE_FROM_ALL)

# Only the development build observes the transition to the results screen.
# Keep the checkout and its regular build targets unchanged.
set_property(SOURCE "${FT_SOURCE}/game/application/race_presentation.c"
    TARGET_DIRECTORY fun_tracks_recomp APPEND PROPERTY COMPILE_DEFINITIONS
    ft_app_render_race_frame=ft_original_render_race_frame)
target_sources(fun_tracks_recomp PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/results.c")
add_custom_target(funtracks_dev ALL DEPENDS fun_tracks_recomp)
option(LC_CONTACT_TEST "Enable isolated single-car contact fixtures (never package)" OFF)
include(adapter.cmake)
if(ANDROID)
    # This subprocess runs without a Java activity. SDL must use POSIX files
    # directly, including when probing for optional, absent files.
    get_target_property(sdl_dir SDL3-static SOURCE_DIR)
    set_property(SOURCE "${sdl_dir}/src/filesystem/posix/SDL_sysfsops.c"
        "${sdl_dir}/src/events/SDL_events.c"
        "${sdl_dir}/src/render/SDL_render.c"
        "${sdl_dir}/src/io/SDL_iostream.c" TARGET_DIRECTORY SDL3-static
        APPEND PROPERTY COMPILE_OPTIONS "-include" "${CMAKE_CURRENT_SOURCE_DIR}/worker_io.h")
endif()
if(LC_CONTACT_TEST)
    file(REAL_PATH "${CMAKE_CURRENT_SOURCE_DIR}/../../out/funtracks/build" runtime_dir)
    if(CMAKE_BINARY_DIR STREQUAL runtime_dir)
        message(FATAL_ERROR "Use a separate output directory for contact tests")
    endif()
    set_property(SOURCE "${CMAKE_CURRENT_SOURCE_DIR}/bridge.c" TARGET_DIRECTORY fun_tracks_recomp
        APPEND PROPERTY COMPILE_DEFINITIONS LC_CONTACT_TEST)
endif()
