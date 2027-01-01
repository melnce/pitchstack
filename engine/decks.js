// Deck lists. cards: [id, copies]
export const DECKS = {
  rhinar_cb: {
    name: 'Rhinar (Classic Battles)', hero: 'rhinar', format: 'Classic Battles',
    weapons: ['bone_basher'], equipment: ['bone_vizier', 'blossom_of_spring', 'ironhide_gauntlet', 'ironhide_legs'],
    cards: [['chief_rukutan', 1], ['alpha_rampage_red', 1], ...['beast_mode_red', 'pack_hunt_red', 'bare_fangs_red', 'wild_ride_red', 'wrecking_ball_red', 'awakening_bellow_red', 'pack_call_yellow', 'smash_instinct_yellow', 'smash_with_big_tree_yellow', 'muscle_mutt_yellow', 'raging_onslaught_yellow', 'wounded_bull_yellow', 'barraging_beatdown_yellow', 'rally_the_rearguard_blue', 'wrecker_romp_blue', 'come_to_fight_blue', 'clearing_bellow_blue', 'dodge_blue', 'titanium_bauble_blue'].map((c) => [c, 2])],
  },
  dorinthea_cb: {
    name: 'Dorinthea (Classic Battles)', hero: 'dorinthea_quicksilver_prodigy', format: 'Classic Battles',
    weapons: ['dawnblade_resplendent'], equipment: ['ironrot_helm', 'blossom_of_spring', 'gallantry_gold', 'ironrot_legs'],
    cards: [['hala_goldenhelm', 1], ['glistening_steelblade_yellow', 1], ...['en_garde_red', 'second_swing_red', 'warriors_valor_red', 'sharpen_steel_red', 'run_through_yellow', 'thrust_red', 'in_the_swing_red', 'ironsong_response_red', 'driving_blade_yellow', 'slice_and_dice_yellow', 'on_a_knife_edge_yellow', 'out_for_blood_yellow', 'hit_and_run_blue', 'visit_the_blacksmith_blue', 'blade_flash_blue', 'toughen_up_blue', 'sigil_of_solace_blue', 'flock_of_the_feather_walkers_red', 'titanium_bauble_blue'].map((c) => [c, 2])],
  },
  // Official Silver Age preconstructed decks. Card pools and copies are from the product listings;
  // the 40 main-deck cards and the equipment out of each 55-card box are our pick.
  dorinthea_sa: {
    name: 'Dorinthea (Silver Age)', hero: 'dorinthea', format: 'Silver Age',
    weapons: ['dawnblade'], equipment: ['helm_of_unity', 'blossom_of_spring', 'gauntlets_of_unity', 'refraction_bolters'],
    cards: [...['agile_engagement_red', 'ironsong_response_red', 'lead_with_speed_red', 'oasis_respite_red', 'out_for_blood_red', 'overpower_red', 'puncture_red', 'sharpen_steel_red', 'stroke_of_foresight_red', 'warriors_valor_red', 'springboard_somersault_yellow', 'warriors_valor_yellow', 'goblet_of_bloodrun_wine_blue', 'hit_and_run_blue', 'ironsong_response_blue', 'nip_at_the_heels_blue', 'overpower_blue', 'trot_along_blue', 'warriors_valor_blue'].map((c) => [c, 2]), ...['run_through_yellow', 'energy_potion_blue'].map((c) => [c, 1])],
  },
  bravo_sa: {
    name: 'Bravo (Silver Age)', hero: 'bravo_flattering_showman', format: 'Silver Age',
    weapons: ['titans_fist'], equipment: ['blade_beckoner_helm', 'magmatic_carapace', 'blade_beckoner_gauntlets', 'basalt_boots', 'steelbraid_buckler'],
    cards: [...['boulder_drop_red', 'buckling_blow_red', 'cartilage_crush_red', 'chokeslam_red', 'crash_and_bash_red', 'debilitate_red', 'fault_line_red', 'pummel_red', 'staunch_response_red', 'zealous_belting_red', 'boulder_drop_blue', 'buckling_blow_blue', 'chokeslam_blue', 'clash_of_vigor_blue', 'debilitate_blue', 'disable_blue', 'edge_of_their_seats_blue', 'macho_grande_blue', 'the_suspense_is_killing_me_blue', 'thunder_quake_blue'].map((c) => [c, 2])],
  },
  kayo_sa: {
    name: 'Kayo (Silver Age)', hero: 'kayo', format: 'Silver Age',
    weapons: ['mandible_claw'], equipment: ['knucklehead', 'predatory_plating', 'blade_beckoner_gauntlets', 'beaten_trackers'],
    cards: [...['bare_fangs_red', 'buckwild_red', 'clash_of_agility_red', 'clash_of_might_red', 'high_pitched_howl_red', 'pulping_red', 'rough_up_red', 'savage_feast_red', 'strongest_survive_red', 'wild_ride_red', 'test_of_might_red', 'bare_fangs_yellow', 'wild_ride_yellow', 'agile_windup_blue', 'bear_hug_blue', 'buckwild_blue', 'reincarnate_blue', 'smash_instinct_blue', 'strongest_survive_blue', 'unexpected_backhand_blue'].map((c) => [c, 2])],
  },
  azalea_sa: {
    name: 'Azalea (Silver Age)', hero: 'azalea', format: 'Silver Age',
    weapons: ['death_dealer'], equipment: ['blade_beckoner_helm', 'blossom_of_spring', 'bulls_eye_bracers', 'boltn_boots', 'crows_nest'],
    cards: [...['boltn_shot_red', 'call_in_the_big_guns_red', 'drill_shot_red', 'infecting_shot_red', 'murkmire_grapnel_red', 'ravenous_rabble_red', 'read_the_glide_path_red', 'release_the_tension_red', 'ridge_rider_shot_red', 'searing_shot_red', 'take_aim_red', 'drop_the_anchor_red', 'dry_powder_shot_red', 'entangling_shot_red', 'lace_with_bloodrot_red', 'lace_with_frailty_red', 'lace_with_inertia_red', 'swift_shot_red', 'infecting_shot_yellow', 'spire_sniping_yellow'].map((c) => [c, 2])],
  },
  boltyn_sa: {
    name: 'Boltyn (Silver Age)', hero: 'boltyn', format: 'Silver Age',
    weapons: ['raydn_duskbane'], equipment: ['halo_of_illumination', 'garland_of_spring', 'gauntlets_of_unity', 'flat_trackers'],
    cards: [...['beaming_bravado_red', 'bolt_of_courage_red', 'courageous_steelhand_red', 'duty_bound_blitz_red', 'edict_of_steel_red', 'engulfing_light_red', 'illuminate_red', 'light_the_way_red', 'snatch_red', 'take_flight_red', 'banneret_of_salvation_yellow', 'beaming_bravado_yellow', 'bolt_of_courage_yellow', 'duty_bound_blitz_yellow', 'engulfing_light_yellow', 'light_the_way_yellow', 'roaring_beam_yellow', 'springboard_somersault_yellow', 'take_flight_yellow', 'v_of_the_vanguard_yellow'].map((c) => [c, 2])],
  },
  briar_sa: {
    name: 'Briar (Silver Age)', hero: 'briar', format: 'Silver Age',
    weapons: ['star_fall'], equipment: ['blade_beckoner_helm', 'blossom_of_spring', 'blade_beckoner_gauntlets', 'blade_beckoner_boots'],
    cards: [...['arcane_seeds_life_red', 'arcanic_shockwave_red', 'burn_up_shock_red', 'entwine_lightning_red', 'fry_red', 'jack_be_quick_red', 'lightning_press_red', 'lightning_surge_red', 'nimblism_red', 'path_of_same_ends_red', 'ravenous_rabble_red', 'rush_of_power_red', 'scar_for_a_scar_red', 'second_strike_red', 'sizzle_red', 'snatch_red', 'sprout_strength_red', 'static_shock_red', 'weave_lightning_red', 'nimblism_yellow'].map((c) => [c, 2])],
  },
  dash_sa: {
    name: 'Dash (Silver Age)', hero: 'dash', format: 'Silver Age',
    weapons: ['plasma_barrel_shot'], equipment: ['blade_beckoner_helm', 'blossom_of_spring', 'blade_beckoner_gauntlets', 'achilles_accelerator'], arena: ['hyper_driver_red'],
    cards: [...['boom_grenade_red', 'crankshaft_red', 'jump_start_red', 'out_pace_red', 'overblast_red', 're_charge_red', 'rev_up_red', 'throttle_red', 'under_loop_red', 'zero_to_sixty_red', 'zipper_hit_red', 'zero_to_sixty_yellow', 'zipper_hit_yellow', 'big_bertha_blue', 'crankshaft_blue', 'jump_start_blue', 'teklo_trebuchet_2000_blue', 'throttle_blue', 'zero_to_sixty_blue', 'zipper_hit_blue'].map((c) => [c, 2]), ...[].map((c) => [c, 1])],
  },
  fai_sa: {
    name: 'Fai (Silver Age)', hero: 'fai', format: 'Silver Age',
    weapons: ['searing_emberblade'], equipment: ['blade_beckoner_helm', 'double_cross_strap', 'tearing_shuko', 'pouncing_paws'], graveyard: ['phoenix_flame_red'],
    cards: [...['blaze_headlong_red', 'brand_with_cinderclaw_red', 'display_loyalty_red', 'enflame_the_firebrand_red', 'fire_tenet_strike_first_red', 'fire_that_burns_within_red', 'flamecall_awakening_red', 'hot_on_their_heels_red', 'lava_burst_red', 'mounting_anger_red', 'rise_from_the_ashes_red', 'rising_resentment_red', 'ronin_renegade_red', 'snatch_red', 'brand_with_cinderclaw_yellow', 'brand_with_cinderclaw_blue', 'cinderskin_devotion_blue', 'dragon_power_blue'].map((c) => [c, 2]), ...['phoenix_flame_red', 'art_of_the_dragon_fire_red', 'salt_the_wound_yellow', 'energy_potion_blue'].map((c) => [c, 1])],
  },
  blaze_sa: {
    name: 'Blaze (Silver Age)', hero: 'blaze_firemind', format: 'Silver Age',
    weapons: ['crucible_of_aetherweave'], equipment: ['talismanic_lens', 'spellfire_cloak', 'blade_beckoner_gauntlets', 'aetherstorm_wellingtons'],
    cards: [...['absorb_in_aether_red', 'aether_spindle_red', 'cindering_foresight_red', 'emeritus_scolding_red', 'snapback_red', 'turn_to_mindfire_red', 'voltic_bolt_red', 'whisper_of_the_oracle_red', 'cindering_foresight_yellow', 'emeritus_scolding_yellow', 'whisper_of_the_oracle_yellow', 'aether_quickening_blue', 'aether_spindle_blue', 'arcane_twining_blue', 'cindering_foresight_blue', 'emeritus_scolding_blue', 'open_the_flood_gates_blue', 'photon_splicing_blue', 'voltic_bolt_blue', 'whisper_of_the_oracle_blue'].map((c) => [c, 2]), ...[].map((c) => [c, 1])],
  },
};
