/* Chapter 38 in 3D: only what ch/38.js does not already say. Staging, plus which border set each step uses.
   Borders come from tools/borders/*.json (towns checked in facts/borders-38.md). The file is optional. */
{
const L = {set:'latium-463', src:'ליוויוס 3.6–3.8 ועוד; facts/borders-38.md', roles:{ro:'core', la:'ally', he:'ally', ae:'enemy', vo:'enemy', an:'crack'}};
const T = (set, roles) => ({set:'tuscany-' + set, src:'facts/borders-38.md', roles:{fi:'core', pi:'enemy', mi:'ally', ...roles}});
const V = {va:'enemy'}, F = {pt:'disp'};
SCENE3D[38] = {
  '0-0': {land:L, plague:['roma_p']},
  '0-1': {land:L, plague:['roma_p'], tents:['lapis3_p']},
  '0-2': {land:L, plague:['roma_p'], troops:[{id:'albana_p', dz:2.2, face:3.1}]},
  '0-3': {land:L},
  '1-0': {land:T('1501', V)},
  '1-1': {land:T('1501', V), smoke:['barberino_v']},
  '1-2': {land:T('1501', V), tents:['ugnano_v']},
  '1-3': {land:T('1501b', V)},
  '2-0': {land:T('1500', F)}, '2-1': {land:T('1500', F)}, '2-2': {land:T('1500', F)},
  '2-3': {land:T('1502', {ar:'ally', va:'enemy', si:'enemy', cc:'enemy'})}
};
}
