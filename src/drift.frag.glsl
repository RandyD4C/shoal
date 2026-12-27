#version 300 es
precision highp float;
in vec4 vTint;
in float vHaze;
in float vBubble;
out vec4 outColor;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float d=length(p);
  if(d>1.) discard;
  float core=exp(-3.1*d*d);
  float ring=exp(-130.*(d-.71)*(d-.71));
  float strength=mix(core,1.-smoothstep(.53,.96,d),vHaze);
  strength=mix(strength,ring*max(.0,.7-p.y)+exp(-100.*dot(p+vec2(.3,.5),p+vec2(.3,.5))),vBubble);
  outColor=vTint*(strength*vec4(1.,1.,1.,1.));
}
