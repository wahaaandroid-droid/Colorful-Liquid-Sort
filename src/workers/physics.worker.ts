/// <reference lib="webworker" />
import RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsInitPayload, PhysicsInMessage, PhysicsOutMessage, PhysicsStepPayload } from "./physicsTypes";

let world: RAPIER.World | null = null;
let particleBodies: RAPIER.RigidBody[] = [];
let maxParticles = 0;
let activeCount = 0;
let posBuffer = new Float32Array(0);

function post(msg: PhysicsOutMessage, transfer?: Transferable[]) {
  const w = self as DedicatedWorkerGlobalScope;
  if (transfer?.length) w.postMessage(msg, transfer);
  else w.postMessage(msg);
}

function buildTubeColliders(W: RAPIER.World, innerR: number, height: number, wallT: number) {
  const halfH = height * 0.5;
  const segments = 22;
  const radialHalf = wallT * 0.5;
  const tangentialHalf = (Math.PI * 2 * (innerR + radialHalf)) / segments * 0.5;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const cx = Math.cos(a) * (innerR + radialHalf);
    const cz = Math.sin(a) * (innerR + radialHalf);
    const qw = Math.cos(a * 0.5);
    const qy = Math.sin(a * 0.5);
    const body = W.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(cx, halfH, cz));
    W.createCollider(
      RAPIER.ColliderDesc.cuboid(radialHalf, halfH * 0.98, tangentialHalf)
        .setRotation({ w: qw, x: 0, y: qy, z: 0 })
        .setFriction(0.32)
        .setRestitution(0.04),
      body,
    );
  }
  const bottom = W.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0.025, 0));
  W.createCollider(
    RAPIER.ColliderDesc.cylinder(0.025, innerR * 0.96).setFriction(0.5).setRestitution(0.06),
    bottom,
  );
}

function init(payload: PhysicsInitPayload) {
  const { maxParticles: n, particleRadius: r, tubeInnerRadius, tubeHeight, wallThickness, substeps } = payload;
  maxParticles = n;
  activeCount = 0;
  particleBodies = [];

  world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.numSolverIterations = 8;
  world.integrationParameters.dt = 1 / 60;
  world.integrationParameters.numAdditionalFrictionIterations = 3;
  world.integrationParameters.numInternalPgsIterations = Math.max(1, Math.min(4, substeps));

  buildTubeColliders(world, tubeInnerRadius, tubeHeight, wallThickness);

  const jitter = r * 0.4;
  const spawnY = tubeHeight * 0.88;
  for (let i = 0; i < n; i++) {
    const ring = Math.floor(i / 48);
    const idx = i % 48;
    const a = (idx / 48) * Math.PI * 2 + ring * 0.17;
    const rad = Math.min(tubeInnerRadius - r * 2.4, ring * r * 2.2 + r * 2);
    const x = Math.cos(a) * rad + (Math.random() - 0.5) * jitter;
    const z = Math.sin(a) * rad + (Math.random() - 0.5) * jitter;
    const y = spawnY + ring * r * 1.6;
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinearDamping(0.1)
      .setAngularDamping(0.3)
      .setCanSleep(true);
    const body = world.createRigidBody(desc);
    world.createCollider(
      RAPIER.ColliderDesc.ball(r).setDensity(1.05).setFriction(0.26).setRestitution(0.07),
      body,
    );
    body.setEnabled(false);
    particleBodies.push(body);
  }

  posBuffer = new Float32Array(n * 3);
  post({ type: "ready" });
}

function step(payload: PhysicsStepPayload) {
  if (!world) return;
  const { dt, gravity, spawnBudget, viscosity } = payload;
  world.gravity = { x: gravity[0], y: gravity[1], z: gravity[2] };

  const linDamp = 0.06 + viscosity * 1.4;
  const angDamp = 0.18 + viscosity * 0.9;

  let spawned = 0;
  while (spawned < spawnBudget && activeCount < maxParticles) {
    const body = particleBodies[activeCount];
    body.setEnabled(true);
    body.setLinvel({ x: (Math.random() - 0.5) * 0.15, y: -0.35 - Math.random() * 0.2, z: (Math.random() - 0.5) * 0.15 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    body.setLinearDamping(linDamp);
    body.setAngularDamping(angDamp);
    activeCount += 1;
    spawned += 1;
  }

  for (let i = 0; i < activeCount; i++) {
    const b = particleBodies[i];
    b.setLinearDamping(linDamp);
    b.setAngularDamping(angDamp);
  }

  world.timestep = Math.min(1 / 30, Math.max(1 / 240, dt));
  world.step();

  const n = maxParticles;
  if (posBuffer.length !== n * 3) posBuffer = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    if (i < activeCount) {
      const t = particleBodies[i].translation();
      posBuffer[i * 3] = t.x;
      posBuffer[i * 3 + 1] = t.y;
      posBuffer[i * 3 + 2] = t.z;
    } else {
      posBuffer[i * 3] = 0;
      posBuffer[i * 3 + 1] = -999;
      posBuffer[i * 3 + 2] = 0;
    }
  }
  const out = posBuffer;
  posBuffer = new Float32Array(n * 3);
  post({ type: "positions", buffer: out }, [out.buffer]);
}

self.onmessage = async (ev: MessageEvent<PhysicsInMessage>) => {
  const msg = ev.data;
  try {
    if (msg.type === "init") {
      await RAPIER.init();
      init(msg.payload);
      return;
    }
    if (msg.type === "step") {
      step(msg.payload);
    }
  } catch (e) {
    post({ type: "error", message: String(e) });
  }
};
