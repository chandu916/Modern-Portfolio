import { Bone, Group, Matrix4, Mesh, Quaternion, SkinnedMesh, Vector3 } from "three";
import { createEyes } from "./eyes";
import { clamp, mix, smooth, type Pose } from "./routine";

const { sin, cos, PI } = Math;
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const zAxis = v(0, 0, 1);

// Resolve a two-link chain onto a contact point. Projecting the elbow/knee
// pole into the bend plane lets us keep the original lengths at every pose.
function limb(upper: Bone, lower: Bone, tip: Bone) {
  const first = lower.position.clone().normalize(), second = tip.position.clone().normalize();
  const a = lower.position.length(), b = tip.position.length();
  function aim(bone: Bone, from: Vector3, to: Vector3) {
    to.applyQuaternion(bone.parent!.getWorldQuaternion(new Quaternion()).invert());
    bone.quaternion.setFromUnitVectors(from, to.normalize());
  }
  return (target: Vector3, pole: Vector3) => {
    const direction = target.sub(upper.getWorldPosition(v()));
    const d = Math.min(a + b - .004, Math.max(.14, direction.length()));
    direction.normalize();
    const projection = (a * a - b * b + d * d) / (2 * d);
    const joint = pole.addScaledVector(direction, -pole.dot(direction)).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - projection * projection)))
      .addScaledVector(direction, projection);
    aim(upper, first, joint.clone());
    aim(lower, second, direction.multiplyScalar(d).sub(joint));
  };
}

