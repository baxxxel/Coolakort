import type { ComponentChildren } from 'preact';
import type { Known } from '../src/decks';

/** Märkena på kändiskorten. Samma märke står bredvid frågan. Ritade på 24 x 24. */
const I: Record<string, ComponentChildren> = {
  mick: <><circle cx="15.5" cy="8" r="5" fill="#8A8A8A" stroke="#21140D" /><path d="M12 11.5L4 21" stroke="#21140D" stroke-width="3.4" /></>,
  rap: <><path d="M3 13C3 4 18 4 18 13Z" fill="#D2321F" /><path d="M10 11.5H22.5Q22 15 18 15H10Z" fill="#8C2130" /></>,
  band: <><ellipse cx="12" cy="9" rx="8" ry="3.4" fill="#F7EBD0" stroke="#21140D" /><path d="M4 9V17C4 21.5 20 21.5 20 17V9C20 13.5 4 13.5 4 9Z" fill="#1F62A8" stroke="#21140D" /><path d="M3 2L11 8M21 2L13 8" stroke="#9A6234" stroke-width="2" /></>,
  gitarr: <><path d="M21 3L12 12" stroke="#5A3418" stroke-width="2.6" /><path d="M11 9C9 7 6 9 7 12C2 12 1 17 4 20S12 22 12 17C15 18 17 15 15 13Z" fill="#E5531A" /><circle cx="9.5" cy="14.5" r="2" fill="#21140D" /></>,
  piano: <><rect x="2" y="5" width="20" height="14" fill="#fff" stroke="#21140D" /><path d="M7 5V19M12 5V19M17 5V19" stroke="#21140D" /><path d="M5.5 5H8.5V13H5.5ZM10.5 5H13.5V13H10.5ZM15.5 5H18.5V13H15.5Z" fill="#21140D" /></>,
  esc: <><path d="M12 21C5 15 2 12 2 8C2 3 9 2 12 7C15 2 22 3 22 8C22 12 19 15 12 21Z" fill="#D2321F" /><path d="M12 8L13.2 11H16.3L13.8 13L14.8 16L12 14.2L9.2 16L10.2 13L7.7 11H10.8Z" fill="#F2B01E" /></>,
  dj: <><circle cx="12" cy="12" r="10" fill="#21140D" /><circle cx="12" cy="12" r="6.5" fill="none" stroke="#5a4a40" /><circle cx="12" cy="12" r="3.6" fill="#F2B01E" /><circle cx="12" cy="12" r="1" fill="#21140D" /></>,
  film: <><path d="M3 10H21V21H3Z" fill="#21140D" /><path d="M3 9L20 4L21 7.5L4 12Z" fill="#fff" stroke="#21140D" /><path d="M8 7.6L10 10.2M13 6.2L15 8.8" stroke="#21140D" stroke-width="2" /></>,
  oscar: <><path d="M6 3H18V9C18 16 6 16 6 9Z" fill="#F2B01E" /><path d="M6 5H2.6C2.6 10 5 11 7 11M18 5H21.4C21.4 10 19 11 17 11" fill="none" stroke="#F2B01E" stroke-width="2" /><path d="M10.6 13H13.4V18H17V21H7V18H10.6Z" fill="#B97F0C" /></>,
  marvel: <path d="M13.5 1.5L4 13.5H10.5L8.5 22.5L20 9.5H13L16 1.5Z" fill="#D2321F" stroke="#21140D" />,
  bond: <path d="M12 12L2.5 6.5V17.5ZM12 12L21.5 6.5V17.5Z" fill="#21140D" stroke="#21140D" stroke-width="2" stroke-linejoin="round" />,
  sw: <><circle cx="12" cy="12" r="6.6" fill="#1F62A8" /><path d="M2 16.5C5 20 21 10 22 7" fill="none" stroke="#E5531A" stroke-width="2.4" /><path d="M4 3V7M2 5H6M20 17V21M18 19H22" stroke="#F2B01E" stroke-width="1.6" /></>,
  hp: <><path d="M4 21L15 10" stroke="#5A3418" stroke-width="3" /><path d="M18 1.5L19.4 5.6L23 7L19.4 8.4L18 12.5L16.6 8.4L13 7L16.6 5.6Z" fill="#F2B01E" /></>,
  titanic: <><path d="M2 13H22L19 19H5Z" fill="#21140D" /><path d="M6 9H18V13H6Z" fill="#F7EBD0" stroke="#21140D" /><path d="M8 4H10.5V9H8ZM13 4H15.5V9H13Z" fill="#E5531A" /><path d="M1 21Q4 19 7 21T13 21T19 21T23 21" fill="none" stroke="#1F62A8" stroke-width="2" /></>,
  pirat: <><path d="M4 4Q17 7 20 19L17 20Q13 9 4 4Z" fill="#A9B4B8" stroke="#21140D" /><path d="M14.5 21.5L22 17" stroke="#F2B01E" stroke-width="2.6" /></>,
  musik: <><path d="M9 18V5L20 3V16" fill="none" stroke="#21140D" stroke-width="2.4" /><circle cx="6.4" cy="18" r="3.4" fill="#21140D" /><circle cx="17.4" cy="16" r="3.4" fill="#21140D" /></>,
  tv: <><path d="M8 2L12 6L16 2" stroke="#21140D" stroke-width="1.8" fill="none" /><rect x="2" y="6" width="20" height="14" rx="2.4" fill="#9A6234" /><rect x="4.5" y="8.5" width="11.5" height="9" rx="2" fill="#A9CDB4" /><circle cx="19" cy="10.5" r="1.3" fill="#F2B01E" /><circle cx="19" cy="14.5" r="1.3" fill="#F2B01E" /></>,
  humor: <><path d="M3 3H21V11C21 24 3 24 3 11Z" fill="#F2B01E" stroke="#21140D" /><path d="M7 13Q12 19.5 17 13Z" fill="#8C2130" /><path d="M6.5 9Q8.2 7 10 9M14 9Q15.8 7 17.5 9" stroke="#21140D" stroke-width="1.6" fill="none" /></>,
  idrott: <><circle cx="12" cy="15" r="7" fill="#F2B01E" stroke="#B97F0C" stroke-width="1.6" /><path d="M6 1H10L13 8H9ZM18 1H14L11 8H15Z" fill="#1F62A8" /></>,
  bok: <><path d="M12 6C9 3 5 3 2 4V19C5 18 9 18 12 21C15 18 19 18 22 19V4C19 3 15 3 12 6Z" fill="#fff" stroke="#21140D" /><path d="M12 6V21" stroke="#21140D" /><path d="M5 8H9M5 11H9M15 8H19M15 11H19" stroke="#8C2130" stroke-width="1.3" /></>,
  kung: <path d="M3 20L1.5 6L7.5 11L12 3L16.5 11L22.5 6L21 20Z" fill="#F2B01E" stroke="#B97F0C" stroke-width="1.4" />,
  duo: <><circle cx="8" cy="7" r="4" fill="#E5531A" /><circle cx="17" cy="7" r="4" fill="#1F62A8" /><path d="M1 21C1 11 14 11 14 21Z" fill="#E5531A" /><path d="M15 21C15.5 17 14.5 14.5 13.5 13.4C18 11 23.5 13.5 23.5 21Z" fill="#1F62A8" /></>,
  klimat: <><circle cx="12" cy="12" r="10" fill="#1F62A8" /><path d="M5 6C8 3 12 4 12 7S8 10 8 13S4 12 3 9ZM14 11C18 9 21 11 20 14S16 20 15 18S12 13 14 11Z" fill="#2E8245" /></>,
  fotboll: <><circle cx="12" cy="12" r="10" fill="#fff" stroke="#21140D" stroke-width="1.6" /><path d="M12 7.5L16.3 10.6L14.6 15.6H9.4L7.7 10.6Z" fill="#21140D" /><path d="M12 7.5V2M16.3 10.6L21.6 9M14.6 15.6L18 20M9.4 15.6L6 20M7.7 10.6L2.4 9" stroke="#21140D" stroke-width="1.5" /></>,
  tennis: <><ellipse cx="9.5" cy="9" rx="6.6" ry="7.6" transform="rotate(-35 9.5 9)" fill="#fff" stroke="#D2321F" stroke-width="2.2" /><path d="M14 15L20 22" stroke="#5A3418" stroke-width="3" /><circle cx="19.5" cy="5.5" r="3" fill="#C9D93B" stroke="#21140D" stroke-width=".8" /></>,
  fri: <><path d="M2 20H22" stroke="#21140D" stroke-width="2" /><path d="M4 20V8M20 20V8" stroke="#21140D" stroke-width="2" /><path d="M3 8H21V12H3Z" fill="#fff" stroke="#21140D" /><path d="M7 8H11V12H7ZM15 8H19V12H15Z" fill="#D2321F" /></>,
  golf: <><path d="M9 2V20" stroke="#21140D" stroke-width="1.8" /><path d="M9 2L20 6L9 10Z" fill="#D2321F" /><ellipse cx="11" cy="20.4" rx="9" ry="2.4" fill="#2E8245" /><circle cx="17" cy="17.6" r="2" fill="#fff" stroke="#21140D" stroke-width=".8" /></>,
  sim: <><circle cx="17" cy="8" r="3.2" fill="#E5531A" /><path d="M3 14L10 7L15 13" stroke="#E5531A" stroke-width="3" fill="none" /><path d="M1 16Q4 13 7 16T13 16T19 16T23 16M1 20.5Q4 17.5 7 20.5T13 20.5T19 20.5T23 20.5" fill="none" stroke="#1F62A8" stroke-width="2.2" /></>,
  vinter: <path d="M12 1V23M2.5 6.5L21.5 17.5M21.5 6.5L2.5 17.5M9 3L12 6L15 3M9 21L12 18L15 21" fill="none" stroke="#1F62A8" stroke-width="2.2" />,
  os: <><circle cx="12" cy="15" r="7.4" fill="#F2B01E" stroke="#B97F0C" stroke-width="1.6" /><path d="M7 1H17L14 8H10Z" fill="#D2321F" /><path d="M10.4 13L12.6 11.4V19" stroke="#21140D" stroke-width="2" fill="none" /></>,
  vm: <><path d="M8 21H16L14.6 17C18 15 18 11 17.5 8H6.5C6 11 6 15 9.4 17Z" fill="#F2B01E" stroke="#B97F0C" /><circle cx="12" cy="6.5" r="5" fill="#fff" stroke="#21140D" /><path d="M12 4.2L14 5.8L13.2 8.2H10.8L10 5.8Z" fill="#21140D" /></>,
  basket: <><circle cx="12" cy="12" r="10" fill="#E5531A" stroke="#21140D" stroke-width="1.4" /><path d="M12 2V22M2 12H22M5 5C9 9 9 15 5 19M19 5C15 9 15 15 19 19" fill="none" stroke="#21140D" stroke-width="1.4" /></>,
  box: <><path d="M5 16V8C5 1 19 1 19 8V12C19 14 17 16 17 16Z" fill="#D2321F" stroke="#21140D" /><path d="M5 12C1 12 2 6 6 7" fill="#D2321F" stroke="#21140D" /><path d="M6 17H17V21.5H6Z" fill="#fff" stroke="#21140D" /></>,
  gymnastik: <><path d="M7 1V8M17 1V8" stroke="#21140D" stroke-width="1.8" /><circle cx="7" cy="13" r="5" fill="none" stroke="#9A6234" stroke-width="2.6" /><circle cx="17" cy="13" r="5" fill="none" stroke="#9A6234" stroke-width="2.6" /></>,
};
/** Förenklade flaggor, 24 x 16. */
const tri = (a: string, b: string, c: string, v = false) => (v ? <><path d="M0 0H8V16H0Z" fill={a} /><path d="M8 0H16V16H8Z" fill={b} /><path d="M16 0H24V16H16Z" fill={c} /></> : <><path d="M0 0H24V5.4H0Z" fill={a} /><path d="M0 5.3H24V10.7H0Z" fill={b} /><path d="M0 10.6H24V16H0Z" fill={c} /></>);
const F: Record<string, ComponentChildren> = {
  se: <><path d="M0 0H24V16H0Z" fill="#1D5FA8" /><path d="M7 0H10V16H7ZM0 6.5H24V9.5H0Z" fill="#F5CB1D" /></>,
  is: <><path d="M0 0H24V16H0Z" fill="#1B4A9C" /><path d="M6 0H11V16H6ZM0 5.5H24V10.5H0Z" fill="#fff" /><path d="M7.5 0H9.5V16H7.5ZM0 7H24V9H0Z" fill="#D2222F" /></>,
  us: <><path d="M0 0H24V16H0Z" fill="#fff" />{[0, 4.6, 9.2, 13.8].map((y) => <path key={y} d={`M0 ${y}H24V${y + 2.2}H0Z`} fill="#C22737" />)}<path d="M0 0H11V9H0Z" fill="#27407F" />{[2.5, 5.5, 8.5].map((x) => [2.6, 6.2].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r=".9" fill="#fff" />))}</>,
  gb: <><path d="M0 0H24V16H0Z" fill="#27407F" /><path d="M0 0L24 16M24 0L0 16" stroke="#fff" stroke-width="3.6" /><path d="M0 0L24 16M24 0L0 16" stroke="#C22737" stroke-width="1.4" /><path d="M12 0V16M0 8H24" stroke="#fff" stroke-width="5.4" /><path d="M12 0V16M0 8H24" stroke="#C22737" stroke-width="3" /></>,
  ca: <><path d="M0 0H24V16H0Z" fill="#fff" /><path d="M0 0H6V16H0ZM18 0H24V16H18Z" fill="#D2222F" /><path d="M12 2.5L13.4 5.2L15 4.6L14.6 7.4L16.8 7.2L16 9.2L13 11.2H12.5V13.5H11.5V11.2H11L8 9.2L7.2 7.2L9.4 7.4L9 4.6L10.6 5.2Z" fill="#D2222F" /></>,
  bb: <>{tri('#1B3F94', '#F5CB1D', '#1B3F94', true)}<path d="M12 4V12.5M9.6 5V8.6H14.4V5" fill="none" stroke="#111" stroke-width="1.3" /></>,
  za: <><path d="M0 0H24V8H0Z" fill="#D9372B" /><path d="M0 8H24V16H0Z" fill="#1B3F94" /><path d="M0 0L10 8L0 16M10 8H24" fill="none" stroke="#fff" stroke-width="6" /><path d="M0 0L10 8L0 16M10 8H24" fill="none" stroke="#1F7A4C" stroke-width="3.6" /><path d="M0 3.4L5.8 8L0 12.6Z" fill="#111" stroke="#F5CB1D" stroke-width="1.2" /></>,
  br: <><path d="M0 0H24V16H0Z" fill="#1F9A4C" /><path d="M12 1.6L22 8L12 14.4L2 8Z" fill="#F5CB1D" /><circle cx="12" cy="8" r="3.5" fill="#1B3F94" /></>,
  ar: <>{tri('#79B5E3', '#fff', '#79B5E3')}<circle cx="12" cy="8" r="1.9" fill="#F2B01E" /></>,
  pt: <><path d="M0 0H9V16H0Z" fill="#1F7A3C" /><path d="M9 0H24V16H9Z" fill="#D2222F" /><circle cx="9" cy="8" r="3.4" fill="#F5CB1D" /><path d="M7.4 6.4H10.6V9L9 10.4L7.4 9Z" fill="#fff" stroke="#D2222F" stroke-width=".7" /></>,
  ch: <><path d="M0 0H24V16H0Z" fill="#D9372B" /><path d="M10.4 3H13.6V13H10.4ZM7 6.4H17V9.6H7Z" fill="#fff" /></>,
  de: tri('#111', '#D2222F', '#F5CB1D'),
  jm: <><path d="M0 0H24V16H0Z" fill="#1F9A4C" /><path d="M0 0L12 8L0 16ZM24 0L12 8L24 16Z" fill="#111" /><path d="M0 0L24 16M24 0L0 16" stroke="#F5CB1D" stroke-width="2.6" /></>,
};
export const Mark = ({ id }: { id: string }) => (id.startsWith('land:') ? <svg class="mark" viewBox="0 -4 24 24" aria-hidden="true">{F[id.slice(5)]}</svg> : <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">{I[id]}</svg>);

/** Kort för en känd person: flagga, årtionde och märken. Ingen porträttlikhet. */
export function KnownPic({ p, i, fallback }: { p: Known; i: number; fallback?: string }) {
  const [main, ...rest] = p.tags.length ? p.tags : [fallback ?? 'mick'], dec = Math.floor(p.born / 10) * 10;
  return (
    <svg viewBox="0 0 100 100" class="face" aria-hidden="true">
      <rect width="100" height="100" fill={['#CFE0D3', '#F4DDA6', '#E9C4B0', '#BFD8DC'][i % 4]} />
      <svg x="5" y="5" width="33" height="22" viewBox="0 0 24 16">{F[p.land]}</svg><rect x="5" y="5" width="33" height="22" fill="none" stroke="#21140D" stroke-width="1.4" />
      <text x="95" y="23" text-anchor="end" font-size="19" font-weight="700" fill="#21140D">{dec < 1930 || dec > 1999 ? dec : `${dec % 100}-tal`}</text>
      <svg x={rest.length ? 8 : 25} y="38" width={rest.length > 1 ? 46 : 52} height="52" viewBox="0 0 24 24">{I[main]}</svg>
      {rest.map((t, k) => <svg key={t} x={rest.length > 1 ? 60 : 64} y={rest.length > 1 ? 34 + k * 32 : 50} width="31" height="31" viewBox="0 0 24 24">{I[t]}</svg>)}
    </svg>
  );
}
