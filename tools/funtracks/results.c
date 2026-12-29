/* Local diagnostics only. No account data, network endpoint or changes to race state. */
#include <stdio.h>
#include <stdlib.h>
#include "game/simulation/car.h"
#include "game/players/race_humans.h"
#include "game/application/menu_demo.h"

extern void ft_original_render_race_frame(double delta);
extern void lc_render(double delta);
extern int lc_active(void);
extern FtSimCar *g_car_state_base;
extern int32_t g_sim_active_car_count, g_app_selected_track_index;
extern int32_t g_race_game_mode, g_race_network_mode, g_race_results_screen_step;

void ft_app_render_race_frame(double delta)
{
    static int recorded;
    if (lc_active()) { lc_render(delta); return; }
    ft_original_render_race_frame(delta);
    if (g_race_results_screen_step == 0) {
        recorded = 0;
        return;
    }
    if (recorded || g_race_game_mode != 1 || ft_menu_demo_is_running() ||
        g_race_network_mode != 2 || !g_car_state_base || g_sim_active_car_count < 1 ||
        g_sim_active_car_count > 6) return;

    // The scoreboard can open while other cars are still driving.
    for (int i = 0; i < g_sim_active_car_count; ++i) {
        const FtSimCar *car = &g_car_state_base[i];
        if (!car->has_finished || car->laps_completed != 3 || car->finish_position < 1) return;
    }
    recorded = 1;
    const char *enabled = getenv("LANCADE_FUNTRACKS_REPORT");
    if (!enabled || enabled[0] != '1' || enabled[1]) return;

    FILE *out = fopen("lancade-races.ndjson", "a");
    if (!out) return;
    fprintf(out, "{\"version\":1,\"track\":%d,\"localPlayers\":%d,\"cars\":[",
            g_app_selected_track_index, ft_race_human_count());
    for (int i = 0; i < g_sim_active_car_count; ++i) {
        const FtSimCar *car = &g_car_state_base[i];
        fprintf(out, "%s{\"slot\":%d,\"laps\":%d,\"place\":%d,\"ms\":%.0f}",
                i ? "," : "", i, car->laps_completed, car->finish_position,
                car->race_time_s * 1000.0);
    }
    fputs("]}\n", out);
    fclose(out);
}
