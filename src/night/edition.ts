// Bound to the actual compiled client + engine + CSS + art at build time.
// This number protects one running tab, never the player's portable saves.
declare const __NIGHT_BUILD__: string;
export const edition=typeof __NIGHT_BUILD__==='string'?__NIGHT_BUILD__:undefined;
