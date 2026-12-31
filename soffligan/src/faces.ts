export interface Face {
  name: string; sex: 'k' | 'm'; hair: 'svart' | 'brunt' | 'blont' | 'rött' | 'grått'; style: 'kort' | 'långt' | 'lockigt' | 'flint';
  eyes: 'blå' | 'bruna'; glasses?: 1; hat?: 1; beard?: 1; tache?: 1; ears?: 1; freckles?: 1; skin: number;
}
const f = (name: string, sex: any, hair: any, style: any, eyes: any, skin: number, extra = ''): Face =>
  ({ name, sex, hair, style, eyes, skin, ...Object.fromEntries(extra.split(' ').filter(Boolean).map((k) => [k, 1])) });

export const FACES: Face[] = [
  f('Agda', 'k', 'grått', 'lockigt', 'blå', 0, 'glasses ears'),
  f('Bosse', 'm', 'grått', 'flint', 'blå', 1, 'tache'),
  f('Carin', 'k', 'blont', 'långt', 'blå', 0, 'freckles'),
  f('Dante', 'm', 'svart', 'lockigt', 'bruna', 3, 'beard'),
  f('Elsie', 'k', 'rött', 'lockigt', 'blå', 0, 'freckles hat'),
  f('Folke', 'm', 'brunt', 'kort', 'bruna', 1, 'glasses hat'),
  f('Greta', 'k', 'brunt', 'långt', 'bruna', 1, 'ears'),
  f('Hasse', 'm', 'blont', 'kort', 'blå', 0, 'beard tache'),
  f('Imani', 'k', 'svart', 'lockigt', 'bruna', 4, 'ears glasses'),
  f('Jerker', 'm', 'rött', 'flint', 'bruna', 0, 'beard glasses'),
  f('Kaisa', 'k', 'svart', 'kort', 'blå', 1, 'hat'),
  f('Lelle', 'm', 'svart', 'långt', 'bruna', 2, 'tache hat'),
  f('Maj', 'k', 'grått', 'kort', 'bruna', 1, 'ears'),
  f('Noor', 'k', 'svart', 'långt', 'bruna', 3, 'glasses'),
  f('Ove', 'm', 'grått', 'kort', 'bruna', 0, 'glasses tache'),
  f('Petra', 'k', 'rött', 'kort', 'bruna', 0, 'glasses ears'),
  f('Quang', 'm', 'svart', 'kort', 'bruna', 1, 'freckles'),
  f('Rune', 'm', 'brunt', 'flint', 'blå', 1, 'hat beard'),
  f('Siri', 'k', 'blont', 'kort', 'bruna', 2, 'hat ears'),
  f('Tage', 'm', 'blont', 'lockigt', 'blå', 0, 'glasses freckles'),
  f('Ulla', 'k', 'blont', 'lockigt', 'bruna', 1, 'hat glasses'),
  f('Viggo', 'm', 'rött', 'långt', 'blå', 0, 'beard freckles'),
  f('Yusuf', 'm', 'brunt', 'lockigt', 'bruna', 3, 'tache'),
  f('Åsa', 'k', 'brunt', 'långt', 'blå', 0, 'hat freckles'),
];

export const QUESTIONS: { id: string; text: string; test: (f: Face) => boolean }[] = [
  { id: 'kvinna', text: 'Är det en kvinna?', test: (f) => f.sex === 'k' },
  { id: 'glasses', text: 'Har personen glasögon?', test: (f) => !!f.glasses },
  { id: 'hat', text: 'Har personen något på huvudet?', test: (f) => !!f.hat },
  { id: 'beard', text: 'Har personen skägg?', test: (f) => !!f.beard },
  { id: 'tache', text: 'Har personen mustasch?', test: (f) => !!f.tache },
  { id: 'ears', text: 'Har personen örhängen?', test: (f) => !!f.ears },
  { id: 'freckles', text: 'Har personen fräknar?', test: (f) => !!f.freckles },
  { id: 'blue', text: 'Har personen blå ögon?', test: (f) => f.eyes === 'blå' },
  ...(['svart', 'brunt', 'blont', 'rött', 'grått'] as const).map((h) => ({ id: 'h-' + h, text: `Har personen ${h} hår?`, test: (f: Face) => f.hair === h })),
  { id: 's-långt', text: 'Har personen långt hår?', test: (f) => f.style === 'långt' },
  { id: 's-lockigt', text: 'Har personen lockigt hår?', test: (f) => f.style === 'lockigt' },
  { id: 's-flint', text: 'Är personen flintskallig?', test: (f) => f.style === 'flint' },
];
