/**
 * Editor-facing types. Simple records come from the generated schema types.
 * NPC features are written by hand: the upstream schema puts the type-specific
 * fields in if/then blocks, which json-schema-to-typescript cannot express.
 * Field lists follow compcon src/classes/npc/feature/NpcItem/*.ts.
 */
import type {
	CommonActionsV3,
	CommonActiveEffects,
	IBonusData,
	IDeployableData,
	IRangeData,
	ISynergyData
} from '../schema/generated/common';
import type { NpcClassV3 } from '../schema/generated/npc_class_v3';
import type { NpcTemplateV3 } from '../schema/generated/npc_template_v3';

export type { Manifest, ILcpDependencies as Dependency } from '../schema/generated/manifest';
export type { ITagData as TagDef } from '../schema/generated/tags';
export type { IStatusData as StatusDef } from '../schema/generated/statuses';
export type { ISitrepData as Sitrep } from '../schema/generated/sitreps';
export type { IEnvironment as Environment } from '../schema/generated/environments';
export type { IRollableTableData as RollTable } from '../schema/generated/tables';
export type { NpcClassV3 as NpcClass, NpcTemplateV3 as NpcTemplate };
export type { CommonActionsV3 as Action, CommonActiveEffects as ActiveEffect, IRangeData as Range };

/** A value that is either the same at every tier or given per tier. */
export type Tiered<T = number> = T | T[];

export interface TagRef {
	id: string;
	val?: string | number | (string | number)[];
}

export interface NpcDamage {
	type?: string;
	val: string | number | (string | number)[];
	reliable?: Tiered;
	[key: string]: unknown;
}

export type NpcFeatureType = 'trait' | 'system' | 'reaction' | 'tech' | 'weapon';
export const npcFeatureTypes: NpcFeatureType[] = ['trait', 'system', 'reaction', 'tech', 'weapon'];

export type EffectField = string | CommonActiveEffects | CommonActiveEffects[];

export interface NpcFeatureBase {
	id: string;
	name: string;
	type: NpcFeatureType;
	/** True for base features, false or absent for optional ones. */
	base?: boolean;
	effect?: string;
	detail?: string;
	tags?: TagRef[];
	hide_active?: boolean;
	deprecated?: boolean;
	build_feature?: boolean;
	mod?: unknown;
	actions?: CommonActionsV3[];
	bonuses?: IBonusData[];
	synergies?: ISynergyData[];
	deployables?: IDeployableData[];
	active_effects?: CommonActiveEffects[];
	/** Comp/Con sets this on load. It is not needed in V3 collection files. */
	origin?: unknown;
	[key: string]: unknown;
}

export interface NpcTrait extends NpcFeatureBase {
	type: 'trait';
}
export interface NpcSystem extends NpcFeatureBase {
	type: 'system';
}
export interface NpcReaction extends NpcFeatureBase {
	type: 'reaction';
	trigger: string;
}
export interface NpcTech extends NpcFeatureBase {
	type: 'tech';
	tech_type?: string;
	accuracy?: Tiered;
	attack_bonus?: Tiered;
}
export interface NpcWeapon extends NpcFeatureBase {
	type: 'weapon';
	weapon_type: string;
	damage: NpcDamage[];
	range: IRangeData[];
	attacks: Tiered;
	accuracy?: Tiered;
	attack_bonus?: Tiered;
	on_hit?: EffectField;
	on_crit?: EffectField;
	on_attack?: EffectField;
	on_miss?: EffectField;
}

export type NpcFeature = NpcTrait | NpcSystem | NpcReaction | NpcTech | NpcWeapon;

/** One `npcc_*.json` or `npct_*.json` file: the head record plus its features. */
export type Collection =
	| { kind: 'class'; file: string; head: NpcClassV3; features: NpcFeature[] }
	| { kind: 'template'; file: string; head: NpcTemplateV3; features: NpcFeature[] };

/** Raw pack: file name to parsed JSON, as on disk. */
export type PackFiles = Record<string, unknown>;
