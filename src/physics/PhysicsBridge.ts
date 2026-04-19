import type { PhysicsInitPayload, PhysicsInMessage, PhysicsOutMessage, PhysicsStepPayload } from "../workers/physicsTypes";

export class PhysicsBridge {
  private worker: Worker;
  private ready: Promise<void>;
  private resolveReady!: () => void;
  private posListeners = new Set<(buf: Float32Array) => void>();

  constructor() {
    this.ready = new Promise((r) => {
      this.resolveReady = r;
    });
    this.worker = new Worker(new URL("../workers/physics.worker.ts", import.meta.url), {
      type: "module",
    });
    this.worker.onmessage = (ev: MessageEvent<PhysicsOutMessage>) => {
      const d = ev.data;
      if (d.type === "ready") this.resolveReady();
      if (d.type === "positions") {
        for (const fn of this.posListeners) fn(d.buffer);
      }
      if (d.type === "error") console.error("[physics worker]", d.message);
    };
  }

  init(payload: PhysicsInitPayload) {
    const msg: PhysicsInMessage = { type: "init", payload };
    this.worker.postMessage(msg);
    return this.ready;
  }

  step(payload: PhysicsStepPayload) {
    const msg: PhysicsInMessage = { type: "step", payload };
    this.worker.postMessage(msg);
  }

  onPositions(cb: (buf: Float32Array) => void) {
    this.posListeners.add(cb);
    return () => this.posListeners.delete(cb);
  }

  terminate() {
    this.worker.terminate();
  }
}
