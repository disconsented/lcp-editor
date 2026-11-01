/**
 * Comp/Con's NPC colours (src/ui/style/themes/common.ts), picked the way its
 * models pick them (NpcSystem.ts, NpcTech.ts, NpcReaction.ts, NpcWeapon.ts,
 * NpcClass.ts). Comp/Con's weapon colour (#222222) is lightened to show on the
 * dark background.
 */
type Rec = Record<string, unknown>;

const NPC = {
	passive: '#991e2a',
	action: '#5cb338',
	tech: '#802475',
	reaction: '#006a71',
	weapon: '#4a5260'
};

export const ROLE_COLORS: Record<string, string> = {
	striker: '#bd3f39',
	defender: '#d67e08',
	controller: '#398ad6',
	support: '#6aa84f',
	artillery: '#a64d79',
	biological: '#7e52a3'
};

const filled = (v: unknown) => Array.isArray(v) && v.length > 0;

export function featureColor(f: Rec): string {
	switch (f.type) {
		case 'weapon':
			return NPC.weapon;
		case 'tech':
			return NPC.tech;
		case 'reaction':
			return NPC.reaction;
		case 'system':
			return filled(f.actions) || filled(f.deployables) ? NPC.action : NPC.passive;
		default:
			return NPC.passive;
	}
}

export const roleColor = (role: unknown) =>
	ROLE_COLORS[String(role ?? '').toLowerCase()] ?? '#525c6c';
