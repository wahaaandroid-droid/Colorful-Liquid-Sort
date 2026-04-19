import { useEffect, useMemo, useRef } from "react";
import { Color, CylinderGeometry, Group, TorusGeometry } from "three";
import { MeshTransmissionMaterial, RoundedBox } from "@react-three/drei";

import { TUBE_HEIGHT, TUBE_INNER_RADIUS, TUBE_WALL } from "../constants";

type Props = {
  tint?: string;
  /** 伝達マテリアルのサンプル数（モバイルは下げる） */
  samples?: number;
};

export function GlassTestTube({ tint = "#e6f2ff", samples = 6 }: Props) {
  const root = useRef<Group>(null);
  const outerR = TUBE_INNER_RADIUS + TUBE_WALL;
  const bgColor = useMemo(() => new Color("#070910"), []);

  const { bodyGeom, rimGeom } = useMemo(() => {
    return {
      bodyGeom: new CylinderGeometry(outerR, outerR * 0.92, TUBE_HEIGHT, 52, 1, false),
      rimGeom: new TorusGeometry(outerR * 0.985, TUBE_WALL * 0.34, 10, 44),
    };
  }, [outerR]);

  useEffect(() => {
    return () => {
      bodyGeom.dispose();
      rimGeom.dispose();
    };
  }, [bodyGeom, rimGeom]);

  return (
    <group ref={root} position={[0, TUBE_HEIGHT * 0.5, 0]}>
      <mesh castShadow receiveShadow geometry={bodyGeom}>
        <MeshTransmissionMaterial
          backside
          samples={samples}
          resolution={320}
          transmission={0.97}
          roughness={0.085}
          thickness={TUBE_WALL * 1.75}
          ior={1.48}
          chromaticAberration={0.028}
          anisotropicBlur={0.1}
          distortion={0.06}
          distortionScale={0.3}
          temporalDistortion={0.015}
          color={tint}
          background={bgColor}
        />
      </mesh>
      <mesh position={[0, TUBE_HEIGHT * 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={rimGeom} castShadow>
        <MeshTransmissionMaterial
          backside
          samples={Math.max(4, samples - 2)}
          resolution={240}
          transmission={0.95}
          roughness={0.1}
          thickness={TUBE_WALL * 1.1}
          ior={1.48}
          color={tint}
          background={bgColor}
        />
      </mesh>
      <RoundedBox args={[outerR * 1.32, TUBE_WALL * 1.15, outerR * 1.32]} radius={0.035} position={[0, -TUBE_HEIGHT * 0.5 + TUBE_WALL * 0.5, 0]} castShadow>
        <meshPhysicalMaterial
          color={tint}
          transmission={0.82}
          thickness={0.55}
          roughness={0.18}
          metalness={0}
          ior={1.47}
          clearcoat={0.55}
          clearcoatRoughness={0.22}
          envMapIntensity={1.1}
        />
      </RoundedBox>
    </group>
  );
}
