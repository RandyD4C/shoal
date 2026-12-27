#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
out vec4 outColor;

// A normalized tent. Repeated at successively wider scales, this catches
// both the tight gleam of a single flank and the halo around a shoal.
void main() {
  vec2 a=uTexel*vec2(.89,.89), b=uTexel*vec2(.89,-.89);
  vec3 sum=texture(uSource,vUv).rgb*4.;
  sum+=texture(uSource,vUv+a).rgb+texture(uSource,vUv-a).rgb;
  sum+=texture(uSource,vUv+b).rgb+texture(uSource,vUv-b).rgb;
  outColor=vec4(sum*.125,1.);
}
