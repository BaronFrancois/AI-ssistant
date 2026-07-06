// UX Lab — composants factices déposables sur le calque.
import type { ComponentVariant } from './types';

export interface PaletteItem {
  variant: ComponentVariant;
  label: string;
  /** Icône material-symbols (l'app charge déjà cette police). */
  icon: string;
  defaultText: string;
  defaultSize: { w: number; h: number };
}

export const PALETTE: PaletteItem[] = [
  { variant: 'button', label: 'Bouton', icon: 'smart_button', defaultText: 'Action', defaultSize: { w: 130, h: 40 } },
  { variant: 'input', label: 'Champ', icon: 'edit_note', defaultText: 'Saisir…', defaultSize: { w: 220, h: 40 } },
  { variant: 'card', label: 'Carte', icon: 'dashboard', defaultText: 'Titre de la carte', defaultSize: { w: 240, h: 150 } },
  { variant: 'note', label: 'Note', icon: 'sticky_note_2', defaultText: 'Remarque…', defaultSize: { w: 200, h: 130 } },
  { variant: 'panel', label: 'Panneau', icon: 'splitscreen', defaultText: 'Panneau', defaultSize: { w: 300, h: 220 } },
];

export function paletteItem(variant: ComponentVariant): PaletteItem {
  return PALETTE.find((p) => p.variant === variant) ?? PALETTE[0];
}
