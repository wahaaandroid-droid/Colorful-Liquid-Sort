import { Suspense, useEffect, useMemo, useRef, useCallback } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, ContactShadows, Float } from "@react-three/drei";
import { Color, Group, Vector3 } from "three";
import { useSpring } from "@react-spring/three";

import { GlassTestTube } from "../components/GlassTestTube";
import { LiquidInstanced } from "../components/LiquidInstanced";
import { PhysicsBridge } from "../physics/PhysicsBridge";
import {
  PARTICLE_COUNT,
  PARTICLE_RADIUS,
  TUBE_HEIGHT,
  TUBE_INNER_RADIUS,
  TUBE_WALL,
} from "../constants";
import { gravityInTubeFrame } from "../utils/tubeGravity";

const isMobile = typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

function SceneBody() {
  const bridge = useMemo(() => new PhysicsBridge(), []);
  const positionsRef = useRef<Float32Array>(new Float32Array(PARTICLE_COUNT * 3));
  const ready = useRef(false);
  const lastPour = useRef(0);
  const tubeRef = useRef<Group>(null);

  const target = useRef({ rx: 0, rz: 0 });
  const dragging = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });

  const [springs, api] = useSpring(() => ({
    rx: 0,
    rz: 0,
    config: { mass: 1.35, tension: 92, friction: 23 },
  }));

  const viscosity = 0.22;
  const scoreRef = useRef(0);
  const { clock, gl } = useThree();

  useEffect(() => {
    const unsub = bridge.onPositions((buf) => {
      positionsRef.current = buf;
    });
    bridge
      .init({
        maxParticles: PARTICLE_COUNT,
        particleRadius: PARTICLE_RADIUS,
        tubeInnerRadius: TUBE_INNER_RADIUS,
        tubeHeight: TUBE_HEIGHT,
        wallThickness: TUBE_WALL,
        substeps: isMobile ? 2 : 3,
      })
      .then(() => {
        ready.current = true;
      });
    return () => {
      unsub();
      bridge.terminate();
    };
  }, [bridge]);

  const onPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      dragging.current = true;
      gl.domElement.setPointerCapture(e.nativeEvent.pointerId);
      lastPointer.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
    },
    [gl],
  );

  const onPointerUp = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      dragging.current = false;
      try {
        gl.domElement.releasePointerCapture(e.nativeEvent.pointerId);
      } catch {
        /* ignore */
      }
      target.current = { rx: 0, rz: 0 };
      api.start({ rx: 0, rz: 0 });
    },
    [api, gl],
  );

  const onPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!dragging.current) return;
      const dx = (e.nativeEvent.clientX - lastPointer.current.x) * 0.0055;
      const dy = (e.nativeEvent.clientY - lastPointer.current.y) * 0.0055;
      lastPointer.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
      const maxT = 0.85;
      target.current.rx = Math.max(-maxT, Math.min(maxT, target.current.rx + dy));
      target.current.rz = Math.max(-maxT, Math.min(maxT, target.current.rz + dx));
      api.start({ rx: target.current.rx, rz: target.current.rz });
    },
    [api],
  );

  useFrame(() => {
    const rx = springs.rx.get();
    const rz = springs.rz.get();
    if (tubeRef.current) {
      tubeRef.current.rotation.x = rx;
      tubeRef.current.rotation.z = rz;
    }
    if (!ready.current) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const g = gravityInTubeFrame(rx, rz, 9.81);

    const tilt = Math.hypot(rx, rz);
    const pour = Math.pow(Math.min(1, tilt / 0.35), 1.6);
    const baseSpawn = isMobile ? 5 : 8;
    const spawnBudget = Math.min(22, Math.floor(baseSpawn + pour * 34));

    const speed = new Vector3(g[0], g[1], g[2]).length();
    const jitter = Math.abs(speed - lastPour.current);
    lastPour.current = speed;
    void jitter;

    bridge.step({
      dt,
      gravity: g,
      spawnBudget,
      viscosity: viscosity + scoreRef.current * 0.0008,
    });
  });

  return (
    <>
      <color attach="background" args={["#06080e"]} />
      <fog attach="fog" args={["#06080e", 6, 19]} />

      <ambientLight intensity={0.18} color="#b8cfff" />
      <pointLight position={[-2.2, 3.2, 2.4]} intensity={1.35} color="#ffd8b4" distance={14} decay={2} castShadow />
      <pointLight position={[2.4, 2.1, -1.8]} intensity={0.85} color="#6ecbff" distance={12} decay={2} />
      <spotLight
        position={[0, 4.2, 0.6]}
        angle={0.45}
        penumbra={0.85}
        intensity={0.55}
        color="#7af0d2"
        castShadow
        shadow-mapSize-width={768}
        shadow-mapSize-height={768}
      />

      <group
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerUp}
      >
        <Float speed={0.35} rotationIntensity={0.08} floatIntensity={0.12}>
          <group ref={tubeRef}>
            <GlassTestTube samples={isMobile ? 4 : 7} />
            <LiquidInstanced count={PARTICLE_COUNT} positionsRef={positionsRef} liquidColor="#38e8cf" emissiveCaustic="#174a5a" />
          </group>
        </Float>
      </group>

      <ContactShadows opacity={0.45} scale={9} blur={2.4} far={4.5} color="#1a5088" position={[0, -0.02, 0]} />

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#0a0d14" roughness={0.92} metalness={0.05} />
      </mesh>
    </>
  );
}

function Env() {
  return <Environment preset="city" environmentIntensity={0.85} />;
}

export function LiquidLabScene() {
  return (
    <div style={{ position: "fixed", inset: 0, touchAction: "none" }}>
      <Canvas
        shadows
        camera={{ position: [0, 1.35, 3.35], fov: 38, near: 0.08, far: 80 }}
        gl={{ antialias: !isMobile, alpha: false, powerPreference: "high-performance" }}
        dpr={isMobile ? [1, 1.35] : [1, 1.75]}
        onCreated={({ scene }) => {
          scene.background = new Color("#06080e");
        }}
      >
        <Suspense fallback={null}>
          <Env />
          <SceneBody />
        </Suspense>
      </Canvas>
      <div
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 18,
          color: "rgba(230,244,255,0.82)",
          fontFamily: "system-ui, sans-serif",
          fontSize: 13,
          lineHeight: 1.45,
          pointerEvents: "none",
          textShadow: "0 1px 2px rgba(0,0,0,0.65)",
        }}
      >
        ドラッグで試験管を傾け、液体が粒として注入・流動します（物理は Web Worker / Rapier）。フェーズ2で無限コンベア・音・触覚を接続予定。
      </div>
    </div>
  );
}
