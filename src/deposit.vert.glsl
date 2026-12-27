#version 300 es
precision highp float;
/*GRID*/
in vec4 aPosition;
in vec4 aVelocity;
uniform bool uPacked;
out vec2 vPosition;
out vec4 vContribution;
void main(){
  vec3 cell=cellAt(aPosition.xyz);
  float z=floor(cell.z)+float(gl_InstanceID);
  vPosition=gridAt(cell.xy,z);
  gl_Position=vec4(vPosition/ATLAS*2.-1.,0.,1.);
  if(any(lessThan(cell,vec3(0.)))||any(greaterThan(cell,GRID-1.))) gl_Position=vec4(4.,4.,4.,1.);
  gl_PointSize=2.;
  vec3 velocity=aVelocity.xyz;
  if(uPacked) velocity=clamp(.5+.1*velocity,0.,1.);
  vContribution=vec4(velocity,1.)*(1.-abs(cell.z-z))*(uPacked?1./32.:1.);
}
