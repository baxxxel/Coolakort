import { useEffect, useState } from 'preact/hooks';
import { kmText } from '../../src/games/nalen';
import { KartVy, Nal, forladda } from '../karta';
import { Actions, BoardProps, Btn, Dot, Next, P, PhoneProps, Say, cx } from '../ui';
import { Klara, useLeft } from './fest';

const p5 = (n: number) => n.toLocaleString('sv-SE').replace(/\u00a0/g, ' ');
const bokstav = (n: string) => [...n][0]?.toUpperCase() ?? '?';
function nalar(v: any, room: any): Nal[] { return [...v.pids.filter((p: string) => v.pins[p]).map((p: string) => ({ at: v.pins[p], color: P(room, p).color, label: bokstav(P(room, p).name) })), { at: v.answer.at, color: '', ratt: true }]; }
const Flagga = ({ f, n }: { f: string; n?: boolean }) => <img class={cx('flagga', n && 'stor')} src={`/spela/flaggor/${f}.svg`} alt="Flaggan i frågan" />;
/** Avståndet i ord. Är svaret ett land är 0 km inne i landet. */
const avst = (r: any, cc: any) => (!r ? 'Ingen nål' : r.p === 5000 ? (cc ? 'Rätt land' : 'Mitt i prick') : kmText(r.km));

export function NalenPhone({ v, room, me, send }: PhoneProps) {
  const [pin, setPin] = useState<[number, number] | null>(v.mine), left = useLeft(v.phase === 'guess' ? v.ends : undefined), klar = v.done.includes(me);
  useEffect(() => setPin(v.mine), [v.round]);
  // Nålen skickas lite i förväg, så att den räknas om tiden tar slut.
  useEffect(() => { if (!pin || klar || v.phase !== 'guess' || (v.mine && v.mine[0] === pin[0] && v.mine[1] === pin[1])) return; const t = setTimeout(() => send({ t: 'pin', lat: pin[0], lon: pin[1] }), 350); return () => clearTimeout(t); }, [pin, klar, v.phase]);
  if (v.phase === 'guess') return (
    <>
      <div class="nfraga"><div><small>{v.ask}</small>{v.flag ? <Flagga f={v.flag} /> : <h2 class={cx(v.text.length > 22 && 'lang')}>{v.text}</h2>}</div><b class={cx('klocka', left <= 5 && 'snart')}>{left}</b></div>
      <KartVy key={`${v.round}`} karta={v.karta} pins={pin ? [{ at: pin, color: P(room, me).color, label: bokstav(P(room, me).name) }] : []} onPick={(p) => { if (!klar && left > 0) setPin(p); }} />
      <Actions>{klar ? <Klara room={room} pids={v.pids} done={v.done} label="har gissat" /> : <Btn kind="main" disabled={!pin} onClick={() => pin && send({ t: 'klar', lat: pin[0], lon: pin[1] })}>{pin ? 'Gissa' : 'Tryck på kartan'}</Btn>}</Actions>
    </>
  );
  const r = v.res[me], a = v.answer, mina = [a.at, ...(v.pins[me] ? [v.pins[me]] : [])], rang = [...v.pids].sort((x: string, y: string) => v.scores[y] - v.scores[x]).indexOf(me) + 1;
  return (
    <>
      <div class="nfraga svar"><div><small>{v.flag ? 'Flaggan' : v.text === a.name.split(',')[0] ? 'Rätt svar' : v.text}</small><h2 class={cx(a.name.length > 22 && 'lang')}>{a.name}</h2></div><b class="plus">+{p5(v.gained[me])}</b></div>
      <KartVy class="utanzoom" key={`s${v.round}`} karta={v.karta} pins={nalar(v, room)} fit={mina} mark={a.cc} lines={v.pins[me] ? [[v.pins[me], a.at, '#21140D']] : []} onPick={() => {}} />
      <Say>{r ? (r.p === 5000 ? `${avst(r, a.cc)}!` : `Du var ${kmText(r.km)} bort.`) : 'Du satte ingen nål.'} Totalt {p5(v.scores[me])} poäng, plats {rang} av {v.pids.length}.</Say>
      {v.phase === 'show' && <Next send={send} label={v.round >= v.rounds ? 'Visa resultatet' : 'Nästa fråga'} />}
    </>
  );
}
export function NalenBoard({ v, room }: BoardProps) {
  const left = useLeft(v.phase === 'guess' ? v.ends : undefined);
  useEffect(() => { forladda('varld'); forladda('sverige'); }, []);
  if (v.phase === 'guess') return (
    <div class="ntv fraga"><KartVy key={v.karta} karta={v.karta} pins={[]} />
      <div class="nskylt"><small>{v.mode}. Fråga {v.round} av {v.rounds}</small><p>{v.ask}</p>{v.flag ? <Flagga f={v.flag} n /> : <h1 class={cx(v.text.length > 34 ? 'xlang' : v.text.length > 17 && 'lang')}>{v.text}</h1>}<div class="nrad"><b class={cx('klocka', left <= 5 && 'snart')}>{left}</b><Klara room={room} pids={v.pids} done={v.done} label="har gissat" /></div></div>
    </div>
  );
  const a = v.answer, rad = [...v.pids].sort((x: string, y: string) => v.gained[y] - v.gained[x] || (v.res[x]?.km ?? 1e9) - (v.res[y]?.km ?? 1e9)), tot = [...v.pids].sort((x: string, y: string) => v.scores[y] - v.scores[x]);
  return (
    <div class="ntv"><KartVy key={`s${v.round}`} karta={v.karta} pins={nalar(v, room)} fit={[a.at, ...v.pids.filter((p: string) => v.pins[p]).map((p: string) => v.pins[p])]} mark={a.cc} lines={v.pids.filter((p: string) => v.pins[p]).map((p: string) => [v.pins[p], a.at, '#21140D'])} />
      <div class="nsida"><small>{v.flag ? v.mode : v.text === a.name.split(',')[0] ? v.mode : v.text}</small><h1 class={cx(a.name.length > 15 && 'lang')}>{v.flag && <Flagga f={v.flag} />}{a.name}</h1>
        <div class={cx('nlista', v.pids.length > 7 && 'tat', v.pids.length > 14 && 'full')}>{rad.map((p: string) => <div key={p}><Dot p={P(room, p)} size={v.pids.length > 7 ? 24 : 34} /><b>{P(room, p).name}</b><span>{avst(v.res[p], a.cc)}</span><strong>+{p5(v.gained[p])}</strong><em>{tot.indexOf(p) + 1}. {p5(v.scores[p])}</em></div>)}</div></div>
    </div>
  );
}
