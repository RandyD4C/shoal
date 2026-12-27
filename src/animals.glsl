void manta(inout vec3 p, inout vec3 n, inout vec3 aim) {
  float f=aPoint.w;
  float phase=1.45*uTime;
  if(aFrame.w==2.) {
    p.x+=f*f*.68*sin(phase-5.*f);
    p.y+=.49*f*sin(phase-3.*f);
  } else {
    float phi=phase-2.88*f+p.z*.4;
    float wing=sin(phi);
    p.y+=1.84*f*f*wing;
    p.x*=1.-.18*f*f*wing*wing;
    n.xy=turn(n.xy,sign(p.x)*f*wing*.67);
  }
  p.y+=.22*sin(phase+.4)+.08*sin(p.z*3.1+phase);
  p.xy=turn(p.xy,.26*sin(.52*uTime));
  p.xz=turn(p.xz,.17*cos(.53*uTime));
  aim=vec3(.14*sin(phase),.16*cos(phase),1.);
}

void nettle(inout vec3 p, inout vec3 n, inout vec3 aim) {
  float f=aPoint.w;
  float t=uTime*1.67;
  float part=aFrame.w;
  float pulse=sin(t+.48*sin(t));
  if(part<1.5){
    p.xz*=1.+f*.118*pulse;
    p.y*=1.-.112*pulse;
    p.y+=.15*f*cos(t-.46*f);
  } else {
    float angle=t-f*6.8;
    p.xz*=1.+.128*sin(angle)*(1.-f);
    p.x+=f*.64*sin(angle*.715+part*8.)+2.33*f*f-.22*f;
    p.z+=f*(1.11*sin(angle*.71+part*12.)+.57*cos(f*8.+2.*part));
    p.y+=f*.247*sin(angle+part*6.);
  }
  p.y+=.207*cos(t-.2);
  float tilt=-.996+.079*sin(.72*uTime);
  p.yz=turn(p.yz,.17+.073*sin(.51*uTime));
  p.xy=turn(p.xy,tilt);
  p.xy+=vec2(-2.06,.715);
  n.yz=turn(n.yz,.34);
  n.xy=turn(n.xy,tilt);
  aim=vec3(sin(tilt),cos(tilt),.14);
}

void koi(inout vec3 p,inout vec3 n,inout vec3 aim) {
  float side=sign(aFrame.w);
  float s=aPoint.w;
  float t=uTime;
  float a=t*.218-s*.49+.49+(side>0.?0.:3.141593);
  float phase=t*2.94+side-s*1.94;
  float stroke=sin(phase)*s*s*.012+.058*cos(phase*.42);
  vec2 radial=vec2(cos(a),sin(a));
  vec2 tangent=vec2(-radial.y,radial.x);
  if(abs(aFrame.w)==3.) {
    p.y*=1.+.14*cos(phase+.7);
    p.z+=sin(phase)*.16;
  }
  if(abs(aFrame.w)==2.) {
    p.z+=sin(phase+.73)*.21;
  }
  float trail=.174*sin(a*2.+side*.64+t*.46);
  p.xy=radial*(2.24+stroke+trail+p.y);
  p.xy*=vec2(1.35,.877);
  p.z+=.42*sin(a*2.+t*.47)-.096;
  n.xy=n.x*tangent+n.y*radial;
  n.z+=.19;
  n=normalize(n);
  aim=vec3(tangent+radial*cos(phase)*s*.08,.22*cos(2.*a));
}
