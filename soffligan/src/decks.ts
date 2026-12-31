import { FACES, FILMFOLK, Face, POPFOLK, QUESTIONS, TVFOLK } from './faces';

/** Känd person i Vem där?. Visas med namn, flagga, årtionde och märken, aldrig med ett ritat ansikte. */
export interface Known { name: string; sex: 'k' | 'm'; born: number; land: string; tags: string[] }
export interface Question { id: string; text: string; icon?: string; test: (c: any) => boolean }
export interface Deck { id: string; name: string; people: (Face | Known)[]; questions: Question[]; icon?: string }
export const isKnown = (p: Face | Known): p is Known => 'born' in p;

const c = (name: string, sex: 'k' | 'm', born: number, land: string, tags = ''): Known => ({ name, sex, born, land, tags: tags.split(' ').filter(Boolean) });
const woman: Question = { id: 'kvinna', text: 'Är det en kvinna?', test: (x) => x.sex === 'k' };
const before = (y: number): Question => ({ id: 'f' + y, text: `Är personen född före ${y}?`, test: (x) => x.born < y });
const since = (y: number): Question => ({ id: 'e' + y, text: `Är personen född ${y} eller senare?`, test: (x) => x.born >= y });
const land = (id: string, text: string): Question => ({ id: 'l' + id, text, icon: 'land:' + id, test: (x) => x.land === id });
const tag = (id: string, text: string): Question => ({ id, text, icon: id, test: (x) => x.tags.includes(id) });
const SE = land('se', 'Är personen svensk?'), US = land('us', 'Är personen från USA?'), GB = land('gb', 'Är personen brittisk?');

