import type { Game } from '../types';
import { blackjack } from './blackjack';
import { faser } from './faser';
import { fyra } from './fyra';
import { lag } from './lag';
import { plump } from './plump';
import { poker } from './poker';
import { sista } from './sista';
import { skepp } from './skepp';
import { vaglangd } from './vaglangd';
import { vem } from './vem';

export const GAMES: Game[] = [vaglangd, plump, sista, faser, poker, blackjack, lag(fyra), lag(skepp), lag(vem)];
export const byId: Record<string, Game> = Object.fromEntries(GAMES.map((g) => [g.id, g]));
