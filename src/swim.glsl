#version 300 es
precision highp float;

in vec4 aPosition;
in vec4 aVelocity;
in vec4 aColor;
in vec4 aHeading;
in vec4 aPoint;
in vec4 aPaint;
in vec4 aFrame;
in vec4 aSeed;

uniform float uTime;
uniform float uStep;
uniform bool uStart;
uniform vec3 uRay;
uniform vec3 uEye;
uniform vec3 uFocus;
uniform float uHold;
uniform float uHover;
uniform float uBeat;
uniform float uAge;
uniform highp sampler2D uVideo;
uniform highp sampler2D uMask;
uniform bool uMasked;
uniform vec3 uPulse;
uniform float uPulseTime;
uniform float uRelease;
uniform float uArrival;
uniform int uKind;
out vec4 nextPosition;
out vec4 nextVelocity;
out vec4 nextColor;
out vec4 nextHeading;

/*FIELD*/
const float TAU = 6.2831853;
vec3 unit(vec3 v) { return v * inversesqrt(max(.000001,dot(v,v))); }

vec3 current(vec3 p, float tm) {
  return vec3(sin(p.y+tm*1.23)-cos(p.z*.7+tm),
              sin(p.z+tm*.78)-cos(p.x+tm*.87),
              sin(p.x+tm*.68)-cos(p.y*.9+tm*1.18));
}

// Rotate within the yz plane; positive roll raises the near-side fluke.
vec2 turn(vec2 v, float angle) {
  float c=cos(angle), s=sin(angle);
  return vec2(c*v.x + s*v.y, c*v.y - s*v.x);
}

void whale(inout vec3 p, inout vec3 n, inout vec3 heading) {
  float t=aPoint.w;
  float part=aFrame.w;
  float phase=uTime*1.27 - t*5.4;
  float strength=t*t*t;
  float flap=sin(phase);
  float stroke=strength*.585*flap;
  if (part==3.0) {
    float roll=.13*sin(.64*uTime-.82)-.384;
    p.yz=turn(p.yz-vec2(.62,-.34),roll)+vec2(.62,-.34);
    n.yz=turn(n.yz,roll);
    p.y+=(p.x-4.13)*(.30*flap-.24*cos(phase));
  }
  if (abs(part)>=1.0 && abs(part)<2.1) {
    float d=abs(part)-1.;
    float lift=.25*sin(.99*uTime+sign(part)*.66-.9*d);
    p.y+=lift*d;
    p.z+=lift*d*.73*sign(part);
    p.x+=d*(.14*sin(uTime-.51));
  }
  p.y+=stroke+.11*sin(phase+.8)+.07*cos(t*5.0+uTime*.74);
  p.z+=.31*sin(t*4.-uTime*.55)+strength*.28*sin(phase);
  p.x-=strength*(.13+.17*flap*flap);
  float bend=.156*sin(uTime*.34)+.136;
  p.xy=turn(p.xy,bend*.48);
  heading=vec3(-1.,bend*.34-.28*strength*flap+.55*strength*cos(phase),-.11*cos(phase));
}

/*ANIMALS*/

