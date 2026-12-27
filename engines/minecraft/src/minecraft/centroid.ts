// Antialiasing colours a pixel on an edge from its middle, which can lie a little outside the face. The texture place and
// the shadow place then come out past the face's edge: a dotted line of stray light or dark pixels along boxes and limbs.
// With `centroid` they are taken at a point inside the face. Import this before anything is drawn.
import * as THREE from "three";

const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
for (const k of ["uv_pars_vertex", "uv_pars_fragment", "shadowmap_pars_vertex", "shadowmap_pars_fragment", "color_pars_vertex", "color_pars_fragment"]) {
  if (!/\bvarying\b/.test(chunks[k] ?? "")) throw new Error(`three changed its shader chunk ${k}: update centroid.ts`);
  if (!chunks[k].includes("centroid varying")) chunks[k] = chunks[k].replace(/\bvarying\b/g, "centroid varying");
}
