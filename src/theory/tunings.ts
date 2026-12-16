export type TuningFamily = 'guitar' | 'bass';
export type Tuning = { id: string; name: string; notes: number[] };

export const TUNINGS: Record<TuningFamily, Tuning[]> = {
  guitar: [
    { id: 'standard', name: 'Estándar', notes: [40, 45, 50, 55, 59, 64] },
    { id: 'dropD', name: 'Drop D', notes: [38, 45, 50, 55, 59, 64] },
    { id: 'dadgad', name: 'DADGAD', notes: [38, 45, 50, 55, 57, 62] },
    { id: 'openG', name: 'Open G', notes: [38, 43, 50, 55, 59, 62] },
    { id: 'openD', name: 'Open D', notes: [38, 45, 50, 54, 57, 62] },
    { id: 'openE', name: 'Open E', notes: [40, 47, 52, 56, 59, 64] },
    { id: 'halfDown', name: 'Medio tono abajo', notes: [39, 44, 49, 54, 58, 63] },
    { id: 'wholeDown', name: 'Un tono abajo', notes: [38, 43, 48, 53, 57, 62] },
    { id: 'dropC', name: 'Drop C', notes: [36, 43, 48, 53, 57, 62] },
  ],
  bass: [
    { id: 'standard', name: 'Estándar', notes: [28, 33, 38, 43] },
    { id: 'dropD', name: 'Drop D', notes: [26, 33, 38, 43] },
    { id: 'halfDown', name: 'Medio tono abajo', notes: [27, 32, 37, 42] },
  ],
};
