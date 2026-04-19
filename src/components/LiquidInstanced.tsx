import { useLayoutEffect, useMemo, useRef } from "react";
import { InstancedMesh, Object3D, SphereGeometry, Color, DynamicDrawUsage, MeshPhysicalMaterial } from "three";
import { useFrame } from "@react-three/fiber";

import { PARTICLE_RADIUS } from "../constants";

type Props = {
  count: number;
  positionsRef: React.MutableRefObject<Float32Array>;
  liquidColor?: string;
  emissiveCaustic?: string;
};

const o = new Object3D();

/**
 * InstancedMesh + MeshPhysicalMaterial（屈折・減衰・クリアコート）
 * メタボール風の「溶け合い」は重なり＋半透明で近似（後段で専用シェーダー化可能）
 */
export function LiquidInstanced({ count, positionsRef, liquidColor = "#3af0c8", emissiveCaustic = "#1a5060" }: Props) {
  const meshRef = useRef<InstancedMesh>(null);
  const geom = useMemo(() => new SphereGeometry(PARTICLE_RADIUS, 10, 10), []);

  const mat = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: new Color(liquidColor),
        emissive: new Color(emissiveCaustic),
        emissiveIntensity: 0.18,
        transmission: 0.78,
        thickness: 0.55,
        roughness: 0.11,
        metalness: 0,
        ior: 1.33,
        transparent: true,
        opacity: 0.92,
        attenuationColor: new Color(liquidColor),
        attenuationDistance: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.2,
      }),
    [emissiveCaustic, liquidColor],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = count;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }, [count]);

  useLayoutEffect(() => {
    mat.color.set(liquidColor);
    mat.emissive.set(emissiveCaustic);
    mat.attenuationColor.set(liquidColor);
    mat.needsUpdate = true;
  }, [mat, liquidColor, emissiveCaustic]);

  useLayoutEffect(() => {
    return () => {
      geom.dispose();
    };
  }, [geom]);

  useLayoutEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  useFrame(() => {
    const mesh = meshRef.current;
    const buf = positionsRef.current;
    if (!mesh || !buf || buf.length < count * 3) return;
    for (let i = 0; i < count; i++) {
      const y = buf[i * 3 + 1];
      if (y < -500) {
        o.position.set(0, -9999, 0);
        o.scale.setScalar(0.0001);
      } else {
        o.position.set(buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2]);
        const squash = 1 + Math.sin(i * 12.9898) * 0.04;
        o.scale.setScalar(squash);
      }
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[geom, mat, count]} frustumCulled={false} castShadow receiveShadow />
  );
}
