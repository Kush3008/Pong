export type Vec2 = { x: number; y: number };

export type Settings = {
  baseBallSpeed: number;
  targetScore: number;
  sfx: boolean;
  music: boolean;
};

export type PlayerId = 0 | 1;

export type GameMode = 'menu' | 'local' | 'online' | 'ai';

export type CardRarity = 'common' | 'rare' | 'epic';

export type OnlineRole = 'host' | 'join';
