import { Euler, Quaternion, Vector3 } from "three";

const q = new Quaternion();
const e = new Euler();
const v = new Vector3();

/** 試験管ローカル座標系での重力（ワールド Y 下向きを管の姿勢で戻す） */
export function gravityInTubeFrame(tiltX: number, tiltZ: number, strength = 9.81): [number, number, number] {
  e.set(tiltX, 0, tiltZ, "XYZ");
  q.setFromEuler(e);
  v.set(0, -strength, 0);
  v.applyQuaternion(q.clone().invert());
  return [v.x, v.y, v.z];
}
