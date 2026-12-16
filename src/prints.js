// All three illustrations share one halftone grid. Coordinates start at
// the bottom of the hero so the artwork grows into the available margins.
function pigmentPrints(width,height,depth) {
  const {sin,cos,exp,abs,max,min,hypot,PI} = Math;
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
  const leaves = [], sunrise = [], peaks = [];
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

  // Each sprig follows a quadratic stem. Leaves are specified by their
  // attachment point, tip, half-width and curvature in local coordinates.
  function sprig(start,mid,end,light,blades) {
    const at = (t,axis) => (1-t)**2*start[axis]+2*t*(1-t)*mid[axis]+t*t*end[axis];
    const parts = [];
    function segment(x,y,tx,ty,r,bend,stem) {
      const dx=tx-x, dy=ty-y;
      const length=hypot(dx,dy);
      parts.push({x,y,dx:dx/length,dy:dy/length,length,r,bend,stem,
        left:min(x,tx)-r-abs(bend),right:max(x,tx)+r+abs(bend)});
    }
    for(let i=0;i<24;i++){
      const a=i/24,b=(i+1)/24;
      segment(at(a,0),at(a,1),at(b,0),at(b,1),.015-.007*a,0,true);
    }
    for(const [t,x,y,r,bend] of blades) segment(at(t,0),at(t,1),x,y,r,bend,false);
    return {parts,light};
  }
  const left = [
    sprig([-.12,-.15],[.03,.4],[.53,.6],.89,[
      [.29,-.12,.53,.101,-.04],[.36,.46,.19,.099,.062],
      [.55,-.055,.92,.11,-.048],[.68,.69,.4,.11,.028],
      [.84,.39,1.04,.102,-.041],[1,.85,.85,.097,-.041]
    ]),
    sprig([.08,-.12],[.49,.15],[.94,.13],.65,[
      [.26,.018,.185,.067,.032],[.39,.69,-.065,.075,.04],
      [.58,.74,.32,.075,-.048],[.79,1.056,-.055,.07,.01],
      [1,1.29,.23,.052,-.025]
    ])
  ];
  const right = [
    sprig([-.16,-.09],[.36,.16],[.45,.69],.67,[
      [.26,-.09,.56,.123,-.066],[.38,.55,.195,.078,.044],
      [.55,.018,.82,.102,.048],[.66,.8,.5,.094,.032],
      [.84,.186,.94,.092,.029],[1,.51,1.08,.107,-.044]
    ]),
    sprig([.09,-.16],[.55,.06],[.83,.26],.95,[
      [.33,.7,-.07,.095,.008],[.55,.62,.39,.075,.032],
      [.7,1.12,.052,.075,.055],[1,1.11,.49,.085,.024]
    ])
  ];
  function foliage(i,x) {
    const side = x<width/2 ? left : right;
    const w = width*.34, h = unit*.42;
    const stemWidth = pitch*.73/min(w,h);
    const u = min(x,width-x)/w;
    const branches = side.map(({parts,light})=>({
      light, parts:parts.filter(p=>u>=p.left && u<=p.right)
    }));
    for(let j=0;j*pitch<1.12*h;j++){
      const v = (j+.5)*pitch/h;
      let tint=0;
      for(const {parts,light} of branches) {
        for(const p of parts) {
          const t = ((u-p.x)*p.dx+(v-p.y)*p.dy)/p.length;
          if(t<=0 || t>=1) continue;
          const d = (v-p.y)*p.dx-(u-p.x)*p.dy;
          if(p.stem) {
            if(abs(d)<max(stemWidth,p.r)) tint=max(tint,light*.93);
            continue;
          }
          const arc = sin(PI*t);
          const off = (d-p.bend*arc)/(p.r*arc**.77);
          if(abs(off)>=1) continue;
          const veins = cos((t-abs(off)*.135)*PI*18);
          const fold = off>0 ? .78 : .49;
          tint = light*(abs(off)<.047 ? .11 : fold+.16*arc-.17*abs(off)+.11*veins);
        }
      }
      if(tint>0) print(leaves,i,j,tint,clamp(v)*3);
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
    foliage(i,x);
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
  return [leaves,sunrise,peaks];
}
