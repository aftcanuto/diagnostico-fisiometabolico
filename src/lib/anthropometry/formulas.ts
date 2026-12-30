/** Low-level equations use named, canonical-unit inputs. Applicability is enforced by engine.ts. */
export const correctedGirth = (girthCm:number,skinfoldMm:number) => girthCm-Math.PI*skinfoldMm/10;
export const somatotypeGirth = (girthCm:number,skinfoldMm:number) => girthCm-skinfoldMm/10;
export function martinMuscle(p:{height:number;thigh:number;forearm:number;calf:number}):number {
  return (p.height*(.0553*p.thigh**2+.0987*p.forearm**2+.0331*p.calf**2)-2445)/1000;
}
export function leeMuscle(p:{height:number;arm:number;thigh:number;calf:number;age:number;sex:'M'|'F';category:number}):number {
  return p.height/100*(.00744*p.arm**2+.00088*p.thigh**2+.00441*p.calf**2)+(p.sex === 'M'?2.4:0)-.048*p.age+p.category+7.8;
}
export function kerrComponent(p:{height:number;sum:number;component:'muscle'|'adipose'}):number {
  const scale = 170.18/p.height;
  const z = p.component === 'muscle' ? (p.sum*scale-207.21)/13.74 : (p.sum*scale-116.41)/34.79;
  return p.component === 'muscle' ? (24.5+4.4*z)/scale**3 : (25.6+5.85*z)/scale**3;
}
export function martinBone(p:{height:number;humerus:number;femur:number;wrist:number;bimalleolar:number}):number {
  return .6*p.height*(p.humerus+p.femur+p.wrist+p.bimalleolar)**2*.0001;
}
export function rochaBone(p:{height:number;wrist:number;femur:number}):number {
  return 3.02*((p.height/100)**2*(p.wrist/100)*(p.femur/100)*400)**.712;
}
export function ectomorphy(hwr:number):number {
  return hwr >= 40.75 ? .732*hwr-28.58 : hwr > 38.25 ? .463*hwr-17.63 : .1;
}
export function classifySomatotype(endo:number,meso:number,ecto:number):string {
  const values = [endo,meso,ecto];
  if (Math.max(...values)-Math.min(...values) <= 1) return 'Central';
  const close = (a:number,b:number) => Math.abs(a-b) <= .5;
  if (endo > meso && endo > ecto) {
    if (close(meso,ecto)) return 'Endomorfo equilibrado';
    return meso > ecto ? 'Endo-mesomorfo' : 'Endo-ectomorfo';
  }
  if (meso > endo && meso > ecto) {
    if (close(endo,ecto)) return 'Mesomorfo equilibrado';
    return endo > ecto ? 'Meso-endomorfo' : 'Meso-ectomorfo';
  }
  if (ecto > endo && ecto > meso) {
    if (close(endo,meso)) return 'Ectomorfo equilibrado';
    return endo > meso ? 'Ecto-endomorfo' : 'Ecto-mesomorfo';
  }
  if (close(endo,meso) && ecto < Math.min(endo,meso)) return 'Endomorfo-mesomorfo';
  if (close(meso,ecto) && endo < Math.min(meso,ecto)) return 'Mesomorfo-ectomorfo';
  if (close(endo,ecto) && meso < Math.min(endo,ecto)) return 'Endomorfo-ectomorfo';
  return 'Central';
}
export function phantomZ(p:{value:number;height:number;mean:number;sd:number;dimension:1|2|3}):number|null {
  if (![p.value,p.height,p.mean,p.sd].every(Number.isFinite) || p.height <= 0 || p.sd <= 0) return null;
  const result = (p.value*(170.18/p.height)**p.dimension-p.mean)/p.sd;
  return Number.isFinite(result) ? result : null;
}
export function mirwaldOffset(p:{height:number;sittingHeight:number;mass:number;age:number;sex:'M'|'F'}):number {
  const leg = p.height-p.sittingHeight, ratio = 100*p.mass/p.height;
  return p.sex === 'M'
    ? -9.236+.0002708*leg*p.sittingHeight-.001663*p.age*leg+.007216*p.age*p.sittingHeight+.02292*ratio
    : -9.376+.0001882*leg*p.sittingHeight+.0022*p.age*leg+.005841*p.age*p.sittingHeight-.002658*p.age*p.mass+.07693*ratio;
}
// These kernels require the anatomical sites specified by the original protocol.
export function petroskiDensity(p:{sum4:number;age:number;sex:'M'|'F';mass:number;height:number}):number {
  return p.sex === 'M'
    ? 1.10726863-.00081201*p.sum4+.00000212*p.sum4**2-.00041761*p.age
    : 1.02902361-.00067159*p.sum4+.00000242*p.sum4**2-.00026073*p.age-.00056009*p.mass+.00054649*p.height;
}
export function jacksonDensity(p:{sum3:number;age:number}):number {
  return 1.0994921-.0009929*p.sum3+.0000023*p.sum3**2-.0001392*p.age;
}
export function jacksonMaleDensity(p:{sum3:number;age:number}):number {
  return 1.10938-.0008267*p.sum3+.0000016*p.sum3**2-.0002574*p.age;
}
export function jacksonPollock7Density(p:{sum7:number;age:number;sex:'M'|'F'}):number|null {
  if (!Number.isFinite(p.sum7) || p.sum7 <= 0 || !Number.isFinite(p.age)) return null;
  const density = p.sex === 'M'
    ? 1.112-.00043499*p.sum7+.00000055*p.sum7**2-.00028826*p.age
    : 1.097-.00046971*p.sum7+.00000056*p.sum7**2-.00012828*p.age;
  return Number.isFinite(density) && density > 0 ? density : null;
}
export function siriFatPercent(density:number):number|null {
  if (!Number.isFinite(density) || density <= 0) return null;
  const percent = 495/density-450;
  return Number.isFinite(percent) && percent >= 0 && percent <= 100 ? percent : null;
}

const durninWomersleyCoefficients = {
  M: [
    // Durnin-Rahaman (1967), adolescent boys; retained only for age 16 here.
    {min:16,max:16,a:1.1533,b:.0643},
    {min:17,max:19,a:1.1620,b:.0630},
    {min:20,max:29,a:1.1631,b:.0632},
    {min:30,max:39,a:1.1422,b:.0544},
    {min:40,max:49,a:1.1620,b:.0700},
    {min:50,max:72,a:1.1715,b:.0779},
  ],
  F: [
    // Durnin-Rahaman (1967), adolescent girls; retained only for age 16 here.
    {min:16,max:16,a:1.1369,b:.0598},
    {min:17,max:19,a:1.1549,b:.0678},
    {min:20,max:29,a:1.1599,b:.0717},
    {min:30,max:39,a:1.1423,b:.0632},
    {min:40,max:49,a:1.1333,b:.0612},
    {min:50,max:72,a:1.1339,b:.0645},
  ],
} as const;

export function durninWomersleyDensity(p:{sum4:number;age:number;sex:'M'|'F'}):number|null {
  if (!Number.isFinite(p.sum4) || p.sum4 <= 0 || !Number.isFinite(p.age)) return null;
  const age = Math.floor(p.age);
  const band = durninWomersleyCoefficients[p.sex].find(item => age >= item.min && age <= item.max);
  if (!band) return null;
  const density = band.a-band.b*Math.log10(p.sum4);
  return Number.isFinite(density) && density > 0 ? density : null;
}
