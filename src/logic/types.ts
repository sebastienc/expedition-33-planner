export type Stats = [health: number, defense: number, speed: number, crit: number];

export interface Picto {
  id: string;
  name: string;
  /** Lumina point cost */
  cost: number;
  effect: string;
  /** Stats by Picto level, as given in the data */
  stats: Record<string, number[]>;
}

export type Goal = 'damage' | 'survival' | 'tempo' | 'balanced';

export const GOALS: Record<Goal, string> = {
  damage: 'Hit hardest',
  survival: 'Stay alive',
  tempo: 'More AP and turns',
  balanced: 'Balanced',
};

export const CHARACTERS = ['Gustave', 'Lune', 'Maelle', 'Sciel', 'Verso', 'Monoco'] as const;
export type CharacterName = (typeof CHARACTERS)[number];

export interface Member {
  name: CharacterName;
  /** Lumina points this character has */
  points: number;
  goal: Goal;
}

export interface Owned {
  /** You have found the Picto */
  found: boolean;
  /** Its Lumina is learned (4 battles won while wearing it) */
  learned: boolean;
  level: number;
}

export type Inventory = Record<string, Owned>;
