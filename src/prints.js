// All three illustrations share one halftone grid. Coordinates start at
// the bottom of the hero so the artwork grows into the available margins.
function pigmentPrints(width,height,depth) {
  const {sin,exp,abs,max,min,hypot} = Math;
  const clamp = n => max(0,min(1,n));
  const hill = x => exp(-x*x);
  const pitch = max(3,Math.round(width/355));
  const cols = Math.ceil(width/pitch);
  const unit = min(height,width*1.05,depth*6.1,depth*1.86+max(0,width-800));
  const bayer = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];
  const forest = [], sunrise = [], peaks = [];
  function print(sheet,i,j,tint,layer) {
    const rank = (bayer[(j%4)*4+i%4]+.5)/16;
    const value = clamp((tint-.36*rank)/.64);
    if (!value) return;
    sheet.push({
      x:(i+.5)*pitch, y:height-(j+.5)*pitch, layer,
      size:pitch*(.17+.225*value), opacity:.17+.63*value
    });
  }

  function sample(i) {
    const n = sin(i*123.451)*7543;
    return n-Math.floor(n)-.5;
  }
  function noise(x) {
    const i = Math.floor(x), f = x-i;
    return sample(i)+(sample(i+1)-sample(i))*f*f*(3-2*f);
  }
  function ridges(x) {
    return [
      .074+.305*hill((x-.045)*5.3)+.36*hill((x-.93)*5.65)+.06*hill((x-.22)*17),
      .042+.31*hill((x+.05)*6.2)+.245*hill((x-.857)*7.4)+.061*hill((x-.72)*10),
      -.018+.28*hill((x-.088)*5.2)+.325*hill((x-1.02)*6.2),
      -.052+.225*hill((x+.03)*5.5)+.197*hill((x-.84)*5.7)
    ].map((base,k)=>{
      const u = x+43*k;
      return base + .066*noise(13*u)+.034*noise(37*u)+.016*noise(87*u)
        +.009*noise(218*u)+.005*noise(453*u);
    });
  }

  // Stagger three stands of firs. A low clearing keeps the type in open sky.
  const trees = [];
  for (let k=0;k<3;k++) {
    const spacing = min(width*.14,unit*[.021,.042,.095][k]);
    for(let n=0;n*spacing<width+spacing;n++) {
      const seed = 71*k+n;
      const x = (n+.63*sample(seed+48))*spacing;
      const u = x/width;
      const edge = hill((u-.024)*5.4)+hill((u-.94)*5.9);
      const base = unit*[.024+.15*edge,-.017+.073*edge,-.066][k];
      const h = unit*(.63+.85*edge)*[.105,.169,.32][k]*(1+.61*sample(seed+92));
      const r = h*(.225+.07*sample(seed+33));
      trees.push({x,base,h,r,seed,k});
    }
  }
  function woodland(i,x) {
    const column = trees.filter(tree=>abs(x-tree.x)<tree.r);
    const tints = new Float32Array(Math.ceil(height/pitch));
    const layers = new Uint8Array(tints.length);
    for(const {x:centre,base,h,r,seed,k} of column) {
      const offset = (x-centre)/r;
      const side = seed+(offset<0 ? 0 : 37);
      for(let j=max(0,Math.floor(base/pitch));j*pitch<base+h;j++) {
        const down = (base+h-(j+.5)*pitch)/h;
        if(down<=0) continue;
        // Sloping boughs, broken at the tips, with mist between stands.
        const d = abs(offset);
        const branch = down*12-d*1.45+side+.31*noise(down*9+side);
        const phase = branch-Math.floor(branch);
        const spread = down**.74*(.48+.46*phase+.31*noise(side+down*18));
        const grain = sample(i+177*j+seed);
        if(d>max(.042,spread*(1+.36*grain))) continue;
        const shade = .9+.24*grain+.14*offset+.12*phase;
        const mist = clamp((1-down)*(k===2 ? 1.6 : 2.3));
        const ink = [.38,.61,.94][k]*shade*mist;
        if(ink>tints[j]) {
          tints[j]=ink;
          layers[j]=k;
        }
      }
    }
    for(let j=0;j<tints.length;j++) {
      if(tints[j]) print(forest,i,j,tints[j],layers[j]*1.5);
    }
  }

  const horizon = min(depth*.59,unit*.158);
  const radius = min(width*.094,unit*.141);
  const sunX = width*.819;
  function light(i,x) {
    const u=x/width, dx=(x-sunX)/radius;
    for(let j=0;j*pitch<horizon+radius*2;j++) {
      const y=(j+.5)*pitch;
      if(y>=horizon) {
        const dy = (y-horizon)/radius;
        const r = hypot(dx,dy-.68);
        if(r<=1) {
          const slits = dy<.52 && j%4===0;
          if(!slits) print(sunrise,i,j,.39+dy*.29+.08*(1-r),0);
        } else if (u<.35) {
          const cloud = .83+.21*noise(16*u)+.13*noise(38*u)+.073*noise(98*u);
          const edge = hill((u-.08)*6.3);
          const distance = dy-cloud;
          const mist = (distance>0 ? hill(distance*7) : hill(distance*3.8))*edge;
          const streak = hill((dy-.258-.041*noise(27*u))*13)*hill((u-.189)*7.2);
          print(sunrise,i,j,(mist+.68*streak)*(.43+.21*noise(j*.7))*clamp((.35-u)/.1),0);
        }
      } else {
        const t = (horizon-y)/horizon;
        const wind = noise(25*u+17*j);
        const swell = sin(53*u+6*t+4*noise(8*u+j));
        const line = noise(j*.86)*.46+wind*.41+swell*.13+.16*sin(13*u+27*t+3*noise(u*5+8*t));
        const glitter = hill(dx/(.48+.92*t))*(.45+wind);
        const tint = .39+.13*t+line-glitter;
        print(sunrise,i,j,tint,1+2*t);
      }
    }
  }

  for(let i=0;i<cols;i++) {
    const x=(i+.5)*pitch;
    woodland(i,x);
    light(i,x);
    const levels=ridges(x/width);
    const top=max(...levels)*unit;
    for(let j=0;j*pitch<top;j++) {
      const altitude=(j+.5)*pitch/unit;
      let k=levels.length-1;
      while(k>=0 && levels[k]<altitude) k--;
      if(k<0) continue;
      const tint=(.395+k*.17)*(.10+.90*exp(-(levels[k]-altitude)*(k===3?9:14)));
      print(peaks,i,j,tint,k);
    }
  }
  return [forest,sunrise,peaks];
}
