// The velocity field is a stack of 48 (128 x 80) cells tiled into an atlas.
// One cell of padding around every slice keeps linear filtering in bounds.
const vec3 GRID=vec3(128.,80.,48.);
const vec2 TILE=GRID.xy+2.;
const vec2 ATLAS=TILE*vec2(8.,6.);
vec3 cellAt(vec3 world) { return world*7.7+GRID*.5-.5; }
vec2 gridAt(vec2 cell, float slice) {
  return vec2(mod(slice,8.),floor(slice/8.))*TILE+1.5+cell;
}
