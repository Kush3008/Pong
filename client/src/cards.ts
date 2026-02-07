import type { PlayerId } from './types';

export type ModifierRuntime = {
  paddleScale: [number, number];
  paddleSpeedScale: [number, number];
  extraCurve: [number, number];
  shieldCharges: [number, number];
  magnet: [number, number];
  ghostCharges: [number, number];
  splitBallTimer: number;
  splitBallOwner: PlayerId | null;
  globalBallScale: number;
};

export type CardDefinition = {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic';
  description: string;
  apply: (runtime: ModifierRuntime, owner: PlayerId) => void;
};

export const cardPool: CardDefinition[] = [
  { id: 'longer-paddle', name: 'Longer Paddle', rarity: 'common', description: '+15% paddle length', apply: (r,o)=>{r.paddleScale[o]*=1.15;} },
  { id: 'faster-move', name: 'Quick Grip', rarity: 'common', description: '+20% paddle move speed', apply: (r,o)=>{r.paddleSpeedScale[o]*=1.2;} },
  { id: 'speed-up', name: 'Turbo Ball', rarity: 'rare', description: '+10% global ball speed', apply: (r)=>{r.globalBallScale*=1.1;} },
  { id: 'speed-down', name: 'Slow Weave', rarity: 'rare', description: '-8% global ball speed', apply: (r)=>{r.globalBallScale*=0.92;} },
  { id: 'curve-shot', name: 'Curve Shot', rarity: 'rare', description: 'More spin from paddle movement', apply: (r,o)=>{r.extraCurve[o]+=0.35;} },
  { id: 'ghost-ball', name: 'Ghost Ball', rarity: 'epic', description: 'Ball phases through one defense', apply: (r,o)=>{r.ghostCharges[o]+=1;} },
  { id: 'split-ball', name: 'Split Ball', rarity: 'epic', description: 'Spawn 2nd ball for 8s after next serve', apply: (r,o)=>{r.splitBallTimer=8; r.splitBallOwner=o;} },
  { id: 'shield', name: 'Shield', rarity: 'rare', description: 'Auto-block one goal', apply: (r,o)=>{r.shieldCharges[o]+=1;} },
  { id: 'magnet', name: 'Magnet Arc', rarity: 'epic', description: 'Slightly attracts ball toward your paddle', apply: (r,o)=>{r.magnet[o]+=0.22;} }
];

const rarityWeight: Record<CardDefinition['rarity'], number> = { common: 70, rare: 24, epic: 6 };

function pickWeighted(pool: CardDefinition[]): CardDefinition {
  const total = pool.reduce((sum, c) => sum + rarityWeight[c.rarity], 0);
  let roll = Math.random() * total;
  for (const c of pool) {
    roll -= rarityWeight[c.rarity];
    if (roll <= 0) return c;
  }
  return pool[0];
}

export function drawCards(count = 3): CardDefinition[] {
  const choices = new Set<string>();
  const result: CardDefinition[] = [];
  while (result.length < count) {
    const c = pickWeighted(cardPool);
    if (choices.has(c.id)) continue;
    choices.add(c.id);
    result.push(c);
  }
  return result;
}

export function initialModifiers(): ModifierRuntime {
  return {
    paddleScale: [1, 1],
    paddleSpeedScale: [1, 1],
    extraCurve: [0, 0],
    shieldCharges: [0, 0],
    magnet: [0, 0],
    ghostCharges: [0, 0],
    splitBallTimer: 0,
    splitBallOwner: null,
    globalBallScale: 1
  };
}
