/**
 * Tooltip text for options whose effect is not clear from the name. Sources:
 * Comp/Con src/i18n/locales/en.json (bonuses, enums.effectDuration),
 * Comp/Con NpcFeature.ts and NpcClass.ts (flags), and the Lancer core rules.
 */
export type Hints = Record<string, string>;

const COMPCON_ENCOUNTER =
	'Comp/Con has no text for this value and shows "the end of the Encounter".';

export const ACTIVATION_HINTS: Hints = {
	Quick: 'Uses one of the two actions in a turn.',
	Full: 'Uses both actions in a turn.',
	Free: 'Uses no action.',
	'Free Action': 'Same as Free. Kept for older packs.',
	Reaction: 'Used when the trigger occurs, also outside the turn.',
	Protocol: 'Free, but only at the start of the turn, before other actions.',
	'Quick Tech': 'A quick action that counts as a tech action.',
	'Full Tech': 'A full action that counts as a tech action.',
	Invade: 'A quick tech attack against E-Defense. A hit deals 2 heat and applies the effect.',
	Move: 'Uses the standard move.',
	Passive: 'Always active. Uses no action.',
	Jockey: 'Used by a pilot who jockeys a mech.',
	Downtime: 'Used between missions, not in combat.',
	Other: 'The detail text says how to use it.',
	None: 'Shows no activation.'
};

export const FREQUENCY_HINTS: Hints = {
	unlimited: 'No limit. The same as no frequency.'
};

export const DURATION_HINTS: Hints = {
	start_turn_self: 'Ends at the start of your turn.',
	start_turn_target: "Ends at the start of the target's turn.",
	end_turn_self: 'Ends at the end of your turn.',
	end_turn_target: "Ends at the end of the target's turn.",
	next_turn_start_self: 'Ends at the start of your next turn.',
	next_turn_end_self: 'Ends at the end of your next turn.',
	next_turn_start_target: "Ends at the start of the target's next turn.",
	next_turn_end_target: "Ends at the end of the target's next turn.",
	...Object.fromEntries(
		[1, 2, 3].flatMap((n) => [
			[`round_start_${n}`, `Ends at the start of round ${n}. ${COMPCON_ENCOUNTER}`],
			[`round_end_${n}`, `Ends at the end of round ${n}. ${COMPCON_ENCOUNTER}`]
		])
	)
};

export const DAMAGE_HINTS: Hints = {
	Burn: 'Deals damage again at the end of each turn until the target passes an Engineering check.',
	Variable: 'The user picks the damage type.'
};

export const RANGE_HINTS: Hints = {
	Range: 'Targets in a line of sight up to this distance.',
	Threat: 'Melee reach. Also the distance for overwatch.',
	Thrown: 'A melee weapon thrown up to this distance.',
	Line: 'Area: a straight line this long from the user.',
	Cone: 'Area: a cone this long from the user, as wide as it is long at the end.',
	Blast: 'Area: a circle with this radius around a point in range.',
	Burst: 'Area: a circle with this radius around the user.'
};

export const SYSTEM_TYPE_HINTS: Hints = {
	AI: 'Counts against the AI limit.',
	FlightSystem: 'Lets the mech fly.'
};

export const ATTACK_HINTS: Hints = {
	melee: 'Only melee attacks.',
	ranged: 'Only ranged attacks.',
	tech: 'Only tech attacks.'
};

export const RESIST_HINTS: Hints = {
	aoe: 'Area attacks: line, cone, blast and burst.',
	all: 'All damage types.'
};

export const OTHER_HINTS: Hints = {
	overshield: 'Gives overshield. Overshield takes damage first and does not stack.',
	hp: 'Restores HP.',
	repair: 'Gives or restores repairs.',
	cover: 'Gives cover.'
};

export const SAVE_HINTS: Hints = {
	grit: 'Pilot grit, used in place of a mech skill.'
};

export const FEATURE_TYPE_HINTS: Hints = {
	trait: 'A passive rule with no action.',
	system: 'Equipment. Comp/Con shows it green when it has actions or deployables.',
	weapon: 'An attack with damage, range and attack bonus per tier.',
	tech: 'A tech action with attack bonus per tier.',
	reaction: 'Used when the trigger occurs.'
};

export const FLAG_HINTS: Hints = {
	pilot: 'The pilot uses it, not the mech.',
	mech: 'The mech uses it, also when it comes from pilot gear.',
	hide_active: 'Comp/Con treats it as passive in encounters. It still shows in the stat block.',
	deprecated: 'Comp/Con removes it from the class or template feature lists. Old NPCs keep it.',
	build_feature:
		'Used when you build the NPC, not in play. Comp/Con treats it as passive in encounters.'
};

