import type { FunctionComponent } from 'preact';
import type { BoardProps, PhoneProps } from '../ui';
import { BlackjackBoard, BlackjackPhone, PlumpBoard, PlumpPhone, PokerBoard, PokerPhone } from './cards';
import { JuliaBoard, JuliaPhone } from './julia';
import { FyraBoard, FyraPhone, SkeppBoard, SkeppPhone, VagBoard, VagPhone, VemBoard, VemPhone } from './duel';
import { FemBoard, FemPhone, GinBoard, GinPhone, SjonBoard, SjonPhone, TrappanBoard, TrappanPhone } from './rummy';
import { FaserBoard, FaserPhone, SistaBoard, SistaPhone } from './tiles';

export const UI: Record<string, { Phone: FunctionComponent<PhoneProps>; Board: FunctionComponent<BoardProps> }> = {
  vaglangd: { Phone: VagPhone, Board: VagBoard }, plump: { Phone: PlumpPhone, Board: PlumpBoard }, julia: { Phone: JuliaPhone, Board: JuliaBoard }, sista: { Phone: SistaPhone, Board: SistaBoard },
  faser: { Phone: FaserPhone, Board: FaserBoard }, poker: { Phone: PokerPhone, Board: PokerBoard }, blackjack: { Phone: BlackjackPhone, Board: BlackjackBoard },
  sjon: { Phone: SjonPhone, Board: SjonBoard }, trappan: { Phone: TrappanPhone, Board: TrappanBoard }, femhundra: { Phone: FemPhone, Board: FemBoard }, gin: { Phone: GinPhone, Board: GinBoard },
  fyra: { Phone: FyraPhone, Board: FyraBoard }, skepp: { Phone: SkeppPhone, Board: SkeppBoard }, vem: { Phone: VemPhone, Board: VemBoard },
};
