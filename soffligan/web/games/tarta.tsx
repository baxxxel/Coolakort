import { useEffect, useState } from 'preact/hooks';
import type { Face } from '../../src/faces';
import { DELAR, NAMN, Rad, mening, solve } from '../../src/games/tarta';
import { store } from '../net';
import { Actions, BoardProps, Btn, FacePic, P, PhoneProps, Say, Table, cx } from '../ui';

const FOLK: Face[] = ([['k', 'rött', 'lockigt', 'blå', 0, 'glasses ears'], ['m', 'grått', 'flint', 'bruna', 1, 'tache slips'], ['k', 'rosa', 'långt', 'bruna', 2, 'freckles'], ['m', 'svart', 'kort', 'bruna', 3, 'lurar beard'], ['m', 'grått', 'kort', 'blå', 0, 'hat beard'], ['k', 'blont', 'långt', 'blå', 1, 'kock'], ['m', 'brunt', 'lockigt', 'bruna', 4, 'keps']] as any[]).map(([sex, hair, style, eyes, skin, x], i) => ({ name: NAMN[i], sex, hair, style, eyes, skin, ...Object.fromEntries(x.split(' ').map((k: string) => [k, 1])) }));
/** Egna bilder i 60 × 60: sakerna 7–12 och platserna 13–20. */
const BILD: Record<number, any> = {
  7: <><path d="M8 24H46Q46 44 28 44T8 24Z" fill="#3E8E9C" /><path d="M10 22Q12 6 28 6V22Z" fill="#8C2130" /><path d="M46 24L54 14" stroke="#5A3626" stroke-width="4" /><circle cx="18" cy="50" r="6" fill="#21140D" /><circle cx="38" cy="50" r="6" fill="#21140D" /></>,
  8: <><path d="M8 22H52V50H8Z" fill="#D88BA6" /><path d="M5 14H55V24H5Z" fill="#8C2130" /><path d="M30 14V50" stroke="#F7EBD0" stroke-width="5" /><path d="M30 14Q18 0 16 10T30 14Q42 0 44 10T30 14" fill="#F7EBD0" /></>,
  9: <><path d="M26 4H34V24Q46 26 44 36Q50 56 30 56T16 36Q14 26 26 24Z" fill="#5A3626" /><path d="M30 28V48" stroke="#F2B01E" stroke-width="3" /><path d="M24 40H36" stroke="#F2B01E" stroke-width="3" /></>,
  10: <><path d="M8 24H52V52H8Z" fill="#1F62A8" /><path d="M8 18H52V28H8Z" fill="#F7EBD0" /><path d="M16 18Q16 6 30 6T44 18" fill="none" stroke="#21140D" stroke-width="4" /><path d="M30 33V47M23 36L37 44M37 36L23 44" stroke="#fff" stroke-width="3" /></>,
  11: <><path d="M6 52H56M14 52L20 10M20 32H40V52M14 10H26" fill="none" stroke="#8C2130" stroke-width="5" /><path d="M20 28H44V34H20Z" fill="#C98A48" /></>,
  12: <><path d="M8 26H52L46 54H14Z" fill="#C98A48" /><path d="M12 36H48M14 45H46M22 26V54M30 26V54M38 26V54" stroke="#7B6652" stroke-width="2" /><path d="M12 26Q14 12 26 18Q32 8 40 16Q50 16 48 26Z" fill="#A9CDB4" /></>,
  13: <><path d="M8 30L30 12L52 30V54H8Z" fill="#9A5A2E" /><path d="M24 36H36V54H24Z" fill="#F2B01E" /><path d="M20 10Q14 6 20 0M40 12Q34 6 40 2" stroke="#9BA7A3" stroke-width="4" fill="none" /></>,
  14: <><path d="M4 50L30 8L56 50Z" fill="#8C2130" /><circle cx="30" cy="34" r="9" fill="#F2B01E" /><path d="M30 25V43M21 34H39" stroke="#5A3626" stroke-width="3" /></>,
  15: <><path d="M8 28L30 10L52 28V54H8Z" fill="#CFE6E2" stroke="#2E8245" stroke-width="3" /><path d="M30 10V54M8 40H52" stroke="#2E8245" stroke-width="3" /><path d="M18 54Q12 44 20 42Q26 46 20 54M42 54Q36 42 44 40Q50 46 44 54" fill="#6BA368" /></>,
  16: <><path d="M6 24L30 10L54 24V54H6Z" fill="#7B8C94" /><path d="M14 30H46V54H14Z" fill="#F7EBD0" /><path d="M14 36H46M14 42H46M14 48H46" stroke="#7B6652" stroke-width="3" /></>,
  17: <><path d="M12 24L30 10L48 24V44H12Z" fill="#C24A2A" /><path d="M22 30H38V44H22Z" fill="#21140D" /><path d="M2 48Q10 42 18 48T34 48T50 48T60 48V58H2Z" fill="#1F62A8" /></>,
  18: <><path d="M2 54Q8 14 30 14T58 54Z" fill="#5F8A4A" /><path d="M20 54V36Q30 24 40 36V54Z" fill="#5A3626" /><circle cx="36" cy="44" r="2" fill="#F2B01E" /></>,
  19: <><path d="M14 30L30 16L46 30V54H14Z" fill="#E8B64C" /><path d="M8 32L30 12L52 32" fill="none" stroke="#C65D86" stroke-width="5" /><path d="M26 40H36V54H26Z" fill="#3E8E9C" /><path d="M42 16V4L52 8L42 12" fill="#D2321F" stroke="#5A3626" stroke-width="2" /></>,
  20: <><path d="M10 6H50V54H10Z" fill="#F7F3E6" stroke="#7B6652" stroke-width="2" /><circle cx="30" cy="34" r="14" fill="#3E8E9C" /><path d="M18 36Q24 30 30 36T42 36" stroke="#fff" stroke-width="3" fill="none" /><circle cx="17" cy="13" r="3" fill="#D2321F" /><path d="M28 13H44" stroke="#7B6652" stroke-width="3" /></>,
};
export function Ledtrad({ c, size = '', on, onClick }: { c: number | null; size?: string; on?: boolean; onClick?: () => void }) {
  const T: any = onClick ? 'button' : 'div'; if (c === null) return <div class={cx('kk ledtrad dold', size)}><strong>?</strong></div>;
  return <T class={cx('kk ledtrad', size, on && 'on')} onClick={onClick}>{c < 7 ? <FacePic f={FOLK[c]} i={c} /> : <svg viewBox="0 0 60 60" aria-hidden="true" stroke-linejoin="round">{BILD[c]}</svg>}<b lang="sv">{NAMN[c]}</b></T>;
}
const TECKEN: Record<string, string> = { '1': '✓', '-1': '✕', '?': '?' }, NASTA: Record<string, string> = { '': '-1', '-1': '1', '1': '?', '?': '' }, ORD: Record<string, string> = { '1': 'ja', '-1': 'nej', '?': 'kanske', '': 'tomt' };
/** Anteckningsboken. Namnen går att välja på din tur, rutorna går att bocka i när som helst. */
function Bok({ v, room, me, q, pick }: { v: any; room: any; me: string; q: (number | null)[]; pick?: (c: number) => void }) {
  const key = `bok:${room.code}${room.game.key}`, [m, setM] = useState<Record<string, string>>(() => { try { return JSON.parse(store.get(key) ?? '{}'); } catch { return {}; } });
  const k = solve(v.pids, v.counts, me, v.hand, v.auto ? v.log : [], v.auto ? 2 : 1), at = v.pids.indexOf(me), cols = [...v.pids.slice(at), ...v.pids.slice(0, at)] as string[];
  const tap = (id: string) => { const n = { ...m, [id]: NASTA[m[id] ?? ''] }; if (!n[id]) delete n[id]; setM(n); store.set(key, JSON.stringify(n)); };
  return (
    <div class="bok" style={{ '--n': cols.length } as any}>
      <div class="bokrad huvud"><span />{cols.map((p) => <i key={p} class={cx(v.out.includes(p) && 'ute')} style={{ background: P(room, p).color }} aria-label={P(room, p).name}>{p === me ? 'Du' : [...P(room, p).name].slice(0, 2).join('')}</i>)}</div>
      {DELAR.map(([n, a, b], g) => <div key={n} class="bokdel"><h3>{n}</h3>{NAMN.slice(a, b).map((name, i) => {
        const c = a + i, found = cols.some((p) => k[p][c] === 1 || m[`${c}${p}`] === '1'), no = g === 2 && v.avoid === c, T: any = pick ? 'button' : 'span';
        return <div key={c} class={cx('bokrad', found && 'klar', q[g] === c && 'vald')}><T class="namn" disabled={pick && no} onClick={pick && (() => pick(c))}>{name}{pick && no && <small> nyss</small>}</T>{cols.map((p) => { const s = k[p][c], id = `${c}${p}`, x = s ? String(s) : m[id] ?? ''; return s ? <em key={p} class={cx('ruta', 'v' + x)}>{TECKEN[x]}</em> : <button key={p} class={cx('ruta egen', 'v' + x.replace('?', 'k'))} aria-label={`${name}, ${P(room, p).name}: ${ORD[x]}`} onClick={() => tap(id)}>{TECKEN[x] ?? ''}</button>; })}</div>;
      })}</div>)}
    </div>
  );
}
const svar = (e: Rad, room: any, me?: string) => (e.shown ? `${e.shown === me ? 'Du' : P(room, e.shown).name} visade ${e.card !== null ? NAMN[e.card].toLowerCase().replace(/^\w/, (x) => (e.card! < 7 ? x.toUpperCase() : x)) : 'ett kort'}` : 'Ingen kunde visa');

