#version 300 es
precision highp float;
uniform mat4 uView;
uniform vec3 uEye;
uniform float uTime;
uniform float uPixels;
uniform float uScale;
uniform vec2 uResolution;
uniform vec3 uPulse;
uniform float uPulseTime;
out vec4 vTint;
out float vHaze;
out float vBubble;
vec3 rand3(uint id) {
  uvec3 k=id*uvec3(319319u,3023249u,6493581u)+uvec3(13542u,3269u,84199u);
  k=(k^(k>>16u))*2654435761u;
  k=(k^(k>>13u))*2246822519u;
  return vec3(k^(k>>16u))/4294967296.;
}
void main() {
  uint i=uint(gl_VertexID);
  vec3 a=rand3(i), b=rand3(i+241707u);
  float t=uTime;
  vec3 p=a*vec3(28.,16.,28.)-vec3(14.,8.,14.);
  p.x+=.45*sin(t*.34+3.14*b.x+p.y)+.18*cos(p.z*4.+t*.71);
  p.y=mod(p.y + (t*(.11*b.y+.009)+.08*sin(p.x+t)),16.)-8.;
  p.z+=.35*sin(t*.47+b.z*6.28);
  float bubble=0.;
  if(i<440u){
    bubble=step(.66,b.x);
    float age=uPulseTime-.19*b.z;
    vec3 dir=normalize(a-.5);
    p=uPulse+dir*sqrt(b.y)*(1.-exp(-max(0.,age)*2.1))*4.;
    p.y+=age*(.64*b.y+.1);
    if(age<=0. || age>2.3) p=vec3(1.e3);
  }
  gl_Position=uView*vec4(p,1.);
  float dist=max(.01,gl_Position.w);
  float blur=clamp(abs(1./dist-1./uScale)*3.1,0.,2.);
  float dotSize=(.004+.021*pow(b.x,3.))*uPixels/dist;
  float light=smoothstep(.23,1.5,dist)*(1.-smoothstep(uScale+1.,uScale+15.,dist));
  float strength=.18+pow(max(.0,sin(t*1.3+b.z*46.2)),6.)*.79;
  vec3 tint=mix(vec3(.097,.412,.582),vec3(.61,.81,1.),b.x);
  if(i<440u){
    dotSize*=1.+bubble*1.7;
    strength=1.96*(1.-smoothstep(.0,2.3,uPulseTime));
  }
  float size=max(1.35,dotSize+min(31.,blur*blur*6.)*uResolution.y/1000.);
  gl_PointSize=clamp(size,1.,66.);
  vHaze=clamp(blur,.0,1.);
  vTint=vec4(tint,light*strength*min(1.,dotSize*dotSize/(size*size))*(.51+.49*b.z));
  vBubble=bubble;
}
