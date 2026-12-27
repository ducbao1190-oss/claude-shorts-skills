// Box-model mesh pieces shared by the mobs (Mob.tsx) and the box-model props they carry (banner, shield): the game's
// box UVs from models.ts cubes, the skin material and its shadow depth material.
import * as THREE from "three";
import type { Cube } from "./models";
import { cubeQuads, splitQuads, type Quad } from "./cube";

/** is anything painted on this face? The empty faces of an outer skin layer are left out: seen edge-on, their border pixels
 *  picked up the texels next to them and drew a dotted line along the arm or the head */
const painted = new WeakMap<object, ImageData | null>();
const isPainted = (q: Quad, tex: THREE.Texture, all = false): boolean => {
  const img = tex.image as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!img || !img.width) return !all;
  let d = painted.get(img);
  if (d === undefined) {
    try {
      const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext("2d", { willReadFrequently: true })!; g.drawImage(img, 0, 0);
      d = g.getImageData(0, 0, cv.width, cv.height);
    } catch { d = null; }
    painted.set(img, d);
  }
  if (!d) return !all;
  const us = q.uv.map((u) => u[0] * d!.width), vs = q.uv.map((u) => (1 - u[1]) * d!.height);
  const [u0, u1, v0, v1] = [Math.floor(Math.min(...us)), Math.ceil(Math.max(...us)), Math.floor(Math.min(...vs)), Math.ceil(Math.max(...vs))];
  for (let v = Math.max(0, v0); v < Math.min(d.height, v1); v++) for (let u = Math.max(0, u0); u < Math.min(d.width, u1); u++) if (d.data[(v * d.width + u) * 4 + 3] > 25 !== all) return !all;
  return all;
};

/** a part's mesh data; with `bend` the quads are cut at that y and every vertex is skinned to one of three bones:
 *  0 above the joint (still), 1 on the joint ring (turns half the bend: a mitred joint, no gap, no pinch),
 *  2 below it (turns the full bend). With `tex` the faces that are empty on it are left out, and boxes painted all round are marked
 *  `closed` (skinMaterial then never shows their inside) */
export const geometryOf = (cubes: Cube[], texW: number, texH: number, bend?: number, tex?: THREE.Texture) => {
  const pos: number[] = [], nrm: number[] = [], uvs: number[] = [], si: number[] = [], sw: number[] = [], shut: number[] = [];
  for (const cu of cubes) {
    let quads = cubeQuads(cu, texW, texH);
    if (bend !== undefined) quads = splitQuads(quads, bend);
    const closed = tex && quads.every((q) => isPainted(q, tex, true)) ? 1 : 0;
    if (tex) quads = quads.filter((q) => isPainted(q, tex));
    for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(q.p[i].x, q.p[i].y, q.p[i].z); nrm.push(q.n.x, q.n.y, q.n.z); uvs.push(q.uv[i][0], q.uv[i][1]); shut.push(closed);
      if (bend !== undefined) { const y = q.p[i].y; si.push(Math.abs(y - bend) < 1e-4 ? 1 : y > bend ? 2 : 0, 0, 0, 0); sw.push(1, 0, 0, 0); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  if (tex) geo.setAttribute("closed", new THREE.Float32BufferAttribute(shut, 1));
  if (bend !== undefined) {
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  }
  return geo;
};

/** both sides are drawn, for hats and hair with holes in them; not the inside of a closed box, whose lit far wall came
 *  through along its outline as a thin line of light */
export const skinMaterial = (tex: THREE.Texture, tint?: string) => {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.1, side: THREE.DoubleSide, color: tint ?? "#ffffff" });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float closed;\nvarying float vClosed;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvClosed = closed;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vClosed;").replace("#include <map_fragment>", "if (!gl_FrontFacing && vClosed > 0.5) discard;\n#include <map_fragment>");
  };
  m.customProgramCacheKey = () => "skin-closed";
  return m;
};
export const depthMaterial = (tex: THREE.Texture) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.1 });

/** a plain (unskinned) box-model mesh in pixel units, y down like models.ts */
export const boxMesh = (cubes: Cube[], tex: THREE.Texture, texW: number, texH: number): THREE.Mesh => {
  const m = new THREE.Mesh(geometryOf(cubes, texW, texH), skinMaterial(tex));
  m.castShadow = true; m.receiveShadow = true;
  m.customDepthMaterial = depthMaterial(tex);
  return m;
};
