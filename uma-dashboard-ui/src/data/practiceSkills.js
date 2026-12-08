/* Common-rarity skills from the Discord bot (UmaDnDBot/utils/skill/presets/*.py) that can trigger on the practice track
   (Turf, Mile 1,600 m, Pre-Race path) and whose effects the practice engine can reproduce faithfully.
   Generated from the bot's catalog; ids, names, costs, cooldowns, triggers and effects are unchanged. Skills that need
   target-distance checks, debuffs on rivals, self stamina loss or lane resolution are left out. */

export const PRACTICE_SKILLS = [
  {
    "id": "acc_005",
    "name": "Groundwork",
    "icon": "acceleration",
    "cooldown": 10,
    "cost": 30,
    "trigger": {
      "phase_min": 1,
      "phase_max": 1,
      "skill_use_count_min": 2
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 2
      }
    ]
  },
  {
    "id": "acc_012",
    "name": "Straightaway Spurt",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "End",
      "lastspurt": true,
      "path_type": 1
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 1
      },
      {
        "type": "add_dkh",
        "value": 1,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "acc_013",
    "name": "Early Lead",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Front",
      "phase_min": 1,
      "phase_max": 1
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 2
      }
    ]
  },
  {
    "id": "acc_016",
    "name": "Updrafters",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "distance_type": "Mile",
      "phase_min": 3,
      "phase_max": 4,
      "position_group": "back"
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 2
      }
    ]
  },
  {
    "id": "acc_017",
    "name": "Head-On",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Pace",
      "phase_min": 3,
      "phase_max": 4,
      "position_group": "front"
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 1
      },
      {
        "type": "add_dkh",
        "value": 1
      }
    ]
  },
  {
    "id": "acc_018",
    "name": "Slick Surge",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Late",
      "phase_min": 3,
      "phase_max": 4,
      "not_front": true
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 2
      }
    ]
  },
  {
    "id": "acc_019",
    "name": "Final Push",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Front",
      "last_corner": true
    },
    "effects": [
      {
        "type": "add_dkh",
        "value": 2,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "acc_020",
    "name": "Highlander",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "path_type": 3
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 2
      }
    ]
  },
  {
    "id": "acc_021",
    "name": "Sharp Steps",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "End",
      "phase_min": 3,
      "phase_max": 4,
      "position_group": "back",
      "used_rush": false
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 2
      }
    ]
  },
  {
    "id": "acc_025",
    "name": "Straight Descent",
    "icon": "acceleration",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Pace",
      "path_type": 4
    },
    "effects": [
      {
        "type": "modify_current_speed",
        "value": 1
      },
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 30,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "rec_010",
    "name": "Corner Recovery",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 50,
    "trigger": {
      "path_type": 2
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "rec_011",
    "name": "Straightaway Recovery",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 50,
    "trigger": {
      "path_type": 1
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "rec_013",
    "name": "Hydrate",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 40,
    "trigger": {
      "style": "Pace",
      "phase_min": 2,
      "phase_max": 3
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "rec_014",
    "name": "After-School Stroll",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 40,
    "trigger": {
      "style": "End",
      "path_type": 4
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "rec_015",
    "name": "Moxie",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 40,
    "trigger": {
      "style": "Front",
      "path_type": 3
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "rec_016",
    "name": "A Small Breather",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 40,
    "trigger": {
      "style": "Late",
      "phase_min": 2,
      "phase_max": 3
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "rec_017",
    "name": "Stamina to Spare",
    "icon": "stamina",
    "cooldown": 8,
    "cost": 40,
    "trigger": {
      "style": "Pace",
      "phase_min": 2,
      "phase_max": 2
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1.5
      }
    ]
  },
  {
    "id": "vel_015",
    "name": "Uma Stan",
    "icon": "velocity",
    "cooldown": 20,
    "cost": 50,
    "trigger": {
      "nearby_uma_count": 2
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 4,
        "duration": "this_roll"
      },
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 20,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_016",
    "name": "Homestretch Haste",
    "icon": "velocity",
    "cooldown": 20,
    "cost": 60,
    "trigger": {
      "lastspurt": true
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 6,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_023",
    "name": "Corner Adept",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "path_type": 2
    },
    "effects": [
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 20,
        "duration": "this_roll"
      },
      {
        "type": "cap_floor",
        "value": 3,
        "duration": "this_roll",
        "condition": {
          "phase_min": 4,
          "phase_max": 4
        }
      },
      {
        "type": "add_race_velocity_bonus",
        "value": 3,
        "condition": {
          "phase_min": 1,
          "phase_max": 3
        }
      }
    ]
  },
  {
    "id": "vel_024",
    "name": "Straightaway Adept",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "path_type": 1
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 3,
        "duration": "this_roll",
        "condition": {
          "phase_min": 4,
          "phase_max": 4
        }
      },
      {
        "type": "add_race_velocity_bonus",
        "value": 3,
        "condition": {
          "phase_min": 1,
          "phase_max": 3
        }
      },
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 20,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_027",
    "name": "Playtime's Over!",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 40,
    "trigger": {
      "position_group": "front",
      "front_blocked": true
    },
    "effects": [
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 20,
        "duration": "this_roll"
      },
      {
        "type": "reduce_block_penalty",
        "value": 1,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_029",
    "name": "Masterful Gambit",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "End",
      "lastspurt": true,
      "position_group": "back"
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 7,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_030",
    "name": "Prepared to Pass",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Pace",
      "last_corner": true,
      "position_group": "front"
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 4,
        "duration": "this_roll"
      },
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 30,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_032",
    "name": "Fast-Paced",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Front",
      "phase_min": 2,
      "phase_max": 3
    },
    "effects": [
      {
        "type": "add_race_velocity_bonus",
        "value": 4
      },
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 20,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_033",
    "name": "On the Attack",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Pace",
      "phase_min": 2,
      "phase_max": 3
    },
    "effects": [
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 20,
        "duration": "this_roll"
      },
      {
        "type": "add_race_velocity_bonus",
        "value": 4
      }
    ]
  },
  {
    "id": "vel_034",
    "name": "1,500,000 CC",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 50,
    "trigger": {
      "style": "Late",
      "path_type": 3
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 6,
        "duration": "this_roll"
      }
    ]
  },
  {
    "id": "vel_035",
    "name": "Early Start",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "End",
      "phase_min": 2,
      "phase_max": 3,
      "position_group": "back"
    },
    "effects": [
      {
        "type": "add_race_velocity_bonus",
        "value": 4
      },
      {
        "type": "modify_speed_cap",
        "value": 2
      }
    ]
  },
  {
    "id": "vel_036",
    "name": "Fearless",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Late",
      "phase_min": 3,
      "phase_max": 4,
      "position_group": "middle"
    },
    "effects": [
      {
        "type": "cap_floor",
        "value": 5,
        "duration": "this_roll"
      },
      {
        "type": "modify_current_speed",
        "value": 0.5
      }
    ]
  },
  {
    "id": "vel_045",
    "name": "Tail Held High",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "phase_min": 2,
      "phase_max": 3,
      "skill_use_count_min": 2
    },
    "effects": [
      {
        "type": "add_race_velocity_bonus",
        "value": 6
      }
    ]
  },
  {
    "id": "vel_046",
    "name": "Position Pilfer",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "style": "Late",
      "phase_min": 2,
      "phase_max": 3,
      "position_group": "middle"
    },
    "effects": [
      {
        "type": "modify_velocity",
        "mode": "flat_total",
        "value": 10,
        "duration": "this_roll"
      },
      {
        "type": "add_race_velocity_bonus",
        "value": 6
      }
    ]
  },
  {
    "id": "vel_047",
    "name": "Shrewd Step",
    "icon": "Acceleration",
    "cooldown": 16,
    "cost": 60,
    "trigger": {
      "style": "Pace"
    },
    "effects": [
      {
        "type": "add_dkh",
        "value": 1,
        "duration": "this_roll"
      },
      {
        "type": "add_race_velocity_bonus",
        "value": 5,
        "condition": {
          "phase_min": 1,
          "phase_max": 3
        }
      },
      {
        "type": "cap_floor",
        "value": 5,
        "duration": "this_roll",
        "condition": {
          "phase_min": 4,
          "phase_max": 4
        }
      }
    ]
  },
  {
    "id": "vel_048",
    "name": "Leader's Pride",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 50,
    "trigger": {
      "style": "Front",
      "phase_min": 1,
      "phase_max": 2
    },
    "effects": [
      {
        "type": "add_race_velocity_bonus",
        "value": 6
      }
    ]
  },
  {
    "id": "vel_050",
    "name": "High Speed",
    "icon": "velocity",
    "cooldown": 8,
    "cost": 60,
    "trigger": {
      "phase_min": 3,
      "phase_max": 4
    },
    "effects": [
      {
        "type": "recover_stamina",
        "value": 1
      },
      {
        "type": "add_race_velocity_bonus",
        "value": 4,
        "condition": {
          "phase_min": 3,
          "phase_max": 3
        }
      },
      {
        "type": "cap_floor",
        "value": 4,
        "duration": "this_roll",
        "condition": {
          "phase_min": 4,
          "phase_max": 4
        }
      }
    ]
  }
];
