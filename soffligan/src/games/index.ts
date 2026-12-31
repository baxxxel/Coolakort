import type { Game } from '../types';
import { blackjack } from './blackjack';
import { faser } from './faser';
import { femhundra } from './femhundra';
import { fyra } from './fyra';
import { gin } from './gin';
import { julia } from './julia';
import { lag } from './lag';
import { plump } from './plump';
import { poker } from './poker';
import { sista } from './sista';
import { sjon } from './sjon';
import { skepp } from './skepp';
import { trappan } from './trappan';
import { vaglangd } from './vaglangd';
import { vem } from './vem';

export const GAMES: Game[] = [vaglangd, plump, julia, sista, faser, sjon, trappan, femhundra, gin, poker, blackjack, lag(fyra), lag(skepp), lag(vem)];
export const byId: Record<string, Game> = Object.fromEntries(GAMES.map((g) => [g.id, g]));
