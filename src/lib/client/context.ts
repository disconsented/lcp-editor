import { getContext, setContext } from 'svelte';
import type { PackStore } from './pack.svelte';
import type { Selection } from './selection.svelte';

const PACK = Symbol('pack');
const SELECTION = Symbol('selection');

export const setPack = (store: PackStore) => setContext(PACK, store);
export const usePack = () => getContext<PackStore>(PACK);
export const setSelection = (s: Selection) => setContext(SELECTION, s);
export const useSelection = () => getContext<Selection>(SELECTION);
