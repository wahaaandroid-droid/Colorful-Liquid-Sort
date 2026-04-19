export type PhysicsInitPayload = {
  maxParticles: number;
  particleRadius: number;
  tubeInnerRadius: number;
  tubeHeight: number;
  wallThickness: number;
  substeps: number;
};

export type PhysicsStepPayload = {
  dt: number;
  gravity: [number, number, number];
  /** 1フレームあたりの新規スポーン数（注入） */
  spawnBudget: number;
  /** 粘性: 0〜1。高いほど線形減衰が強い */
  viscosity: number;
};

export type PhysicsOutMessage =
  | { type: "ready" }
  | { type: "positions"; buffer: Float32Array }
  | { type: "error"; message: string };

export type PhysicsInMessage =
  | { type: "init"; payload: PhysicsInitPayload }
  | { type: "step"; payload: PhysicsStepPayload };