export function TartaPhone({ v, room, me, send, myTurn }: PhoneProps) {
  const [q, setQ] = useState<(number | null)[]>([null, null, null]), [saker, setSaker] = useState(false);
  useEffect(() => { setQ([null, null, null]); setSaker(false); }, [v.turn, v.phase]);
  const e = v.log[v.log.length - 1] as Rad | undefined, ute = v.out.includes(me), minTur = myTurn && !ute && (v.phase === 'play' || v.phase === 'seen'), klar = q.every((c) => c !== null), visa = v.phase === 'show' && v.asked === me;
  const pick = (c: number) => { const g = c < 7 ? 0 : c < 13 ? 1 : 2; setSaker(false); setQ(q.map((x, i) => (i === g ? (x === c ? null : c) : x))); };
  return (
    <>
      {visa ? <><h2 class="title">Visa ett kort</h2><Say>{P(room, e!.by).name} frågar om {mening(e!.q)}. Bara {P(room, e!.by).name} får se kortet.</Say><div class="frad">{e!.q.filter((c) => v.hand.includes(c)).map((c) => <Ledtrad key={c} c={c} size="lg" onClick={() => send({ t: 'show', c })} />)}</div></>
        : v.phase === 'seen' && myTurn && e ? <div class="pastar">{e.card !== null ? <><Ledtrad c={e.card} /><Say big>{P(room, e.shown!).name} visade {NAMN[e.card]}</Say></> : <Say big>Ingen kunde visa något kort!</Say>}</div>
          : v.phase === 'show' && e ? <Say big>{e.by === me ? 'Du' : P(room, e.by).name} frågar om {mening(e.q)}. {P(room, v.asked).name} väljer ett kort att visa.</Say>
            : <Say big>{ute ? 'Du pekade fel och är ute, men du visar kort som vanligt.' : minTur ? 'Din tur. Tryck på en person, en sak och en plats.' : v.last ?? `${P(room, v.turn).name} funderar`}</Say>}
      <Bok key={room.game!.key} v={v} room={room} me={me} q={q} pick={minTur ? pick : undefined} />
      <div class="opt"><span>Dina kort</span><div class="frad">{v.hand.map((c: number) => <Ledtrad key={c} c={c} />)}</div></div>
      {v.log.length > 0 && <details><summary>Tidigare frågor ({v.log.length})</summary><ul>{[...v.log].reverse().map((x: Rad, i: number) => <li key={v.log.length - i}>{x.by === me ? 'Du' : P(room, x.by).name}: {mening(x.q)}. {svar(x, room, me)}.{x.pass.length > 0 && ` Saknade: ${x.pass.map((p) => (p === me ? 'du' : P(room, p).name)).join(', ')}.`}</li>)}</ul></details>}
      {minTur && <Actions>
        {q.some((c) => c !== null) && <Say>{q.map((c, i) => (c === null ? DELAR[i][0] : NAMN[c])).join(', ')}</Say>}
        {saker ? <><Say>Har du fel är du ute. Säker?</Say><div class="row3"><Btn kind="quiet" onClick={() => setSaker(false)}>Ångra</Btn><Btn kind="alarm" onClick={() => send({ t: 'peka', q })}>Ja, peka ut</Btn></div></>
          : <div class="row3">{klar && <Btn kind="quiet" onClick={() => setSaker(true)}>Peka ut</Btn>}{v.phase === 'play' ? <Btn kind="main" disabled={!klar} onClick={() => send({ t: 'ask', q })}>{klar ? 'Fråga' : 'Välj tre'}</Btn> : <Btn kind="main" onClick={() => send({ t: 'done' })}>Avsluta turen</Btn>}</div>}
      </Actions>}
    </>
  );
}
export function TartaBoard({ v, room }: BoardProps) {
  const e = v.log[v.log.length - 1] as Rad | undefined, fresh = e && v.phase !== 'play', q = v.sol ?? (fresh ? e.q : v.wrong?.q);
  return (
    <Table pids={v.pids} room={room} active={[v.phase === 'show' ? v.asked : v.turn]} info={(p) => <>{v.out.includes(p) ? 'Ute' : `${v.counts[p]} kort`}{fresh && e.pass.includes(p) && <> <u>saknar</u></>}{fresh && e.shown === p && <> <mark>visade</mark></>}</>}>
      <div class="small">{(q ?? [null, null, null]).map((c: number | null, i: number) => <Ledtrad key={i} c={c} size={q ? 'xl' : 'lg'} />)}</div>
      <Say big>{v.phase === 'show' ? `${P(room, e!.by).name} frågar. Har någon av er korten?` : v.last ?? `${P(room, v.turn).name} funderar`}</Say>
      <Say>{v.phase === 'show' ? `${P(room, v.asked).name} visar ett kort i hemlighet` : v.phase === 'over' ? '' : v.wrong && !fresh ? 'Fel svar, men vad var fel?' : `${v.log.length} ${v.log.length === 1 ? 'fråga' : 'frågor'} hittills`}</Say>
    </Table>
  );
}
