// Buttery 4. Made by add.mjs, don't edit. 3bb9092a1df9
type El = HTMLElement | null | undefined;
/** Stops what was started. */
type Stop = () => void;
/** Once: every bt- control on the page gets its movement, also those that come later. */
export function start(scope?: Document | HTMLElement): Stop;
/** New content takes the place of the old one. side: 1 forward, -1 back, 0 no direction. */
export function change<T extends Node | Node[]>(box: HTMLElement, content: T, options?: { side?: number }): T;
export function enter<T extends HTMLElement>(el: T, options?: { x?: number; y?: number; ms?: number }): T;
export function leave(el: El, options?: { x?: number; y?: number; ms?: number }): Promise<void>;
export function grow<T>(box: HTMLElement, change: () => T, ms?: number): T;
export function glide<T>(els: Iterable<HTMLElement>, change: () => T, ms?: number): T;
export function show(el: HTMLElement, on?: boolean): void;
export function swap(el: HTMLElement, text: string | number, options?: { way?: 1 | -1; ms?: number; y?: number }): void;
export function nudge(el: El): void;
/** The whole page takes its new look as one picture. button: the one that was pressed, so its icon keeps turning. */
export function together(change: () => void, button?: El): void;
/** A message at the bottom. Gives back a function that closes it. */
export function toast(text: string, options?: { action?: string; run?: () => void; bad?: boolean; stay?: number }): Stop;
export function flow(list: El, options?: { ms?: number }): Stop | undefined;
export function growing(box: El, options?: { ms?: number }): Stop | undefined;
export function marker(box: El): Stop | undefined;
/** One highlight glides after the pointer. rows: a selector, when they are not links, buttons or list items. */
export function light(box: El, options?: { rows?: string }): Stop | undefined;
/** Moves the light by hand, or turns it off. */
export function shine(box: HTMLElement, row?: HTMLElement | null, anew?: boolean): void;
export function select(box: El): Stop | undefined;
