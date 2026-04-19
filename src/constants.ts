/** iPhone 向けに粒子数を抑えつつ、デスクトップでは少し多め */
export const PARTICLE_COUNT = typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 520 : 780;

export const PARTICLE_RADIUS = 0.038;
export const TUBE_INNER_RADIUS = 0.42;
export const TUBE_HEIGHT = 2.15;
export const TUBE_WALL = 0.045;
