#version 300 es
precision highp float;
in vec2 vPosition;
in vec4 vContribution;
out vec4 outColor;
void main(){
  vec2 weight=max(vec2(0.),1.-abs(gl_FragCoord.xy-vPosition));
  outColor=vContribution*(weight.x*weight.y);
}
