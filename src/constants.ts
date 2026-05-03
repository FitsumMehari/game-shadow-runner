export const PLAYER_R = 0.45;
export const MOVE_SPEED = 12;
export const CRATE_PUSH = 28;
export const LAMP_ROT_SPEED = 1.35;
/** Damage per second while fully exposed in the beam */
export const LIGHT_DAMAGE_PER_S = 22;
/** Cone-side safety margin (dot product) */
export const CONE_EPS = 0.02;
/** Goal zone radius */
export const GOAL_R = 2.4;

/** “Umbral” stalker — only slides toward you while you’re in shadow (not in the beam) */
export const STALKER_R = 0.42;
export const STALKER_SPEED = 6.2;
export const STALKER_IDLE_DRIFT = 0.35;
/** Hunt when instantaneous beam exposure is below this */
export const STALKER_HUNT_BELOW = 0.38;
/** Damage per second while stalker overlaps player */
export const STALKER_CONTACT_DPS = 35;