const ARTISTER = [
  c('Adele', 'k', 1988, 'gb', 'piano'), c('Agnetha Fältskog', 'k', 1950, 'se', 'band esc'), c('Avicii', 'm', 1989, 'se', 'dj'), c('Beyoncé', 'k', 1981, 'us'),
  c('Billie Eilish', 'k', 2001, 'us'), c('Björk', 'k', 1965, 'is'), c('Céline Dion', 'k', 1968, 'ca', 'esc'), c('Dolly Parton', 'k', 1946, 'us', 'gitarr'),
  c('Drake', 'm', 1986, 'ca', 'rap'), c('Elton John', 'm', 1947, 'gb', 'piano'), c('Elvis Presley', 'm', 1935, 'us', 'gitarr'), c('Eminem', 'm', 1972, 'us', 'rap'),
  c('Freddie Mercury', 'm', 1946, 'gb', 'band piano'), c('Jimi Hendrix', 'm', 1942, 'us', 'gitarr'), c('John Lennon', 'm', 1940, 'gb', 'band gitarr piano'), c('Kanye West', 'm', 1977, 'us', 'rap'),
  c('Lady Gaga', 'k', 1986, 'us', 'piano'), c('Loreen', 'k', 1983, 'se', 'esc'), c('Madonna', 'k', 1958, 'us'), c('Michael Jackson', 'm', 1958, 'us'),
  c('Mick Jagger', 'm', 1943, 'gb', 'band'), c('Rihanna', 'k', 1988, 'bb'), c('Robyn', 'k', 1979, 'se'), c('Taylor Swift', 'k', 1989, 'us', 'gitarr'),
];
const SKADISAR = [
  c('Alicia Vikander', 'k', 1988, 'se', 'oscar'), c('Angelina Jolie', 'k', 1975, 'us', 'oscar marvel'), c('Brad Pitt', 'm', 1963, 'us', 'oscar'), c('Charlize Theron', 'k', 1975, 'za', 'oscar'),
  c('Daniel Craig', 'm', 1968, 'gb', 'bond'), c('Daniel Radcliffe', 'm', 1989, 'gb', 'hp'), c('Emma Watson', 'k', 1990, 'gb', 'hp'), c('Greta Garbo', 'k', 1905, 'se'),
  c('Mark Hamill', 'm', 1951, 'us', 'sw'), c('Johnny Depp', 'm', 1963, 'us', 'pirat'), c('Judi Dench', 'k', 1934, 'gb', 'oscar bond pirat'), c('Julia Roberts', 'k', 1967, 'us', 'oscar'),
  c('Kate Winslet', 'k', 1975, 'gb', 'oscar titanic'), c('Leonardo DiCaprio', 'm', 1974, 'us', 'oscar titanic'), c('Max von Sydow', 'm', 1929, 'se', 'bond sw'), c('Meryl Streep', 'k', 1949, 'us', 'oscar'),
  c('Natalie Portman', 'k', 1981, 'us', 'oscar sw marvel'), c('Robert Downey Jr.', 'm', 1965, 'us', 'oscar marvel'), c('Samuel L. Jackson', 'm', 1948, 'us', 'sw marvel'), c('Scarlett Johansson', 'k', 1984, 'us', 'marvel'),
  c('Sean Connery', 'm', 1930, 'gb', 'oscar bond'), c('Tom Cruise', 'm', 1962, 'us'), c('Tom Hanks', 'm', 1956, 'us', 'oscar'), c('Will Smith', 'm', 1968, 'us', 'oscar rap'),
];
const SVENSKAR = [
  c('Astrid Lindgren', 'k', 1907, 'se', 'bok'), c('Babben Larsson', 'k', 1956, 'se', 'humor'), c('Björn Borg', 'm', 1956, 'se', 'idrott'), c('Björn Ulvaeus', 'm', 1945, 'se', 'musik esc duo'),
  c('Carola Häggkvist', 'k', 1966, 'se', 'musik esc'), c('Charlotte Kalla', 'k', 1987, 'se', 'idrott'), c('David Hellenius', 'm', 1974, 'se', 'tv'), c('Drottning Silvia', 'k', 1943, 'se', 'kung'),
  c('Filip Hammar', 'm', 1975, 'se', 'tv duo'), c('Greta Thunberg', 'k', 2003, 'se', 'klimat'), c('Gry Forssell', 'k', 1973, 'se', 'tv'), c('Håkan Hellström', 'm', 1974, 'se', 'musik'),
  c('Ingmar Bergman', 'm', 1918, 'se', 'film'), c('Ingrid Bergman', 'k', 1915, 'se', 'film'), c('Prinsessan Victoria', 'k', 1977, 'se', 'kung'), c('Kung Carl Gustaf', 'm', 1946, 'se', 'kung'),
  c('Leif GW Persson', 'm', 1945, 'se', 'bok'), c('Lill-Babs', 'k', 1938, 'se', 'musik esc'), c('Måns Zelmerlöw', 'm', 1986, 'se', 'musik esc'), c('Pernilla Wahlgren', 'k', 1967, 'se', 'musik'),
  c('Peter Stormare', 'm', 1953, 'se', 'film'), c('Robert Gustafsson', 'm', 1964, 'se', 'humor'), c('Zara Larsson', 'k', 1997, 'se', 'musik'), c('Zlatan Ibrahimović', 'm', 1981, 'se', 'idrott'),
];
const IDROTT = [
  c('Annika Sörenstam', 'k', 1970, 'se', 'golf'), c('Armand Duplantis', 'm', 1999, 'se', 'fri os'), c('Björn Borg', 'm', 1956, 'se', 'tennis'), c('Carolina Klüft', 'k', 1983, 'se', 'fri os'),
  c('Charlotte Kalla', 'k', 1987, 'se', 'vinter os'), c('Cristiano Ronaldo', 'm', 1985, 'pt', 'fotboll'), c('David Beckham', 'm', 1975, 'gb', 'fotboll'), c('Diego Maradona', 'm', 1960, 'ar', 'fotboll vm'),
  c('Ingemar Stenmark', 'm', 1956, 'se', 'vinter os'), c('Kosovare Asllani', 'k', 1989, 'se', 'fotboll'), c('Lionel Messi', 'm', 1987, 'ar', 'fotboll vm os'), c('Marta', 'k', 1986, 'br', 'fotboll'),
  c('Michael Jordan', 'm', 1963, 'us', 'basket os'), c('Michael Phelps', 'm', 1985, 'us', 'sim os'), c('Muhammad Ali', 'm', 1942, 'us', 'box os'), c('Pelé', 'm', 1940, 'br', 'fotboll vm'),
  c('Steffi Graf', 'k', 1969, 'de', 'tennis os'), c('Roger Federer', 'm', 1981, 'ch', 'tennis os'), c('Sarah Sjöström', 'k', 1993, 'se', 'sim os'), c('Serena Williams', 'k', 1981, 'us', 'tennis os'),
  c('Simone Biles', 'k', 1997, 'us', 'gymnastik os'), c('Tiger Woods', 'm', 1975, 'us', 'golf'), c('Usain Bolt', 'm', 1986, 'jm', 'fri os'), c('Zlatan Ibrahimović', 'm', 1981, 'se', 'fotboll'),
];

const kit = (id: string, text: string): Question => ({ id, text, test: (f) => !!f[id] });
const q = (...ids: string[]) => ids.map((i) => QUESTIONS.find((x) => x.id === i)!);
const colour = (h: string): Question => ({ id: 'h-' + h, text: `Har personen ${h} hår?`, test: (f) => f.hair === h });
const FEJS = q('kvinna', 'beard', 'tache', 'ears', 'glasses', 's-långt', 's-lockigt', 's-flint', 'blue'), SOL = kit('solglas', 'Har personen solglasögon?'), KRONA = kit('krona', 'Har personen en krona?');

