import { useEffect, useState } from 'preact/hooks';
import { COL, Col, D, Set1, TXT, assets, cheapest, full, rentOf } from '../../src/games/kvarter';
import { Hand } from '../hand';
import { Actions, BoardProps, Btn, Dot, P, PhoneProps, Say, Turn, cx } from '../ui';

export const TON: Record<Col, string> = { brun: '#7A5C48', ljus: '#2F8595', rosa: '#B84C78', oran: '#BF5A14', rod: '#8C2130', gul: '#9A7400', gron: '#3C7A3A', bla: '#43459A', tag: '#3B3A40', verk: '#5F7350' };
const IKON: Record<string, any> = {
  rent: <path d="M8 24L24 8L40 24V42H8ZM20 42V30H28V42" />, go: <path d="M8 14H26V40H8ZM22 8H40V34H30" />, debt: <path d="M8 16H40V40H8ZM18 16V9H30V16M8 27H40" />, bday: <path d="M4 12Q24 24 44 12M10 15L14 28L19 18M29 18L34 28L38 15M8 42H40" />,
  sly: <path d="M6 20Q24 10 42 20Q42 34 31 32Q24 26 17 32Q6 34 6 20ZM14 22H20M28 22H34" />, swap: <path d="M8 17H38L30 9M40 31H10L18 39" />, kupp: <path d="M8 36L5 14L16 24L24 8L32 24L43 14L40 36Z" />, no: <path d="M24 6A18 18 0 1 0 24.1 6ZM12 12L36 36" />, dbl: <path d="M6 26L16 16L26 26V40H6ZM24 18L32 9L43 20V40H26" />, hus: <path d="M9 18H34V30Q34 40 24 40H19Q9 40 9 30ZM34 22H42V32H34M16 12V6M26 12V6" />, hot: <path d="M8 10H40L24 28ZM24 28V42M14 42H34" />,
};
/** Gatukorten ser ut som emaljskyltar i kvarterets färg. */
export function KKort({ c, size = '', on, onClick }: { c: D; size?: string; on?: boolean; onClick?: () => void }) {
  const T: any = onClick ? 'button' : 'div', cs = c.cs ?? [], bg = (x: Col[]) => (x.length > 2 ? `conic-gradient(${x.map((k, i) => `${TON[k]} ${i * 36}deg ${(i + 1) * 36}deg`).join(',')})` : `linear-gradient(160deg,${TON[x[0]]} 50%,${TON[x[1]]} 50%)`);
  if (c.t === 'cash') return <T class={cx('kk pengar', size, on && 'on')} onClick={onClick}><strong>{c.v}</strong><b>miljon{c.v > 1 ? 'er' : ''}</b></T>;
  if (c.t === 'prop') return <T class={cx('kk skylt', size, on && 'on')} style={{ background: TON[cs[0]] }} onClick={onClick}><i>{c.v}</i><b lang="sv">{c.n}</b><small>{COL[cs[0]].rent.join(' ')}</small></T>;
  if (c.t === 'wild') return <T class={cx('kk skylt valfri', size, on && 'on')} style={{ background: bg(cs) }} onClick={onClick}><i>{c.v}</i><b>{cs.length > 2 ? 'Valfritt kvarter' : 'Ena eller andra'}</b></T>;
  return <T class={cx('kk handling', size, on && 'on')} onClick={onClick}><i>{c.v}</i><svg viewBox="0 0 48 48" aria-hidden="true">{IKON[c.t]}</svg><b lang="sv">{c.n}</b>{c.t === 'rent' && <u style={{ background: cs.length > 2 ? bg(cs).replace('conic', 'linear').replace(/(\d+)deg/g, (_, d) => `${+d / 3.6}%`).replace('(', '(90deg,') : `linear-gradient(90deg,${TON[cs[0]]} 50%,${TON[cs[1]]} 50%)` }} />}</T>;
}
const TX: Record<string, string> = { ...TXT } as any, namn = (c: D) => (c.t === 'wild' ? (c.cs!.length > 2 ? 'valfritt kvarter' : c.cs!.map((k) => COL[k].n).join(' eller ')) : c.t === 'cash' ? `${c.v}M` : c.n);
const Kv = ({ x, onCard, sel }: { x: Set1; onCard?: (c: D) => void; sel?: number[] }) => (
  <div class={cx('kv', full(x) && 'hel')} style={{ '--k': TON[x.c] } as any}>
    <span><b>{COL[x.c].n}</b><em>{x.cards.length}/{COL[x.c].size}</em></span>
    <div>{x.cards.map((c) => (onCard && c.t === 'wild' ? <button key={c.id} class={cx(sel?.includes(c.id) && 'on')} onClick={() => onCard(c)}>{c.cs!.length > 2 ? 'Valfri: flytta' : `Flytta till ${COL[c.cs!.find((k) => k !== x.c)!].n}`}</button> : <small key={c.id}>{c.t === 'wild' ? 'Valfri' : c.n}</small>))}{x.hus && <small>Kafé</small>}{x.hot && <small>Takbar</small>}</div>
    <strong>Hyra {rentOf(x)}M</strong>
  </div>
);
const ORD = ['prop', 'wild', 'rent', 'dbl', 'sly', 'swap', 'kupp', 'no', 'debt', 'bday', 'go', 'hus', 'hot', 'cash'], KEYS = Object.keys(COL);
const TYP: [string, (c: D[]) => D[]] = ['Sort', (c) => [...c].sort((a, b) => ORD.indexOf(a.t) - ORD.indexOf(b.t) || KEYS.indexOf(a.cs?.[0] ?? '') - KEYS.indexOf(b.cs?.[0] ?? '') || b.v - a.v)], VARDE: [string, (c: D[]) => D[]] = ['Värde', (c) => [...c].sort((a, b) => b.v - a.v)];

