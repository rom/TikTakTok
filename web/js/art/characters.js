// Registry of the character art modules (see docs/CONTRACTS.md).
import vinnie from './chars/vinnie.js';
import rosa from './chars/rosa.js';
import pierre from './chars/pierre.js';
import pixel from './chars/pixel.js';
import purrkins from './chars/purrkins.js';
import sunny from './chars/sunny.js';
import fenn from './chars/fenn.js';
import macaw from './chars/macaw.js';
import lux from './chars/lux.js';
import conductor from './chars/conductor.js';
import golem from './chars/golem.js';
import noughtilus from './chars/noughtilus.js';
import baron from './chars/baron.js';
import xoxo from './chars/xoxo.js';

export const CHARACTERS = Object.fromEntries(
  [vinnie, rosa, pierre, pixel, purrkins, sunny, fenn, macaw, lux, conductor, golem, noughtilus, baron, xoxo].map((c) => [c.id, c]));
export const REGULAR = ['vinnie', 'rosa', 'pierre', 'pixel', 'purrkins', 'sunny', 'fenn', 'macaw', 'lux', 'conductor'];
export const BOSSES = ['golem', 'noughtilus', 'baron', 'xoxo'];
