// Liquid-glass shell: a refractive, slowly morphing blob that holds the eye (runrobrun-style fluid glass).
import * as THREE from './three.module.js';

const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
uniform float uTime; uniform float uAmp; uniform float uFreq;
float disp(vec3 p){ return snoise(p*uFreq+vec3(uTime*.18,uTime*.13,-uTime*.11))*uAmp + snoise(p*uFreq*2.1-vec3(uTime*.09))*uAmp*.35; }
`;

export function createGlass() {
  const geo = new THREE.IcosahedronGeometry(1, 96);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, thickness: .45, roughness: .04, ior: 1.12,
    clearcoat: 1, clearcoatRoughness: .04, iridescence: .35, iridescenceIOR: 1.2,
    attenuationColor: new THREE.Color(0xfff1e4), attenuationDistance: 8, envMapIntensity: 1.1, specularIntensity: 1,
    transparent: true, opacity: 1,
  });
  const uniforms = { uTime: { value: 0 }, uAmp: { value: .1 }, uFreq: { value: .75 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + NOISE);
    // displace along the normal and rebuild the normal from two neighbours, so the light stays smooth
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `
      vec3 nrm = normalize(normal);
      vec3 tng = normalize(cross(nrm, abs(nrm.y) < .99 ? vec3(0.,1.,0.) : vec3(1.,0.,0.)));
      vec3 btn = normalize(cross(nrm, tng));
      float e = .01;
      vec3 p0 = position + nrm * disp(position);
      vec3 pa = position + tng * e; pa = pa + normalize(pa) * disp(pa);
      vec3 pb = position + btn * e; pb = pb + normalize(pb) * disp(pb);
      vec3 objectNormal = normalize(cross(pa - p0, pb - p0));
      if (dot(objectNormal, nrm) < 0.) objectNormal = -objectNormal;
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3( tangent.xyz );
      #endif`);
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = p0;');
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return { mesh, uniforms, mat };
}