export const SYNERGY_HINTS: Hints = {
	weapon: 'Shown on weapon cards.',
	attack: 'Shown when the user makes any attack.',
	ram: 'Shown with the Ram action.',
	boost: 'Shown with the Boost action.',
	grapple: 'Shown with the Grapple action.',
	brace: 'Shown with the Brace reaction.',
	tech_attack: 'Shown when the user makes a tech attack.',
	stabilize: 'Shown with the Stabilize action.',
	heat: 'Shown with the heat track.',
	overwatch: 'Shown with the Overwatch reaction.',
	improvised_attack: 'Shown with the Improvised Attack action.',
	system: 'Shown on system cards.',
	mount: 'Shown on mounts.',
	eject: 'Shown with the Eject action.',
	stats: 'Shown with the mech stats.',
	rest: 'Shown in the rest screen.',
	lock_on: 'Shown with the Lock On action.',
	overcharge: 'Shown with the Overcharge action.',
	move: 'Shown with movement.'
};

const all = (what: string) => `the ${what} of all deployed drones and deployables.`;
const drones = (what: string) => `the ${what} of all deployed drones.`;

/** Comp/Con's bonus text, rewritten as one sentence per bonus. */
export const BONUS_HINTS: Hints = {
	hp: 'Changes total HP.',
	armor: 'Changes total armor.',
	evasion: 'Changes total evasion.',
	edef: 'Changes total E-Defense.',
	heatcap: 'Changes total heat capacity.',
	speed: 'Changes total speed.',
	sensor: 'Changes total sensor range.',
	save: 'Changes total save target.',
	size: 'Changes size.',
	activations: 'Gives this number of extra turns per round.',
	structure: 'Changes total structure.',
	stress: 'Changes total reactor stress.',
	hull: 'Changes Hull checks and saves.',
	agility: 'Changes Agility checks and saves.',
	systems: 'Changes Systems checks and saves.',
	engineering: 'Changes Engineering checks and saves.',
	attack: 'Changes the attack roll bonus.',
	tech_attack: 'Changes total tech attack.',
	accuracy: 'Gives accuracy (or difficulty, when negative) on attacks, checks and saves.',
	damage: 'Changes weapon damage. Use "Only for" to limit it.',
	range: 'Changes weapon range. Use "Only for" to limit it.',
	grapple: 'Changes grapple rolls.',
	ram: 'Changes ram rolls.',
	immunity: 'Gives immunity to the value: no damage or effect from it.',
	resistance: 'Gives resistance to the value: half damage from it.',
	repcap: 'Changes total repair capacity.',
	hp_per_player: 'Changes HP by the value for each PC in the encounter.',
	activations_pct: 'Gives one extra turn per round when the encounter has this many PCs or more.',
	threat: 'Changes weapon threat.',
	thrown: 'Gives Thrown with this range.',
	knockback: 'Changes knockback.',
	melee: 'Changes melee attacks.',
	min_range: 'Sets the minimum weapon range.',
	min_damage: 'Sets the minimum weapon damage.',
	boost: 'Sets the Boost speed.',
	extra_action: 'Gives this number of extra actions per turn.',
	check: 'Changes all checks.',
	hull_check: 'Changes Hull checks.',
	hull_save: 'Changes Hull saves.',
	agility_check: 'Changes Agility checks.',
	agility_save: 'Changes Agility saves.',
	systems_check: 'Changes Systems checks.',
	systems_save: 'Changes Systems saves.',
	engineering_check: 'Changes Engineering checks.',
	engineering_save: 'Changes Engineering saves.',
	sizes: 'Adds size options when you build the NPC.',
	add_weapon_type: 'The weapon also counts as this type.',
	set_weapon_type: 'The weapon counts as this type only.',
	deployable_hp: `Changes ${all('HP')}`,
	deployable_size: `Changes ${all('size')}`,
	deployable_armor: `Changes ${all('armor')}`,
	deployable_evasion: `Changes ${all('evasion')}`,
	deployable_edef: `Changes ${all('E-Defense')}`,
	deployable_speed: `Changes ${all('speed')}`,
	deployable_save: `Changes ${all('save target')}`,
	deployable_sensor_range: `Changes ${all('sensor range')}`,
	deployable_tech_attack: `Changes ${all('tech attack')}`,
	deployable_heatcap: `Changes ${all('heat capacity')}`,
	deployable_charges: 'Changes the charges of drone and deployable equipment.',
	deploy_count: 'Deploys this number of extra deployables per deploy action.',
	drone_hp: `Changes ${drones('HP')}`,
	drone_size: `Changes ${drones('size')}`,
	drone_armor: `Changes ${drones('armor')}`,
	drone_evasion: `Changes ${drones('evasion')}`,
	drone_edef: `Changes ${drones('E-Defense')}`,
	drone_speed: `Changes ${drones('speed')}`,
	drone_save: `Changes ${drones('save target')}`,
	drone_sensor_range: `Changes ${drones('sensor range')}`,
	drone_tech_attack: `Changes ${drones('tech attack')}`,
	drone_heatcap: `Changes ${drones('heat capacity')}`,
	drone_charges: 'Changes the charges of drone equipment.'
};