export function KvarterPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [sel, setSel] = useState<number | null>(null), [col, setCol] = useState<Col | null>(null), [dbl, setDbl] = useState(0), [take, setTake] = useState<{ p: string; id: number } | null>(null), [flytt, setFlytt] = useState<D | null>(null), [pay, setPay] = useState<number[]>([]);
  const hand = (v.hand ?? []) as D[], mine = v.sets[me] as Set1[], bank = v.bank[me] as D[], d = v.dem, clear = () => { setSel(null); setCol(null); setDbl(0); setTake(null); setFlytt(null); };
  const svar = d && (d.open[me]?.who === me ? me : Object.keys(d.open).find((p) => d.open[p].who === me)), betala = svar === me && d.kind === 'money';
  useEffect(clear, [v.phase, v.turn, hand.length, v.left]);
  useEffect(() => { if (betala) setPay(cheapest(bank, mine, d.amount)); }, [betala, d?.why]);
  const c = hand.find((x) => x.id === sel), foes = v.pids.filter((p: string) => p !== me) as string[], play = (more = {}) => { send({ t: 'play', id: sel, ...more }); clear(); }, kan = v.phase === 'play' && myTurn, slang = v.phase === 'toss' && myTurn;
  const folk = (go: (p: string) => void) => <div class="valj">{foes.map((p) => <button key={p} onClick={() => go(p)}><Dot p={P(room, p)} size={30} /><b>{P(room, p).name}</b><small>{assets(v.bank[p], v.sets[p]).reduce((a, x) => a + x.v, 0)}M att betala med</small></button>)}</div>;
  const farg = (cs: Col[], go: (k: Col) => void, txt: (k: Col) => string) => <div class="kval">{cs.map((k) => <button key={k} class={cx(col === k && 'on')} style={{ background: TON[k] }} onClick={() => go(k)}>{COL[k].n}<small>{txt(k)}</small></button>)}</div>;
  const har = (k: Col) => `${mine.filter((x) => x.c === k && !full(x)).reduce((a, x) => a + x.cards.length, 0)} av ${COL[k].size}`;
  const losa = foes.flatMap((p) => (v.sets[p] as Set1[]).filter((x) => !full(x)).flatMap((x) => x.cards.map((k) => ({ p, x, k })))), egna = mine.filter((x) => !full(x)).flatMap((x) => x.cards.map((k) => ({ x, k }))), hela = foes.flatMap((p) => (v.sets[p] as Set1[]).filter(full).map((x) => ({ p, x })));
  const lista = (xs: { p?: string; x: Set1; k?: D }[], go: (o: any) => void) => <div class="kval">{xs.map((o) => <button key={o.k?.id ?? o.x.sid} style={{ background: TON[o.x.c] }} onClick={() => go(o)}>{o.k ? (o.k.t === 'wild' ? `Valfri i ${COL[o.x.c].n}` : o.k.n) : `Hela ${COL[o.x.c].n}`}<small>{o.p ? P(room, o.p).name : COL[o.x.c].n}</small></button>)}</div>;
  const val = () => {
    if (!c) return null; const cs = c.cs ?? [];
    if (c.t === 'prop') return <Btn kind="main" onClick={() => { send({ t: 'prop', id: c.id, c: cs[0] }); clear(); }}>Lägg ut {c.n}</Btn>;
    if (c.t === 'wild') return <><Say>I vilket kvarter ska det ligga?</Say>{farg(cs, (k) => { send({ t: 'prop', id: c.id, c: k }); clear(); }, har)}</>;
    if (c.t === 'cash' || c.t === 'no' || c.t === 'dbl') return c.t === 'cash' ? null : <Say>{c.t === 'no' ? 'Spara det. Du får frågan när någon ger sig på dig.' : 'Välj ett hyreskort, så kan du dubbla där.'}</Say>;
    if (c.t === 'rent') {
      const own = cs.filter((k) => mine.some((x) => x.c === k)), n = Math.min(hand.filter((x) => x.t === 'dbl').length, v.left - 1), one = cs.length > 2; if (!own.length) return <Say>Du har ingen gata att ta hyra för med det här kortet.</Say>;
      const hyra = (k: Col) => Math.max(...mine.filter((x) => x.c === k).map(rentOf)) * 2 ** dbl;
      return one && col ? <><Say>Vem ska betala {hyra(col)}M?</Say>{folk((p) => play({ c: col, to: p, dbl }))}</> : <>{n > 0 && <div class="seg">{Array.from({ length: n + 1 }, (_, i) => <button key={i} class={cx(dbl === i && 'on')} onClick={() => setDbl(i)}>{['Enkel', 'Dubbel', 'Fyrdubbel'][i]} hyra</button>)}</div>}<Say>{one ? 'Ta hyra av en person för:' : 'Ta hyra av alla för:'}</Say>{farg(own, (k) => (one ? setCol(k) : play({ c: k, dbl })), (k) => `${hyra(k)}M`)}</>;
    }
    if (c.t === 'go' || c.t === 'bday') return <Btn kind="main" onClick={() => play()}>{c.t === 'go' ? 'Ta två kort' : 'Alla betalar dig 2M'}</Btn>;
    if (c.t === 'debt') return <><Say>Vem ska betala 5M?</Say>{folk((p) => play({ to: p }))}</>;
    if (c.t === 'kupp') return hela.length ? <><Say>Vilket kvarter tar du?</Say>{lista(hela, (o) => play({ to: o.p, sid: o.x.sid }))}</> : <Say>Ingen annan har ett helt kvarter än.</Say>;
    if (c.t === 'hus' || c.t === 'hot') { const ok = mine.filter((x) => full(x) && x.c !== 'tag' && x.c !== 'verk' && (c.t === 'hus' ? !x.hus : x.hus && !x.hot)); return ok.length ? <><Say>Var ska det byggas?</Say>{lista(ok.map((x) => ({ x })), (o) => play({ sid: o.x.sid }))}</> : <Say>{c.t === 'hus' ? 'Du behöver ett helt kvarter att bygga på.' : 'Du behöver ett helt kvarter med kafé.'}</Say>; }
    if (!losa.length || (c.t === 'swap' && !egna.length)) return <Say>{losa.length ? 'Du har ingen gata att byta med.' : 'Det finns ingen gata att ta just nu.'}</Say>;
    if (c.t === 'sly') return <><Say>Vilken gata tar du?</Say>{lista(losa, (o) => play({ to: o.p, take: o.k.id }))}</>;
    return take ? <><Say>Vilken ger du i utbyte?</Say>{lista(egna, (o) => play({ to: take.p, take: take.id, give: o.k.id }))}</> : <><Say>Vilken gata vill du ha?</Say>{lista(losa, (o) => setTake({ p: o.p, id: o.k.id }))}</>;
  };
  const nej = hand.some((x) => x.t === 'no') && svar && <Btn kind="alarm" onClick={() => send({ t: 'no', p: svar })}>Nej tack!</Btn>, summa = betala ? assets(bank, mine).filter((x) => pay.includes(x.id)).reduce((a, x) => a + x.v, 0) : 0, allt = betala && assets(bank, mine).length === pay.length;
  return (
    <>
      <div class="facts"><span>Hela kvarter <b>{v.fulls[me]} av 3</b></span><span>Bank <b>{v.sums[me]}M</b></span>{kan && <span>Kort kvar att lägga <b>{v.left}</b></span>}</div>
      {svar ? <Say big>{svar === me ? (d.open[me].n ? `${P(room, d.by).name} står på sig. ` : '') + d.why : `${P(room, svar).name} säger nej tack. Står du på dig?`}</Say> : v.last && <Say>{v.last}</Say>}
      {betala ? <div class="opt"><span>Betala med</span><div class="frad">{assets(bank, mine).map((x) => <KKort key={x.id} c={x} on={pay.includes(x.id)} onClick={() => setPay(pay.includes(x.id) ? pay.filter((i) => i !== x.id) : [...pay, x.id])} />)}</div></div> : <>
        <Hand id={room.code + room.game!.key} kind="kvarter" cards={hand} keyOf={(x) => String(x.id)} modes={[TYP, VARDE]} render={(x) => <KKort c={x} on={sel === x.id} onClick={(kan && v.left > 0) || slang ? () => { const p = sel === x.id; clear(); if (!p) setSel(x.id); } : undefined} />} />
        {mine.length > 0 && <div class="kvs">{mine.map((x) => <Kv key={x.sid} x={x} onCard={kan ? (k) => { setSel(null); setFlytt(flytt?.id === k.id ? null : k); } : undefined} sel={flytt ? [flytt.id] : []} />)}</div>}</>}
      {svar ? <Actions>{nej}{betala ? <Btn kind="main" disabled={summa < d.amount && !allt} onClick={() => send({ t: 'pay', p: me, ids: pay })}>{summa >= d.amount || allt ? `Betala ${summa}M` : `Välj ${d.amount - summa}M till`}</Btn> : <Btn kind={nej ? 'quiet' : 'main'} onClick={() => send({ t: 'ok', p: svar })}>{svar === me ? 'Okej då' : 'Låt det vara'}</Btn>}</Actions>
        : slang ? <Actions><Say>Du har {hand.length} kort. Släng ner till sju.</Say><Btn kind="main" disabled={!c} onClick={() => { send({ t: 'toss', id: sel }); clear(); }}>{c ? `Släng ${namn(c)}` : 'Välj ett kort'}</Btn></Actions>
          : kan ? <Actions>
            {flytt ? <><Say>Flytta kortet till:</Say>{farg(flytt.cs!.filter((k) => !mine.some((x) => x.c === k && x.cards.some((y) => y.id === flytt.id))), (k) => { send({ t: 'move', id: flytt.id, c: k }); clear(); }, har)}</>
              : c ? <>{TX[c.t] && !['no', 'dbl', 'rent'].includes(c.t) && <Say>{TX[c.t]}</Say>}{val()}{c.t !== 'prop' && c.t !== 'wild' && <Btn kind={c.t === 'cash' ? 'main' : 'quiet'} onClick={() => { send({ t: 'bank', id: c.id }); clear(); }}>Lägg i banken ({c.v}M)</Btn>}</>
                : <Btn kind={v.left ? 'quiet' : 'main'} onClick={() => send({ t: 'end' })}>Avsluta turen</Btn>}
          </Actions> : v.phase === 'play' ? <Turn room={room} id={v.turn} /> : v.phase === 'dem' && <Say>Väntar på {Object.values<any>(d.open).map((o) => P(room, o.who).name).join(', ')}</Say>}
    </>
  );
}
export function KvarterBoard({ v, room }: BoardProps) {
  const n = v.pids.length, wait: string[] = v.dem ? Object.values<any>(v.dem.open).map((o) => o.who) : [];
  return (
    <div class="kbord"><div class={cx('krader', n > 6 ? 'tat' : n > 2 ? 'mel' : '')}>{v.pids.map((p: string) => (
      <div key={p} class={cx('lane', p === v.turn && 'active')}>
        <div class="who"><Dot p={P(room, p)} size={34} /><b>{P(room, p).name}</b>{wait.includes(p) && <mark>svarar</mark>}<span>{v.counts[p]} på hand</span><span>Bank {v.sums[p]}M</span><em>{v.fulls[p]}/3</em></div>
        <div class="kbrick">{v.sets[p].map((x: Set1) => <div key={x.sid} class={cx(full(x) && 'hel')} style={{ background: TON[x.c] }}><b>{COL[x.c].n}</b><span>{Array.from({ length: COL[x.c].size }, (_, i) => <i key={i} class={cx(i < x.cards.length && 'ja')} />)}{x.hus && <u>Kafé</u>}{x.hot && <u>Bar</u>}<em>{rentOf(x)}M</em></span></div>)}{!v.sets[p].length && <small>Inga gator än</small>}</div>
      </div>))}</div>
      <div class="ksida">{v.shown ? <div class="kvisa">{v.shown.cards.map((c: D) => <KKort key={c.id} c={c} size="lg" />)}</div> : <div class="kk bak3 lg"><strong>{v.deckLeft}</strong><b>kort kvar</b></div>}<Say big>{v.dem ? v.dem.why : v.last ?? `${P(room, v.turn).name} spelar`}</Say>{!v.dem && v.phase !== 'over' && <Say>{P(room, v.turn).name}: {v.phase === 'toss' ? 'slänger kort' : `${v.left} kort kvar att lägga`}</Say>}</div>
    </div>
  );
}
