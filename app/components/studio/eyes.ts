import { Color, type Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry } from "three";

// Match the eye sockets in scripts/avatar/face.mjs. Coordinates are in the
// original bind space, before head, neck or full-body rotation is applied.
const eyeX = .217;
const eyeY = -.069;
const radius = .164;
const halfWidth = .114;

function rim(u: number) {
  const height = Math.sqrt(Math.max(0, 1 - u * u));
  const base = eyeY - .029 + .009 * u - .006 * MathUtils.smoothstep(-u, .8, 1.05);
  const top = base + .085 * (1 + .085 * u) * height ** 1.28;
  const bottom = base - .012 * height;
  return { top, bottom };
}

function depth(dx: number, y: number) {
  return Math.sqrt(Math.max(0, radius ** 2 - dx ** 2 - (y - eyeY) ** 2));
}

// Slide each upper lid over the globe and tuck its upper edge into the
// orbital fold. The thin shell is attached to the head, independent of gaze.
function makeLid(eye: Object3D) {
  const side = Math.sign(eye.position.x);
  const geometry = new PlaneGeometry(2, 1, 44, 12);
  const { position } = geometry.attributes;
  const color = position.clone();
  const skin = new Color("#bc6d49");
  const shade = new Color("#853b2d");
  const profile = Array.from({ length: position.count }, (_, i) => {
    const u = position.getX(i);
    const t = position.getY(i) + .5;
    const { top, bottom } = rim(u * side);
    const pigment = skin.clone().lerp(shade, .31 * u ** 2 + .54 * (2 * t - 1) ** 2);
    color.setXYZ(i, pigment.r, pigment.g, pigment.b);
    return { dx: u * halfWidth, top, bottom, t, bulge: .01 + .006 * Math.sin(Math.PI * t) };
  });
  geometry.setAttribute("color", color);
  const lid = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: .57 }));
  lid.visible = false;
  lid.position.copy(eye.position);
  eye.parent!.add(lid);

  return (closed: number) => {
    lid.visible = closed > 0;
    if (!lid.visible) return;
    for (let i = 0; i < profile.length; i++) {
      const { dx, top, bottom, t, bulge } = profile[i];
      const leading = MathUtils.lerp(top + .001, bottom - .004, closed);
      const y = MathUtils.lerp(leading, top + .025, t);
      position.setXYZ(i, dx, y - eyeY, depth(dx, y) + bulge);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

// The upper lash line and individual hairs are separate skinned meshes.
// Move only their upper vertices along the same arc, preserving the roots
// and the original skin weights. Lower lashes stay on the lower lid.
function makeLashes(mesh: Mesh) {
  const position = mesh.geometry.getAttribute("position");
  const hairs = mesh.material instanceof MeshStandardMaterial && mesh.material.name === "Lashes";
  const roots: { i: number; dx: number; y: number; z: number; drop: number }[] = [];
  for (let i = 0; i < position.count; i++) {
    const dx = Math.abs(position.getX(i)) - eyeX;
    const y = position.getY(i);
    const { top, bottom } = rim(dx / halfWidth);
    if (y < (top + bottom) / 2) continue;
    const curl = hairs ? 1.2 * Math.max(0, y - top - .002) : 0;
    roots.push({ i, dx, y, drop: top - bottom + curl, z: position.getZ(i) - depth(dx, y) });
  }
  return (closed: number) => {
    for (const root of roots) {
      const y = root.y - closed * root.drop;
      position.setY(root.i, y);
      position.setZ(root.i, root.z + depth(root.dx, y));
    }
    position.needsUpdate = true;
  };
}

export function createEyes(model: Group) {
  const left = model.getObjectByName("eyeL")!;
  const right = model.getObjectByName("eyeR")!;
  const blink = [makeLid(left), makeLid(right)];
  const sparkle = model.getObjectByName("Catchlight")!;
  model.traverse(node => {
    if (node instanceof Mesh && ["Lash line", "Lashes"].includes(node.material.name)) {
      blink.push(makeLashes(node));
    }
  });

  let previous = 0;
  return (closed: number, x: number, y: number) => {
    left.rotation.set(-.112 * y, .15 * x, 0, "YXZ");
    right.rotation.copy(left.rotation);
    if (closed === previous) return;
    sparkle.visible = closed < .45;
    for (const move of blink) move(closed);
    previous = closed;
  };
}
