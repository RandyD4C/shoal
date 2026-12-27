uniform highp sampler2D uField;
uniform bool uPacked;
vec4 sampleWater(vec3 cell){
  float slice=floor(cell.z);
  vec4 v=mix(textureLod(uField,gridAt(cell.xy,slice)/ATLAS,0.),
             textureLod(uField,gridAt(cell.xy,slice+1.)/ATLAS,0.),fract(cell.z));
  if(uPacked){
    v*=32.;
    v.xyz=(v.xyz-.5*v.a)*10.;
  }
  return v;
}
vec3 schooling(vec3 p, vec3 velocity, float wake){
  vec3 cell=cellAt(p);
  if(any(lessThan(cell,vec3(1.)))||any(greaterThan(cell,GRID-2.01))) return vec3(0.);
  vec4 water=sampleWater(cell);
  // The weighted velocity aligns the fish. Moving down the density
  // gradient resists crowding where two currents run into one another.
  vec3 mean=water.xyz/max(water.a,.1);
  vec3 dx=vec3(.79,.0,.0);
  vec3 pressure=vec3(sampleWater(cell-dx).w - sampleWater(cell+dx).w,
                     sampleWater(cell-dx.yxz).w - sampleWater(cell+dx.yxz).w,
                     sampleWater(cell-dx.yzx).w - sampleWater(cell+dx.yzx).w);
  vec3 alignment=(mean-velocity)*(3.+wake*3.)*smoothstep(.4,3.,water.w);
  return alignment + pressure*(1.55+wake*1.8)/(3.+water.w);
}
