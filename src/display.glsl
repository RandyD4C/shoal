#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uHalo0;
uniform sampler2D uHalo1;
uniform sampler2D uHalo2;
uniform sampler2D uHalo3;
uniform sampler2D uHalo4;
uniform vec2 uResolution;
in vec2 vUv;
out vec4 outColor;

float dither(vec2 p) { return fract(52.982*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 film(vec3 c) {
  c=max(c,vec3(.0));
  vec3 exposed=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(exposed,0.,1.),vec3(.48));
}
void main() {
  vec2 q=vUv-.5;
  vec2 t=1./uResolution;
  vec3 base=texture(uScene,vUv).rgb;
  vec3 b0=texture(uHalo0,vUv).rgb;
  vec3 b1=texture(uHalo1,vUv).rgb;
  vec3 b2=texture(uHalo2,vUv).rgb;
  vec3 b3=texture(uHalo3,vUv).rgb;
  vec3 b4=texture(uHalo4,vUv).rgb;
  vec3 scatter=(.14*b0+.11*b1+.1*b2+.11*b3+.13*b4);
  vec3 c=base*.778+scatter*vec3(.79,.97,1.12);
  c*=1.05-1.46*dot(q,q);
  c=film(c);
  c+=.018*(dither(gl_FragCoord.xy)-.5);
  outColor=vec4(c,1.);
}
