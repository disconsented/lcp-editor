/**
 * Option lists for the feature sub-forms. Each list says where it comes from;
 * every picker that uses one also takes typed values.
 */

/** schemas/enums/activation_type.schema.json */
export const ACTIVATIONS = [
	'Quick',
	'Full',
	'Free',
	'Reaction',
	'Protocol',
	'Quick Tech',
	'Full Tech',
	'Invade',
	'Move',
	'Passive',
	'Other',
	'None',
	'Free Action',
	'Downtime',
	'Jockey'
];

/** schemas/enums/frequency.schema.json, widened by patch() to any N/period. */
export const FREQUENCIES = [
	'unlimited',
	'1/round',
	'1/turn',
	'1/scene',
	'1/encounter',
	'1/mission',
	'2/round',
	'2/scene'
];

/** schemas/enums/durationV3.schema.json plus Comp/Con's EffectDuration.ts values. */
export const DURATIONS = [
	'end_turn_self',
	'end_turn_target',
	'start_turn_self',
	'start_turn_target',
	'next_turn_start_self',
	'next_turn_end_self',
	'next_turn_start_target',
	'next_turn_end_target',
	...[1, 2, 3].flatMap((n) => [`round_start_${n}`, `round_end_${n}`])
];

export const DAMAGE_TYPES = ['Kinetic', 'Energy', 'Explosive', 'Heat', 'Burn', 'Variable'];
export const RANGE_TYPES = ['Range', 'Threat', 'Thrown', 'Line', 'Cone', 'Blast', 'Burst'];
export const WEAPON_SIZES = ['Auxiliary', 'Main', 'Heavy', 'Superheavy'];
export const WEAPON_TYPES = ['Rifle', 'Cannon', 'Launcher', 'CQB', 'Nexus', 'Melee'];
/** schemas/enums/system_type.schema.json */
export const SYSTEM_TYPES = [
	'System',
	'AI',
	'Shield',
	'Deployable',
	'Drone',
	'Tech',
	'FlightSystem'
];

/** IStatusEffectData, IOtherEffectData and friends in schemas/common/interfaces.schema.json. */
export const TARGETS = ['self', 'ally', 'enemy'];
export const SAVES = ['hull', 'agi', 'sys', 'eng', 'grit'];
export const RESIST_TYPES = ['kinetic', 'energy', 'explosive', 'heat', 'burn', 'aoe', 'all'];
export const OTHER_TYPES = ['overshield', 'hp', 'repair', 'cover'];
export const ATTACK_KINDS = ['melee', 'ranged', 'tech'];

/**
 * Bonus IDs. NPC stats first (Comp/Con's v2compat.ts maps these), then the
 * rest of Comp/Con's src/classes/components/feature/bonus/bonus_dictionary.ts.
 */
export const BONUS_IDS = [
	'hp',
	'armor',
	'evasion',
	'edef',
	'heatcap',
	'speed',
	'sensor',
	'save',
	'size',
	'activations',
	'structure',
	'stress',
	'hull',
	'agility',
	'systems',
	'engineering',
	'attack',
	'tech_attack',
	'accuracy',
	'damage',
	'range',
	'grapple',
	'ram',
	'immunity',
	'resistance',
	'repcap',
	'hp_per_player',
	'activations_pct',
	'threat',
	'thrown',
	'knockback',
	'melee',
	'min_range',
	'min_damage',
	'boost',
	'extra_action',
	'check',
	'hull_check',
	'hull_save',
	'agility_check',
	'agility_save',
	'systems_check',
	'systems_save',
	'engineering_check',
	'engineering_save',
	'sizes',
	'add_weapon_type',
	'set_weapon_type',
	'deployable_hp',
	'deployable_size',
	'deployable_armor',
	'deployable_evasion',
	'deployable_edef',
	'deployable_speed',
	'deployable_save',
	'deployable_sensor_range',
	'deployable_tech_attack',
	'deployable_heatcap',
	'deployable_charges',
	'deploy_count',
	'drone_hp',
	'drone_size',
	'drone_armor',
	'drone_evasion',
	'drone_edef',
	'drone_speed',
	'drone_save',
	'drone_sensor_range',
	'drone_tech_attack',
	'drone_heatcap',
	'drone_charges'
];

/** Synergy locations used in lancer-data, most used first. */
export const SYNERGY_LOCATIONS = [
	'weapon',
	'attack',
	'ram',
	'boost',
	'grapple',
	'brace',
	'tech_attack',
	'stabilize',
	'heat',
	'overwatch',
	'improvised_attack',
	'system',
	'mount',
	'eject',
	'stats',
	'rest',
	'lock_on',
	'overcharge',
	'move'
];

/** Deployable `type` values used in lancer-data. */
export const DEPLOYABLE_TYPES = [
	'Drone',
	'Mine',
	'Deployable',
	'Object',
	'Rocket',
	'Decoy',
	'Bomb'
];

/** Reads a field that may be one object or a list, as a list. */
export function asList<T = Record<string, unknown>>(value: unknown): T[] {
	if (Array.isArray(value)) return value as T[];
	return value && typeof value === 'object' ? [value as T] : [];
}

/** An empty list is written as a missing field. */
export const orNone = <T>(list: T[]): T[] | undefined => (list.length ? list : undefined);

type Rec = Record<string, unknown>;

/** The item each "+ add" button makes. */
export const NEW_ITEM = {
	damage: (): Rec => ({ type: 'Kinetic', val: 1 }),
	bonus_damage: (): Rec => ({ type: 'Kinetic', val: 1 }),
	range: (): Rec => ({ type: 'Range', val: 5 }),
	add_status: (): Rec => ({ id: '', target: 'enemy' }),
	add_resist: (): Rec => ({ resistance: 'kinetic', target: 'self' }),
	add_special: (): Rec => ({ attribute: '', target: 'enemy' }),
	add_other: (): Rec => ({ type: 'overshield', val: 2, target: 'self' }),
	actions: (): Rec => ({ name: 'New action', activation: 'Quick', detail: '' }),
	bonuses: (): Rec => ({ id: 'hp', val: 1 }),
	active_effects: (): Rec => ({ name: 'New effect', detail: '' }),
	deployables: (): Rec => ({ name: 'New drone', type: 'Drone', detail: '', size: 0.5, hp: 5 }),
	synergies: (): Rec => ({ locations: ['weapon'], detail: '' })
};
