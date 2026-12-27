#version 300 es
precision highp float;
uniform sampler2D uNoise;
uniform bool uPacked;
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uEye;
uniform vec3 uRight;
uniform vec3 uUp;
in vec2 vUv;
out vec4 outColor;

float noise(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
float fbm(vec2 p) {
  float a=0.;
  for (int i=0;i<5;i++) {
    a+=noise(p)*exp2(float(-i-1));
    p=mat2(1.7,1.2,-1.2,1.7)*p+vec2(9.5,2.3);
  }
  return a;
}
void main() {
  float t=uTime*.22;
  float w=uResolution.x/uResolution.y;
  vec2 q=(vUv-.5)*vec2(w,1.);
  vec2 uv=vec2(q.x,.5-q.y);
  uv+=vec2(uRight.z*.35,max(-.036,-uUp.z*.254));
  float depth=uv.y;
  vec2 sun=vec2(-.245,-.15);
  vec2 s=uv-sun;
  s.x-=.11*s.y;
  float sky=exp(-dot(s*vec2(1.45,2.05),s));
  float haze=fbm(uv*2.+t*.08);
  float aloft=max(.045,s.y);
  float ray=s.x/(aloft+.4);
  float r=ray*21.+.22*noise(uv*2.+t);
  float caustic=fbm(vec2(r*.48,t*.45+10.));
  float ribbon=fbm(vec2(r*1.7,t+caustic));
  float shaft=pow(max(.0,caustic*.87+.66*ribbon-.30),2.);
  float path=exp(-depth*2.9-1.53*s.x*s.x);
  float mist=.175+sky+.38*haze;
  vec3 deep=vec3(.00043,.0018,.0047);
  vec3 water=deep+vec3(.00072,.033,.069)*mist*exp(-2.18*depth);
  water+=vec3(.005,.093,.121)*sky*path;
  water+=vec3(.022,.21,.217)*shaft*path;
  float d=max(.025,depth+.084);
  if (d<.50) {
    vec2 a=vec2(uv.x*2./d,.87/d);
    float ripples=fbm(a*1.38+vec2(.0,t));
    float wrinkles=fbm(a*4.3+vec2(t,ripples*2.6));
    float caustics=clamp((ripples*.68+wrinkles*.7-.255),.0,1.);
    float glimmer=exp(-max(.0,depth)*12.)*exp(-abs(s.x)*2.4);
    water+=vec3(.62,1.16,1.5)*pow(caustics,4.)*4.*glimmer;
    water*=1.+(caustics-.37)*glimmer*1.8;
  }
  water*=vec3(.73,.77,.79)+.29*haze;
  // Dither before low-precision storage to keep the shadows continuous.
  if(uPacked) water+=(noise(gl_FragCoord.xy)-.5)/255.;
  outColor=vec4(water,1.);
}
