#version 300 es
precision highp float;
in vec2 vUv;
uniform bool uPoints;
flat in vec4 vBasis;
flat in vec3 vColor;
flat in vec4 vFish;
flat in vec4 vGlint;
out vec4 outColor;

float bell(float d,float width) {
  float k=d/width;
  return exp(-k*k);
}
float hash(vec2 cell) {
  vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}

// Small fish need an analytic, antialiased silhouette. At larger projected
// sizes the same body profile also defines the normals of the oval flank.
void main() {
  float px=max(.1,vFish.x);
  vec2 uv=vUv;
  if(uPoints){
    vec2 screen=(gl_PointCoord-.5)*vec2(1.,-1.);
    uv=vec2(dot(screen,vBasis.xy),dot(screen,vBasis.zw));
    if(abs(uv.x)>.55||abs(uv.y)>.37) discard;
  }
  float x=uv.x;
  float tail=smoothstep(-.1,.49,-x);
  float y=uv.y - (.032+.081*abs(vFish.z))*tail*vFish.y;
  float s=clamp((x+.315)*1.2315,0.,1.);
  float t=sqrt(max(0.,4.*s*(1.-s)));
  float radius=t*(.026+.156*s)+.014*(1.-smoothstep(.04,.39,s));
  y+=.022*smoothstep(.62,1.,s);
  float body=max(abs(y)-radius,max(-x-.312,x-.497));
  float wing=abs(y);
  float fork=max(x+.242+wing*1.45,max(-x-.365-.855*wing,-x-.532));
  float detail=smoothstep(10.,29.,px);
  float dorsal=max(.068-y,max(y-.205+abs(x+.037)*.78,y-.119+x*.64));
  float ventral=max(y+.043,-y-.161+abs(x+.018)*1.36);
  float anal=max(y+.017,-y-.101+abs(x+.203)*.96);
  float fins=min(dorsal,min(ventral,anal))+(1.-detail)*.2;
  float dist=min(min(body,fork),fins);
  float soft=clamp(.50/px,.001,.097);
  float alpha=(1.-smoothstep(-soft,soft,dist))*vGlint.w;
  if(alpha<.015) discard;

  vec3 rgb=vColor*max(.6,1.-.38*min(1.,abs(y)/(radius+.026)));
  if(px>10.) {
    float ny=clamp(y/(radius+.001),-1.,1.);
    float eye=length(vec2(x-.384,y-.028));
    float back=smoothstep(.13,.96,ny);
    float stripe=bell(ny-.27,.115);
    float light=(.79+.24*bell(ny-.25,.4)+.12*stripe)*(1.-.57*back);
    light*=1.-.26*smoothstep(.92,1.,abs(ny));
    vec3 color=vColor*light;
    float membrane=smoothstep(-soft,soft,body);
    if (px>22.){
      // The far side of the tail falls behind the fish as it yaws.
      float flank=sqrt(max(0.,1.-ny*ny));
      float gleam=bell(ny-.46-.11*sin(x*9.+vFish.y*.82),.164);
      float gillLine=x-.272+.048*ny*ny+.015*ny;
      float face=smoothstep(-.01,.015,gillLine);
      float scales=smoothstep(.08,.42,s)*(1.-face);
      vec2 sc=vec2(x*54.+4.*ny*ny,asin(ny)*6.2);
      sc.x+=.5*mod(floor(sc.y),2.);
      vec2 uv=fract(sc)-.5;
      float silver=bell(uv.x-.32+uv.y*uv.y*1.8,.104)*.46+hash(floor(sc))*.34;
      float lum=dot(vColor,vec3(.27,.57,.16));
      vec3 sheen=mix(vColor,vec3(.66,1.08,1.32)*lum,.64);
      vec3 iridescence=.79+.29*cos(vec3(1.3,3.7,5.4)+5.*ny+5.9*x+4.*vGlint.z+.7*vFish.y);
      vec3 coat=iridescence*mix(vec3(1.),vec3(.24,.49,.8),back);
      float lateral=bell(ny+.046,.145);
      float line=bell(ny-.166,.053);
      float reflectivity=.51*flank+.28+smoothstep(.1,.61,-ny)*.47;
      reflectivity+=scales*silver*.33;
      color=coat*vColor*reflectivity;
      color=mix(color,vec3(lum)*vec3(.91,1.,1.07),.49*smoothstep(.02,.42,-ny));
      color*=1.-.52*lateral*scales;
      color+=sheen*(gleam*.88 + scales*(line*.68+silver*gleam) + .52*bell(ny-.908,.04));
      color*=1.-.64*bell(gillLine,.008);
      color+=sheen*.36*bell(gillLine-.012,.007);
      float jaw=y+.011+.057*(x-.49);
      color*=1.-.8*bell(jaw,.004)*smoothstep(.387,.464,x);
      // A swept pectoral fin with a lightly ribbed transparent membrane.
      float vx=(.249-x)*5.16;
      float flap=.032*vFish.y;
      float edge=abs(y+.018+(.089+flap)*vx)-.041*sin(clamp(vx,0.,1.)*3.14159);
      if(vx>0.&&vx<1.){
        float membraneLight=.47+.16*sin(565.*(y+.09*vx)/(1.+vx));
        color=mix(color,sheen*membraneLight,.8*(1.-smoothstep(-.003,.003,edge)));
        color+=sheen*.52*bell(edge,.003);
      }
      float iris=1.-smoothstep(.026,.033,eye);
      color=mix(color,vec3(1.,.75,.31)*(.46+.56*lum),iris);
      color*=1.-.982*(1.-smoothstep(.019,.024,eye));
      color+=vec3(1.6)*bell(length(vec2(x-.393,y-.04)),.0062);
      color+=sheen*back*.055;
    }
    if(membrane>0.) {
      float rays=x<-.24?atan(y,-x-.235)*25.:(x+y*.41)*192.;
      float ribs=.47+.13*sin(rays);
      vec3 fin=vColor*(ribs+.45*bell(dist,.009));
      color=mix(color,fin,membrane);
      alpha*=1.-.34*membrane;
    }
    rgb=mix(rgb,color,detail);
  }
  outColor=vec4(max(vec3(.0),rgb),alpha);
}