const ALL: Deck[] = [
  { id: 'klassiska', name: 'Klassiska', people: FACES, questions: QUESTIONS },
  { id: 'pop', name: 'Popscenen', people: POPFOLK, questions: [...FEJS, SOL, kit('keps', 'Har personen keps?'), kit('lurar', 'Har personen hörlurar?'), kit('kedja', 'Har personen guldkedja?'), kit('mick', 'Har personen en mikrofon?'), ...['svart', 'brunt', 'blont', 'rött', 'rosa', 'blått', 'lila'].map(colour)] },
  { id: 'film', name: 'Filmhjältar', people: FILMFOLK, questions: [...FEJS, SOL, kit('lapp', 'Har personen ögonlapp?'), kit('mask', 'Har personen en mask?'), KRONA, kit('cowboy', 'Har personen cowboyhatt?'), kit('fluga', 'Har personen fluga?'), kit('medalj', 'Har personen en medalj?'), ...['svart', 'brunt', 'blont', 'rött', 'grått'].map(colour)] },
  { id: 'tv', name: 'TV-profiler', people: TVFOLK, questions: [...FEJS, SOL, kit('kock', 'Har personen kockmössa?'), KRONA, kit('hat', 'Har personen mössa?'), kit('slips', 'Har personen slips?'), kit('fluga', 'Har personen fluga?'), kit('mick', 'Har personen en mikrofon?'), kit('medalj', 'Har personen en medalj?'), ...['svart', 'brunt', 'blont', 'rött', 'grått'].map(colour)] },
  { id: 'artister', name: 'Artister', icon: 'mick', people: ARTISTER, questions: [woman, SE, US, GB, before(1940), before(1950), before(1970), since(1980), since(1990), tag('rap', 'Är personen rappare?'), tag('band', 'Är personen mest känd från ett band?'), tag('gitarr', 'Förknippas personen med gitarr?'), tag('piano', 'Förknippas personen med piano?'), tag('esc', 'Har personen vunnit Eurovision?'), tag('dj', 'Är personen dj?'), { id: 'ett', text: 'Är namnet bara ett ord?', test: (x) => !x.name.includes(' ') }] },
  { id: 'skadisar', name: 'Skådisar', icon: 'film', people: SKADISAR, questions: [woman, SE, US, GB, before(1940), before(1960), before(1970), since(1980), tag('oscar', 'Har personen vunnit en Oscar för en roll?'), tag('marvel', 'Har personen haft en stor roll i en Marvelfilm?'), tag('bond', 'Har personen varit med i en Bondfilm?'), tag('sw', 'Har personen varit med i Star Wars?'), tag('hp', 'Har personen varit med i Harry Potter?'), tag('titanic', 'Har personen varit med i Titanic?'), tag('pirat', 'Har personen varit med i Pirates of the Caribbean?'), tag('rap', 'Är personen också rappare?')] },
  { id: 'svenskar', name: 'Svenska kändisar', people: SVENSKAR, questions: [woman, before(1930), before(1950), before(1970), since(1980), since(1990), tag('musik', 'Är personen mest känd för musik?'), tag('film', 'Är personen mest känd från film?'), tag('tv', 'Är personen mest känd som programledare?'), tag('humor', 'Är personen mest känd som komiker?'), tag('idrott', 'Är personen mest känd för idrott?'), tag('bok', 'Är personen mest känd som författare?'), tag('kung', 'Är personen kunglig?'), tag('esc', 'Har personen tävlat i Eurovision?'), tag('duo', 'Är personen känd som halva av en duo?')] },
  { id: 'idrott', name: 'Idrottare', people: IDROTT, questions: [woman, SE, US, before(1950), before(1970), before(1980), since(1990), tag('fotboll', 'Är sporten fotboll?'), tag('tennis', 'Är sporten tennis?'), tag('fri', 'Är sporten friidrott?'), tag('golf', 'Är sporten golf?'), tag('sim', 'Är sporten simning?'), tag('vinter', 'Är det en vintersport?'), tag('os', 'Har personen vunnit OS-guld?'), tag('vm', 'Har personen vunnit fotbolls-VM?')] },
];
/** Frågor som stämmer på alla eller ingen tas bort. */
export const DECKS = ALL.map((d) => ({ ...d, questions: d.questions.filter((q) => { const n = d.people.filter((p) => q.test(p)).length; return n > 0 && n < d.people.length; }) }));
export const deckOf = (id?: string): Deck => DECKS.find((d) => d.id === id) ?? DECKS[0];
