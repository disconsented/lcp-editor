/** Made-up core data, so unit tests use no network and no Massif content. */
const tags = ['tg_ap', 'tg_burn', 'tg_loading', 'tg_ordnance', 'tg_reliable', 'tg_smart'].map(
	(id) => ({ id, name: id, description: '' })
);
const npcs = {
	'npct_elite.name': 'Elite',
	'npct_grunt.name': 'Grunt',
	'npct_veteran.name': 'Veteran',
	'npcc_sniper.name': 'Sniper'
};

export const fakeCoreFetch = (async (url: string) =>
	Response.json(
		url.endsWith('tags.json') ? tags : url.endsWith('statuses.json') ? [] : npcs
	)) as typeof fetch;
