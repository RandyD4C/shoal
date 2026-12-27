#version 300 es
precision highp float;

in vec2 aCorner;
in vec4 aPosition;
in vec4 aColor;
in vec4 aHeading;
in vec4 aSeed;

uniform mat4 uView;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uEye;
uniform float uTime;
uniform float uScale;
uniform float uPixels;
uniform float uSize;
uniform int uKind;
uniform bool uPoints;
flat out vec4 vBasis;
out vec2 vUv;
flat out vec3 vColor;
flat out vec4 vFish;
flat out vec4 vGlint;

void main() {
  vec2 quad=aCorner;
  vec3 p=aPosition.xyz;
  vec3 dir=aHeading.xyz;
  vec4 center=uView*vec4(p,1.);
  float distance=max(.01,center.w);
  vec3 eye=normalize(uEye-p);
  vec2 forward=vec2(dot(dir,uRight),dot(dir,uUp));
  float side=dot(eye,dir);
  float aspect=sqrt(max(.025,1.-side*side));
  vec2 tangent=normalize(forward+vec2(.00001));
  vec2 normal=vec2(-tangent.y,tangent.x)*sign(tangent.x);
  float size=aColor.w*(.044+.049*aSeed.z)*uSize;
  float len=size*aspect;
  float pixels=len*uPixels/distance;
  float height=max(size*.37,1.34*distance/uPixels);
  float fade=smoothstep(.3,.96,distance);
  if(uPoints){
    // Software rasterizers can spend more time dispatching instances
    // than shading. Project the same analytic body in a single point.
    gl_Position=fade>0.?center:vec4(4.,4.,4.,1.);
    gl_PointSize=clamp(max(1.1*pixels,height*uPixels/distance*1.7),2.,256.);
    vBasis=vec4(tangent/max(.1,pixels),normal*.37*distance/(height*uPixels))*gl_PointSize;
  }else{
    vec2 offset=tangent*quad.x*len*.55 + normal*quad.y*height;
    gl_Position=uView*vec4(p+(uRight*offset.x+uUp*offset.y),1.);
    vUv=vec2(quad.x*.55,quad.y*.37);
  }
  float phase=aHeading.w+6.283185*aSeed.x;
  float glint=pow(max(0.,sin(dot(p,vec3(2.62,2.16,1.5))+uTime*1.8+2.*aSeed.x +.28*sin(phase))),16.);
  float flash=(uKind>=5?.024:1.)*glint*(.021+pow(aSeed.y,21.)*6.27);
  float absorption=exp(-max(0.,distance-uScale)*.228);
  vColor=(aColor.rgb*(.84+.26*aSeed.z)+vec3(.38,.86,1.)*flash)*absorption;
  vFish=vec4(pixels,sin(phase),side,aspect);
  vGlint=vec4(aSeed.w,aPosition.w,aSeed.x,fade);
}