void main() {
  vec3 p=aPosition.xyz, vel=aVelocity.xyz, dest=aPoint.xyz;
  vec3 normal=normalize(aFrame.xyz), color=aPaint.rgb;
  vec3 aim=vec3(-1,0,0);
  float time=uTime;
  float seed=aSeed.x*TAU;
  float dt=uStep;
  float size=aPaint.a;

  if(uKind==0) whale(dest,normal,aim);
  if(uKind==1) manta(dest,normal,aim);
  if(uKind==2) nettle(dest,normal,aim);
  if(uKind==3) koi(dest,normal,aim);
  if(uKind>=5) {
    dest.xy*=1.-aPoint.z/11.22;
    if(uKind==6){
      vec3 s=textureLod(uVideo,vec2(1.-aFrame.x,aFrame.y),.0).rgb;
      color=pow(s,vec3(2.3))/(1.7-.71*s);
    }
  }
  float background=0.;
  if(uKind==6 && uMasked){
    float mask=textureLod(uMask,vec2(1.-aFrame.x,aFrame.y),.0).r;
    background=1.-smoothstep(.19,.82,mask);
    color+=vec3(.019,.36,.62)*4.*background*(1.-background);
    color=mix(color,vec3(.003,.052,.11)*(.25+aSeed.z),background);
    size*=1.-.68*background;
    dest.z+=.62*(1.-background);
  }
  vec3 anchor=dest;
  vec3 flow=current(dest*1.78,time*.94);
  dest+=flow*.019 + .014*current(dest*3.16,time*1.11+seed);
  dest+=normal*(aSeed.w-.47)*.073;
  float drift=pow(aSeed.w,14.);
  vec3 trip=vec3(.46,.22,.37)*current(aPoint.xyz*1.2+seed,time*.66);
  float scout=pow(aSeed.z,18.);
  vec3 tangent=aim-dot(aim,normal)*normal;
  dest+=tangent*sin(time*1.21+seed+flow.z)*(.023+.065*aSeed.z);
  dest+=drift*(normal*(.11+scout*1.42) + vec3(.14,.09,.10)*flow+trip*scout);
  aim+=trip*(drift+.02);
  bool photo=uKind>=5;
  if(photo) {
    float border=min(min(aFrame.x,aFrame.y),min(1.-aFrame.x,1.-aFrame.y));
    float breakup=1.-smoothstep(.0,.044,border);
    dest=anchor+flow*.009+current(anchor*1.7+seed,time*.78)*(.008+.114*breakup);
    dest.z+=(aSeed.z-.5)*(.052+.42*breakup);
    aim=vec3(cos(.5*seed),.34*sin(seed*4.6+time*.71)+.49*flow.y,.13*flow.z);
    color*=.84+.20*aSeed.y;
    if(background>0.) {
      dest+=background*(vec3(.0,.0,-1.93)+.81*flow+.37*current(anchor*.8+seed,time*.52));
    }
  } else {
    float exposure=dot(normal,normalize(vec3(-.39,.89,.26)));
    float edge=1.-abs(dot(unit(uEye-dest),normal));
    float caustic=.5+.5*sin(dest.x*8.+flow.x*3.+flow.y*1.7+time*.31+sin(dest.z*5.3+time));
    float waves=pow(caustic,6.)*.57 + .12*sin(dest.z*6.+time)+.08*cos(flow.y*4.);
    color=pow(color,vec3(1.6));
    color*=max(.04,.244 + 1.21*max(0.,exposure) + .19*exposure + waves*(.35+.51*exposure));
    color+=vec3(.13,.59,.91)*pow(max(.0,edge),4.)*(.09+1.04*max(0.,normal.y));
    color*=.79+.38*aSeed.y;
    if(uKind==0&&aFrame.w==5.){
      dest=anchor;
      color=aPaint.rgb;
    }
    if(uKind==2) {
      vec3 ember=aPaint.rgb*aPaint.rgb;
      if(aFrame.w>=2.) dest=mix(dest,anchor,.72);
      float rim=pow(max(0.,edge),3.);
      color=mix(color,ember,.64)*(.51+.53*rim+.19*sin(aPoint.w*9.-time*2.));
      if(aFrame.w>=2.) color+=.38*ember;
    }
    if(uKind==3) {
      dest=mix(anchor,dest,.52);
      color=mix(color,aPaint.rgb*aPaint.rgb,.38);
      if(abs(aFrame.w)>1.) color*=.78+.18*sin(time*1.46+dest.y*7.);
    }
    if(uKind==4) {
      color=mix(color,aPaint.rgb*aPaint.rgb,.46);
      float mobile=aFrame.w==1.?.16:.27;
      dest=mix(anchor,dest,mobile);
      dest.z+=.046*flow.z;
    }
  }
  if(uArrival<3.5) {
    // A travelling front gathers the outer streams into the body.
    float along=clamp(.5+dest.x*.095,0.,1.);
    float loose=1.-smoothstep(.06,1.72,uArrival-.68*along-.37*aSeed.w);
    float wakeUp=loose*smoothstep(.69,.995,aSeed.y);
    vec3 local=current(anchor*.72+seed,time*.47);
    vec3 sweep=vec3(1.43+.62*local.x,local.y*.91,local.z*.82);
    vec3 nearStream=mix(sweep,vec3(-1.8,-.49,6.48)+flow*.94,pow(aSeed.z,21.));
    dest+=wakeUp*nearStream;
    aim=unit(aim-nearStream*wakeUp);
    color*=1.+.31*loose;
    color=mix(color,vec3(1.79,.72,.16),wakeUp*pow(aSeed.x,14.));
  }
  float progress=smoothstep(.0,1.4,uAge-.54*aSeed.z);
  float change=4.*progress*(1.-progress);

  // Movement is integrated in world space. The station attracts a fish,
  // but the water and pressure impulses can displace it independently.
  vec3 delta=p-uEye;
  vec3 radial=delta-uRay*dot(delta,uRay);
  float d=length(radial);
  float personalSpace=1.-smoothstep(.015,1.46,length(dest-uEye));
  dest+=unit(dest-uEye)*personalSpace*1.24;
  float touch=(1.-smoothstep(.0,.8,d))*uHover;
  float ringDistance=length(p-uPulse);
  float ringWidth=(ringDistance-uPulseTime*4.5)/.55;
  float ring=exp(-ringWidth*ringWidth)*(1.-smoothstep(.1,1.2,uPulseTime));
  float wake=max(aPosition.w*exp(-dt*1.96),max(ring,max(touch,uHold)));
  dest+=unit(radial)*touch*.75;
  float flare=ring+.65*touch;
  color+=vec3(.42,1.29,1.65)*flare*flare;

  vec3 around=p-uFocus;
  float vortex=uHold*smoothstep(0.,.6,uBeat);
  vec3 axis=unit(uRay + vec3(.28*sin(time*.72),.31*cos(time),0));
  vec3 perpendicular=unit(around - dot(axis,around)*axis);
  vec3 circle=cross(axis,perpendicular);
  float arm=.48+.28*sin(dot(perpendicular,vec3(1.24,2.,1.35))*4.1+time*2.+aSeed.x*4.7);
  float radius=.48+2.33*aSeed.y+.42*aSeed.z+.12*sin(seed+time*1.8);
  vec3 spin=perpendicular*radius+circle*(.69+.32*aSeed.x);
  vec3 funnel=uFocus + spin + axis*((aSeed.x-.5)*4.16+.62*sin(4.*aSeed.w+time*2.)+arm*.49);
  float radiusHue=1.-smoothstep(.061,.165,abs(aSeed.y-.46-.18*sin(2.13*time+seed)));
  vec3 heat=vec3(2.35,.73,.093);
  color=mix(color,heat*radiusHue*1.35+color*.54+vec3(.008,.053,.12),vortex);
  dest=mix(dest,funnel,vortex);
  vec3 diff=dest-p;
  if(uAge<2.) {
    vec3 turnAxis=normalize(vec3(.34*cos(3.*aSeed.z),.25+.54*aSeed.z,1.));
    diff=(.005+.995*progress)*diff+change*(cross(turnAxis,unit(diff))*(1.7+aSeed.y)
        +current(p*.81,time*.71+.36*seed)*.94);
    wake=max(wake,change);
  }
  bool fine=uKind>=4||(uKind==0&&aFrame.w==5.)||(uKind==2&&aFrame.w>=2.);
  float spring=mix(fine?142.:68.,24.,max(wake,vortex));
  float damping=mix(15.,6.,max(wake,vortex));
  vec3 force=diff*spring+schooling(p,vel,wake)*(fine?.42+.58*wake:1.);
  force+=unit(p-uPulse+.001)*ring*74.;
  float release=1.-smoothstep(.01,.32,uRelease);
  force+=(unit(around)*(.29+.92*aSeed.z)+.29*circle)*release*82.;
  color+=vec3(.58,.46,.29)*release*release;
  force+=current(p*1.6,time+seed*.17)*wake*4.;
  vel=(vel+force*dt)/(1.+dt*damping);
  p+=dt*vel;
  float speed=length(vel);
  aim=unit(aim + flow*.116 + vec3(0.,.05*sin(seed*7.),.07*cos(seed*3.)));
  aim=unit(aim+vel*(.41+wake*2.1));
  float light=1.+wake*.47;
  float speedColor=uAge<2.?(.5+progress*6.):10.;
  if(uKind==6) speedColor=32.;

  if(uStart){
    p=dest;
    vel=vec3(0.);
    wake=0.;
  }
  nextPosition=vec4(p,wake);
  nextVelocity=vec4(vel,speed);
  nextColor=mix(aColor,vec4(color*light,size),uStart?1.:1.-exp(-dt*speedColor));
  vec3 heading=unit(mix(aHeading.xyz,aim,uStart?1.:1.-exp(-dt*(8.+speed*2.))));
  nextHeading=vec4(heading,aHeading.w+dt*(6.1+aSeed.z*4.4+min(17.,speed*4.)));
  gl_Position=vec4(0.);
}
