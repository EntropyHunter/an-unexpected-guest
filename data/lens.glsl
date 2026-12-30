// What Tomek sees the world through: the picture of an old console on an old television, and what fear and frost do to it.
//   uFirst   pulse, being out of breath, darkness on the edges, seeing double
//   uSecond  rime on the edges after standing long in a blizzard, and the drops left of it in the warm
const float GRAIN = .05;

float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=p-i;return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),f.x),f.y);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 c;float kr=0.;
  // rime melted in the warm: drops run down the eye
  if(uSecond.y>0.)for(int i=0;i<11;i++){float f=float(i),a=h(vec2(f,3.)),b=h(vec2(f,9.)),t=fract(b+uTime*(.012+.03*a));vec2 z=vec2(textureSize(uPicture,0)),w=vec2(i<6?a*.24:.76+a*.24,1.08-t*1.2-.02*sin(uTime*3.+f));vec2 g=(v-w)*z;float r=1.6+b*2.2;g.y*=g.y>0.?.42:1.;float l=dot(g,g)/(r*r);if(l<1.&&b*.9<uSecond.y){p-=ivec2(g*2.6);p=clamp(p,ivec2(0),ivec2(z)-1);kr=.7+g.y*.9/r+(l>.6?-.5:0.);if(dot(g-vec2(-.3,.45)*r,g-vec2(-.3,.45)*r)<.5)kr=5.;}}
  // seeing double
  if(uFirst.w>0.){vec2 e=v-.5,k=e*(1.+uFirst.w*.05*dot(e,e)*4.);vec2 z=vec2(textureSize(uPicture,0));vec2 s=e*uFirst.w*.02;c=vec3(texelFetch(uPicture,ivec2((k+.5-s)*z),0).r,texelFetch(uPicture,ivec2((k*.995+.5)*z),0).g,texelFetch(uPicture,ivec2((k*.99+.5+s*.5)*z),0).b);}else c=texelFetch(uPicture,p,0).rgb;
  float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,.86)*uTint;c=(c-.5)*1.06+.5+.004;
  if(kr!=0.)c+=vec3(.05,.055,.06)*kr;
  // rime on the edges
  if(uSecond.x>0.){vec2 z=vec2(textureSize(uPicture,0)),e=abs(v-.5)*2.;float w=pow(max(e.x,e.y),3.)*.7+dot(e,e)*.16,k=n(vec2(p)*.09)*.5+n(vec2(p)*.23+9.)*.3+abs(n(vec2(p.x+p.y,p.x-p.y)*.31)-.5)*.5;float s=smoothstep(.0,.34,w-1.12+uSecond.x*.52+(k-.5)*.42);c=mix(c,vec3(.6,.68,.8)*(.35+dot(c,vec3(.6))+k*.25),s*.62);}
  // dark corners, pulse, breath
  vec2 q=v-.5;{float r2=dot(q,q);c*=1.-r2*.75;c*=1.-clamp((r2*2.6-.22)*(uFirst.z+uFirst.x*.55),0.,.93);c=mix(c,c*vec3(1.05,.93,.93),uFirst.x);c+=vec3(.05,.055,.07)*uFirst.y*smoothstep(.12,.5,r2);}
  c+=(h(vec2(p)+fract(uTime)*97.)-.5)*GRAIN;
  c*=uBrightness;
  // 15-bit colours with a pattern of points between them
  const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  float b=(B[(p.x&3)+(p.y&3)*4]+.5)/16.-.5;
  c=floor(clamp(c,0.,1.)*31.+.5+b)/31.;o=vec4(c,1.);}
