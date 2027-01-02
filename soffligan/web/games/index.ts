import type { FunctionComponent } from 'preact';
import type { BoardProps, PhoneProps } from '../ui';
import { BlackjackBoard, BlackjackPhone, PlumpBoard, PlumpPhone, PokerBoard, PokerPhone } from './cards';
import { BedragBoard, BedragPhone, BuzzBoard, BuzzPhone, FlockBoard, FlockPhone, KlotterBoard, KlotterPhone, RappBoard, RappPhone, SpyBoard, SpyPhone } from './fest';
import { AvossBoard, AvossPhone, MaffiaBoard, MaffiaPhone, SiffranBoard, SiffranPhone, TidBoard, TidPhone } from './fest2';
import { AldrigBoard, AldrigPhone, GolfBoard, GolfPhone, HastBoard, HastPhone, PotatisBoard, PotatisPhone } from './fest3';
import { BussBoard, BussPhone, ChauffBoard, ChauffPhone, GivenBoard, GivenPhone, LognBoard, LognPhone, LoppBoard, LoppPhone, RingBoard, RingPhone, SannBoard, SannPhone } from './dryck';
import { StraffBoard, StraffPhone, BatenBoard, BatenPhone, DomarenBoard, DomarenPhone, RouletteBoard, RoulettePhone, PlankanBoard, PlankanPhone, DelaBoard, DelaPhone, FemPaBoard, FemPaPhone, TvartBoard, TvartPhone, MusikBoard, MusikPhone, PiskanBoard, PiskanPhone, HogreBoard, HogrePhone } from './dryck2';
import { BluffBoard, BluffPhone, FlipBoard, FlipPhone } from './kort2';
import { BurkenBoard, BurkenPhone } from './burken';
import { KvarterBoard, KvarterPhone } from './kvarter';
import { TartaBoard, TartaPhone } from './tarta';
import { NalenBoard, NalenPhone } from './nalen';
import { TalBoard, TalPhone } from './tal';
import { JuliaBoard, JuliaPhone, SjuanBoard, SjuanPhone } from './julia';
import { FyraBoard, FyraPhone, SkeppBoard, SkeppPhone, VagBoard, VagPhone, VemBoard, VemPhone } from './duel';
import { FemBoard, FemPhone, GinBoard, GinPhone, SjonBoard, SjonPhone, TrappanBoard, TrappanPhone } from './rummy';
import { FaserBoard, FaserPhone, SistaBoard, SistaPhone } from './tiles';

export const UI: Record<string, { Phone: FunctionComponent<PhoneProps>; Board: FunctionComponent<BoardProps> }> = {
  rapp: { Phone: RappPhone, Board: RappBoard }, klotter: { Phone: KlotterPhone, Board: KlotterBoard }, bedrag: { Phone: BedragPhone, Board: BedragBoard }, spyfall: { Phone: SpyPhone, Board: SpyBoard },
  flock: { Phone: FlockPhone, Board: FlockBoard }, buzz: { Phone: BuzzPhone, Board: BuzzBoard }, bluff: { Phone: BluffPhone, Board: BluffBoard }, flip: { Phone: FlipPhone, Board: FlipBoard },
  siffran: { Phone: SiffranPhone, Board: SiffranBoard }, avoss: { Phone: AvossPhone, Board: AvossBoard }, tid: { Phone: TidPhone, Board: TidBoard }, maffia: { Phone: MaffiaPhone, Board: MaffiaBoard },
  chauffor: { Phone: ChauffPhone, Board: ChauffBoard }, lopp: { Phone: LoppPhone, Board: LoppBoard }, buss: { Phone: BussPhone, Board: BussBoard }, ring: { Phone: RingPhone, Board: RingBoard }, given: { Phone: GivenPhone, Board: GivenBoard }, logn: { Phone: LognPhone, Board: LognBoard }, sanning: { Phone: SannPhone, Board: SannBoard },
  straff: { Phone: StraffPhone, Board: StraffBoard }, baten: { Phone: BatenPhone, Board: BatenBoard }, domaren: { Phone: DomarenPhone, Board: DomarenBoard }, roulette: { Phone: RoulettePhone, Board: RouletteBoard }, plankan: { Phone: PlankanPhone, Board: PlankanBoard }, dela: { Phone: DelaPhone, Board: DelaBoard }, fem: { Phone: FemPaPhone, Board: FemPaBoard }, tvart: { Phone: TvartPhone, Board: TvartBoard }, musik: { Phone: MusikPhone, Board: MusikBoard }, piskan: { Phone: PiskanPhone, Board: PiskanBoard }, hogre: { Phone: HogrePhone, Board: HogreBoard },
  aldrig: { Phone: AldrigPhone, Board: AldrigBoard }, potatis: { Phone: PotatisPhone, Board: PotatisBoard }, hast: { Phone: HastPhone, Board: HastBoard }, golf: { Phone: GolfPhone, Board: GolfBoard },
  tal: { Phone: TalPhone, Board: TalBoard },
  nalen: { Phone: NalenPhone, Board: NalenBoard }, tarta: { Phone: TartaPhone, Board: TartaBoard }, burken: { Phone: BurkenPhone, Board: BurkenBoard }, kvarter: { Phone: KvarterPhone, Board: KvarterBoard },
  vaglangd: { Phone: VagPhone, Board: VagBoard }, plump: { Phone: PlumpPhone, Board: PlumpBoard }, sjuan: { Phone: SjuanPhone, Board: SjuanBoard }, julia: { Phone: JuliaPhone, Board: JuliaBoard }, sista: { Phone: SistaPhone, Board: SistaBoard },
  faser: { Phone: FaserPhone, Board: FaserBoard }, poker: { Phone: PokerPhone, Board: PokerBoard }, blackjack: { Phone: BlackjackPhone, Board: BlackjackBoard },
  sjon: { Phone: SjonPhone, Board: SjonBoard }, trappan: { Phone: TrappanPhone, Board: TrappanBoard }, femhundra: { Phone: FemPhone, Board: FemBoard }, gin: { Phone: GinPhone, Board: GinBoard },
  fyra: { Phone: FyraPhone, Board: FyraBoard }, skepp: { Phone: SkeppPhone, Board: SkeppBoard }, vem: { Phone: VemPhone, Board: VemBoard },
};