function orientPalm(forward: Vector3, palm: Vector3, side: number) {
  const y = forward.normalize().negate();
  const z = palm.multiplyScalar(-side).cross(y).normalize();
  const x = y.clone().cross(z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

function armRig(bones: Record<string, Bone>, suffix: string, s: number) {
  const arm = bones["upperArm" + suffix], elbow = bones["forearm" + suffix], wrist = bones["hand" + suffix];
  const solve = limb(arm, elbow, wrist);
  const fingers = ["index", "middle", "ring", "pinky"].map(key =>
    [1, 2, 3].map(i => bones[key + i + suffix]));
  const thumb = bones["thumb1" + suffix];

  return (p: Pose, grip: Vector3, glasses: Group, depart: number, swing: number, lying: number) => {
    const { time: t, reach, lift, code } = p;
    const hello = s > 0 ? p.wave : 0;
    const turning = sin(t * 8.1 - .9);
    const tap = sin(t * 14.6 + s * PI / 2);
    const grab = s < 0 ? reach : smooth(.36, .85, lift);
    const typing = v(.12 + s * (.4 + .04 * sin(t * 3.7)), -2.34 + .036 * tap, 1.11 + .043 * sin(t * 4 + s));
    const target = v(s * .84, -2.4, 1.14).lerp(typing, code)
      .lerp(v(1.53 + .13 * turning, -.73 + .046 * cos(7 * t), .61), hello)
      .lerp(grip, grab);
    const pole = v(1.21 * s, -1.55, -.79).lerp(v(.43, -1.5, .04), hello);
    const palm = orientPalm(v(-.26 * s, -.053, 1), v(-.2 * s, -1, 0), s);
    palm.slerp(orientPalm(v(-s * .18, -.12 - .062 * tap, 1), v(0, -1, 0), s), code);
    palm.slerp(orientPalm(v(.32 * sin(t * 8.1 - 1.49), 1, .04), v(-.2, -.08, 1), s), hello);
    palm.slerp(orientPalm(v(-.22 * s, -.16, 1), v(-.24 * s, -1, -.15), s), grab);
    palm.slerp(orientPalm(v(-s * .44, .8, .53), v(-s * .97, 0, -.36), s), p.open);
    const takeOff = s > 0 ? smooth(.02, .31, p.glasses) * smooth(1, .82, p.glasses) : 0;
    if (takeOff) {
      const lower = smooth(.44, .85, p.glasses);
      const temple = v(.476, -.04, .47).applyQuaternion(glasses.quaternion).add(glasses.position);
      target.lerp(temple.add(v(.36, mix(-.41, .23, lower), mix(.04, -.37, lower))), takeOff);
      const hold = orientPalm(v(-.52, .83, -.15), v(-1, 0, -.26), s);
      hold.slerp(orientPalm(v(-.46, -.3, .82), v(-.5, -1, 0), s), lower);
      palm.slerp(hold, takeOff);
    }
    solve(target, pole);
    wrist.quaternion.copy(elbow.getWorldQuaternion(new Quaternion()).invert().multiply(palm));
    // Ease the arms off the table into opposing swings, then fold them
    // across the chest while settling on the pillow.
    if (depart) {
      const rotation = (x: number, y: number, z: number) => {
        const bone = arm.rotation.clone().set(x, y, z);
        return new Quaternion().setFromEuler(bone);
      };
      arm.quaternion.slerp(rotation(s * swing + .08, 0, .025 * s), depart);
      elbow.quaternion.slerp(rotation(-.13 - .14 * Math.abs(swing), 0, -.06 * s), depart);
      wrist.quaternion.slerp(rotation(0, 0, 0), depart);
      arm.quaternion.slerp(rotation(-.24, -.16 * s, -.035 * s), lying);
      elbow.quaternion.slerp(rotation(-1.19, -.75 * s, -1.05 * s), lying);
      wrist.quaternion.slerp(rotation(.06, -.42 * s, -.21 * s), lying);
    }

    fingers.forEach(([base, mid, end], i) => {
      const press = code * Math.max(0, sin(17 * t + 2.83 * i + s * 3)) ** 3;
      const curl = .08 + i * .023 + grab * .21 + takeOff * .28 - hello * .32 + depart * .11;
      base.rotation.set((i - 1.5) * (.034 + hello * .119), 0, -s * (curl + press * .19));
      mid.rotation.z = -s * (curl + press * .21);
      end.rotation.z = -s * (curl * .64 + press * .15);
    });
    thumb.rotation.x = hello * -.44 + grab * .28;
    thumb.rotation.z = s * (.29 * hello - .39 * grab);
  };
}

// The three frame materials are rigid in the exported rig. Use their bind
// coordinates in a single prop so it can move continuously between the
// head, his left hand and the laptop, in both directions.
function eyewear(model: Group) {
  const glasses = new Group();
  model.traverse(mesh => {
    if (mesh instanceof SkinnedMesh &&
        ["Dark titanium", "Optical glass", "Brushed gold"].includes(mesh.material.name)) {
      mesh.visible = false;
      glasses.add(new Mesh(mesh.geometry, mesh.material));
    }
  });
  model.add(glasses);
  return (head: Bone, g: number) => {
    const remove = smooth(.295, .56, g);
    const lower = smooth(.48, .855, g);
    const flat = new Quaternion().setFromAxisAngle(v(0, 1, 0), .12);
    head.getWorldQuaternion(glasses.quaternion);
    glasses.position.set(0, .42, .08).applyQuaternion(glasses.quaternion).add(head.getWorldPosition(v()));
    glasses.position.z += remove * .96;
    glasses.position.lerp(v(.12, -2.265, 1.324), lower);
    glasses.quaternion.slerp(flat, lower);
    return glasses;
  };
}

// His anatomical left is +X when facing the visitor. The path passes
// behind the desk, clears the lamp, then curves to the near edge of the bed.
function path(step: number) {
  const k = clamp(step / 10);
  return v(11.82 * k, 0, -.93 + 3.75 * smooth(.268, .652, k));
}

export function createMotion(model: Group) {
  const bones: Record<string, Bone> = {};
  model.traverse(node => { if (node instanceof Bone) bones[node.name] = node; });
  const eyes = createEyes(model);
  const placeGlasses = eyewear(model);
  const { hips, spine, chest, neck, head } = bones;
  const limbs = ["L", "R"].map((suffix, index) => {
    const s = index ? -1 : 1;
    const thigh = bones["thigh" + suffix], shin = bones["shin" + suffix], foot = bones["foot" + suffix];
    return { s, thigh, shin, foot, leg: limb(thigh, shin, foot), arm: armRig(bones, suffix, s) };
  });

  return (p: Pose, grip: (s: number) => Vector3) => {
    const { bed: t, time, returning, wave, code, reach, lift, open, lookX, lookY } = p;
    const leave = smooth(.03, .79, t);
    const rise = smooth(.54, 1.56, t);
    const sit = smooth(5.94, 6.96, t);
    const lie = smooth(7.03, 8.68, t);
    const asleep = smooth(8.2, 8.94, t);
    const awake = 1 - leave;
    const standing = rise - sit;
    const stride = clamp((t - 1.62) / 4.24) * 10;
    const progress = path(stride);
    const walk = smooth(1.31, 1.86, t) * smooth(6.2, 5.66, t);
    const step = Math.sin(stride * PI) * walk;
    const swing = Math.cos(PI * stride) * walk;
    const heading = (returning ? -PI / 2 : PI / 2)
      - .76 * smooth(2.6, 3.22, t) * smooth(4.68, 4.01, t);
    const yaw = heading * (smooth(1.12, 1.99, t) - smooth(5.45, 6.39, t));
    const bend = Math.sin(PI * standing);
    const tilt = Math.sin(PI * lie);
    const breath = Math.sin(time * (1.92 - .41 * asleep)) * .009;
    const grab = reach - lift;
    const hipY = -3.76 + 1.41 * standing + .145 * sit + .076 * step * step;
    hips.position.set(progress.x, hipY + breath + .24 * lie, progress.z * leave - .09 * bend - 1.5 * sit - 1.37 * lie);
    hips.rotation.set(0, yaw, -.031 * step - 1.535 * lie, "ZXY");
    spine.rotation.set(.21 * bend + .065 * code + .07 * grab, -.24 * grab, .094 * grab - .046 * tilt);
    chest.rotation.set(.135 * bend + .035 * code + .045 * reach + breath, .098 * swing - .28 * grab + .09 * lookX * awake,
      -.032 * wave + .014 * step + .058 * grab);
    const gazeX = (lookX * .48 - .34 * grab + open * .056 * sin(3.2 * time)
      + code * (.044 * sin(2.07 * time) + .045)) * awake;
    const gazeY = (-lookY * .27 + .29 * code + .41 * reach - .068 * open
      + wave * .053 * sin(5 * time)) * awake;
    const lead = heading * .37 * (smooth(.39, 1.3, t) - smooth(1.36, 1.97, t));
    neck.rotation.set(.33 * gazeY + .042 * walk, gazeX * .3 + lead * .35, -.02 * wave);
    head.rotation.set(.67 * gazeY + .093 * sit + .02 * step + .22 * sin(PI * smooth(.41, 1, p.glasses)), gazeX * .7 + lead * .65 - .108 * lie,
      .034 * lookX * awake + .04 * wave - .018 * sin(2.2 * time) * awake + .085 * lie, "YXZ");
    eyes(Math.max(p.blink, asleep), .96 * gazeX + .3 * lookX * awake, -.16 - gazeY * 1.7);

    const glasses = placeGlasses(head, p.glasses);
    for (const { s, thigh, shin, foot, leg, arm } of limbs) {
      // While the swing foot advances the stance foot stays on the floor.
      const start = 2 * Math.floor((stride + (s > 0 ? 0 : 1)) / 2) - (s > 0 ? 0 : 1);
      const phase = clamp(stride - start);
      const travel = path(start).lerp(path(start + 2), smooth(0, 1, phase));
      travel.x += .37 * s * cos(yaw);
      travel.z -= .37 * s * sin(yaw);
      travel.y = -5.54 + .30 * sin(PI * phase);
      const target = v(.48 * s, -5.54, hips.position.z + 1.49 - .83 * bend);
      target.x += progress.x;
      target.lerp(travel, standing);
      leg(target, v(sin(yaw), .62, cos(yaw)));
      foot.quaternion.copy(shin.getWorldQuaternion(new Quaternion()).invert())
        .multiply(new Quaternion().setFromAxisAngle(v(0, 1, 0), yaw));
      thigh.quaternion.slerp(new Quaternion().setFromAxisAngle(v(1, 0, 0), s > 0 ? -.44 : -.16), lie);
      shin.quaternion.slerp(new Quaternion().setFromAxisAngle(v(1, 0, 0), .41), lie);
      foot.quaternion.slerp(new Quaternion().setFromAxisAngle(zAxis, .08 * s), lie);
      arm(p, grip(s), glasses, leave, .43 * swing, smooth(6.42, 7.85, t));
    }
    return { leave, lie, asleep, walk, progress, sit };
  };
}
