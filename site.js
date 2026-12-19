// Both devices are in standby outside their active time.
function estimate(changes) {
  const refreshHours = changes / 60;
  const annualKWh = (watts, hours) => (watts * hours + 0.5 * (24 - hours)) * 365 / 1000;
  const lcd = annualKWh(41, 12);
  const paper = annualKWh(8.3, refreshHours);
  return {lcd, paper, saving: 100 * (1 - paper / lcd)};
}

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

// Each grain follows its own path as the captions change.
function pigmentField(canvas, motion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const hero = canvas.parentElement;
  const button = hero.querySelector('.primary');
  const clamp = n => Math.max(0,Math.min(1,n));
  const smooth = x => x*x*(3-2*x);
  let width, height, title, copy, travel, dots;
  let playing = false, frame, elapsed = 0, started = null;
  let scene = 0, previous = -1;

  // Match nearby dots in vertical strips so they cross the page in small
  // coherent groups. Several grains can share a cell in a sparser print.
  function assign(sheet,count) {
    const strip = p => Math.floor(p.x/20);
    sheet.sort((a,b)=>strip(a)-strip(b) || a.y-b.y);
    const targets = [];
    for (let i=0; i<sheet.length; i++) {
      const end = Math.round((i+1)*count/sheet.length);
      const amount = end-targets.length;
      const point = sheet[i];
      const opacity = 1-(1-point.opacity)**(1/amount);
      const target = {...point,opacity};
      while (targets.length<end) targets.push(target);
    }
    return targets;
  }

  function compose() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    const scale = Math.min(devicePixelRatio,2,3200/width);
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.fillStyle = getComputedStyle(hero).getPropertyValue('--blue').trim();
    const depth = height-button.offsetTop-button.offsetHeight;
    const sheets = pigmentPrints(width,height,depth);
    const count = Math.max(...sheets.map(sheet=>sheet.length));
    const targets = sheets.map(sheet=>assign(sheet,count));
    const mark = hero.querySelector('.hero-mark');
    title = {half:mark.offsetWidth/2+8, top:mark.offsetTop-20, bottom:mark.offsetTop+mark.offsetHeight+20};
    copy = {half:Math.min(width*.47,Math.max(260,width*.19)), top:title.bottom, bottom:height-depth+10};
    travel = Math.min(height*.37,width*.22,depth*1.9,310);
    let seed = 1701;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed/2147483647;
    }
    dots = Array.from({length:count},(_,i)=>{
      const points = targets.map(sheet=>sheet[i]);
      return {
        points, flightOpacity:.24+.14*random(), lag:random(), weight:random(),
        dx:random()-.5, dy:random()-.5, phase:random()*Math.PI*2,
        flake:random()<.075 ? 1.15+random()*1.6 : 0
      };
    });
    sync();
  }

  function clearance(x,y,box) {
    return Math.max(Math.abs(x-width/2)-box.half,box.top-y,y-box.bottom);
  }

  function render(time) {
    const opening = previous<0;
    ctx.clearRect(0,0,width,height);
    for (const dot of dots) {
      const to = dot.points[scene];
      const from = opening ? null : dot.points[previous];
      const u = to.x/width;
      const order = .48*to.layer/3+.31*(scene===1 ? 1-u : u)+.21*dot.lag;
      const delay = order*(opening ? 1420 : 890);
      const duration = (opening ? 1600 : 980)+dot.weight*(opening ? 540 : 410);
      const t = clamp((time-delay)/duration);
      if (opening && t===0) continue;
      let x=to.x, y=to.y, size=to.size, opacity=to.opacity;
      let flutter=0, tilt=0;

      if (t<1) {
        const p = smooth(t);
        const arc = 4*t*(1-t);
        const gust = Math.sin(18*u+to.layer*1.4);
        const wind = Math.sin(dot.phase+5*t);
        const span = travel*(.35+.7*dot.weight);
        const side = u<.5 ? -1 : 1;
        // The first print gathers from loose dust. Subsequent paths begin
        // exactly at the previous print, including size and opacity.
        const sx = from ? from.x : to.x+span*(dot.dx+.31*side);
        const sy = from ? from.y : to.y+span*(1.35*dot.dy-.43);
        x += (sx-to.x)*(1-p)+span*arc*(.18*gust+.32*dot.dx+.08*wind);
        y += (sy-to.y)*(1-p)+span*arc*(.23*dot.dy-.17+.09*wind);
        if (x<0 || x>width || y<0 || y>height) continue;
        const margin = Math.min(clearance(x,y,title),clearance(x,y,copy));
        const space = smooth(clamp(margin/34));
        const sourceOpacity = from ? from.opacity : 0;
        opacity = sourceOpacity+(opacity-sourceOpacity)*p;
        opacity += (dot.flightOpacity-opacity)*arc*.76;
        opacity *= 1-(1-space)*smooth(clamp(arc*2));
        if (opacity<.004) continue;
        size += ((from ? from.size : size*.45)-size)*(1-p);
        size *= 1+.36*arc;
        flutter = dot.flake*arc;
        tilt = dot.phase+(1-t)*6;
      }
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      if (flutter>.3) {
        const a = size*(1+flutter);
        const ax = a*Math.cos(tilt), ay = a*Math.sin(tilt);
        const b = .16+.5*Math.abs(Math.cos(tilt*1.65));
        ctx.moveTo(x-ax,y-ay);
        ctx.lineTo(x-ay*b,y+ax*b);
        ctx.lineTo(x+ax,y+ay);
        ctx.lineTo(x+ay*b*.72,y-ax*b*.72);
        ctx.closePath();
      } else {
        ctx.arc(x,y,size,0,2*Math.PI);
      }
      ctx.fill();
    }
  }

  // Once the ink settles the canvas stays untouched until the caption changes.
  function tick(now) {
    const time = elapsed+Math.max(0,now-started);
    render(time);
    if (time<(previous<0 ? 3560 : 2280)) frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    const now = performance.now();
    if (started!==null) elapsed += now-started;
    started = null;
    if (!dots) return;
    if (motion.matches) return render(Infinity);
    if (!playing) return render(elapsed);
    started = now;
    tick(now);
  }
  new ResizeObserver(compose).observe(hero);
  return (running,index) => {
    if (index!==scene) {
      previous = scene;
      scene = index;
      elapsed = 0;
      started = null;
    }
    playing = running;
    sync();
  };
}

// Scroll through the PercepTone film mark, a six-colour print and its source photo.
// Glyph coverage and print colours are precomputed so file:// previews work too.
function perceptonePrint({width, height, palette, dots, mask, maskHeight}) {
  const section = document.querySelector('#perceptone');
  const view = section.querySelector('.tone-view');
  const stage = section.querySelector('.tone-stage');
  const mark = section.querySelector('h2');
  const canvas = section.querySelector('canvas');
  const photo = section.querySelector('.tone-photo');
  const copy = section.querySelector('p');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0,Math.min(1,n));
  function smooth(n) {
    const t = clamp(n);
    return t*t*(3-2*t);
  }

  // Match each destination to a point in the original lettering. Bias the
  // matching by column so that individual letters unravel in a broad wave.
  function prepare() {
    const bits = atob(mask), stride = bits.length*8/maskHeight;
    const source = [];
    for (let x=0;x<stride;x++) {
      for (let y=0;y<maskHeight;y++) {
        const index = y*stride+x;
        if (bits.charCodeAt(index>>3) & (1<<(index%8))) source.push(index);
      }
    }
    let seed=6284;
    const random = () => (seed=seed*16807%2147483647)/2147483647;
    const grains = [];
    for (const byte of atob(dots)) {
      let code = byte.charCodeAt(0);
      for (let k=0;k<3;k++) {
        const i = grains.length;
        const x = (i%width+.5)/width-.5;
        const y = (Math.floor(i/width)+.5)/height-.5;
        const u = clamp(.5 + x*.77 + (random()-.5)*.48);
        const index = source[Math.min(source.length-1, Math.floor(u*source.length))];
        const sx = (index%stride+.5)/stride-.5;
        const sy = (Math.floor(index/stride)+.5-maskHeight/2)/stride;
        grains.push({x,y,sx,sy,ink:code%6,delay:.41*(sx+.5)+.095*random(),
          dx:(random()-.5)*.29,dy:(random()-.5)*.40});
        code = Math.floor(code/6);
      }
    }
    return grains;
  }

  // Rasterise small round stamps once. During a scroll frame we only copy
  // their pixels, with no per-dot canvas paths or colour string allocations.
  function makeStamps() {
    const tile = document.createElement('canvas');
    tile.width=tile.height=4;
    const brush=tile.getContext('2d',{willReadFrequently:true});
    function stamp(rgb) {
      brush.clearRect(0,0,4,4);
      brush.fillStyle=rgb;
      brush.beginPath();
      brush.arc(2,2,2,0,Math.PI*2);
      brush.fill();
      return new Uint32Array(brush.getImageData(0,0,4,4).data.buffer);
    }
    const pigments = palette.map(stamp);
    const gradient = brush.createLinearGradient(0,0,64,0);
    for (const [at,colour] of [[0,'#00d2ff'],[.25,'#2979ff'],[.55,'#9d4edd'],[.82,'#f72585'],[1,'#ff2a2a']]) {
      gradient.addColorStop(at,colour);
    }
    tile.width=64;
    brush.fillStyle=gradient;
    brush.fillRect(0,0,64,1);
    const colours = brush.getImageData(0,0,64,1).data;
    const signature = Array.from({length:64},(_,i)=>stamp('rgb('+colours.slice(i*4,i*4+3).join(',')+')'));
    return {pigments,signature};
  }

  let grains, stamps, frame, bitmap, pixels, active=false, previous=-1, painted=-1;
  function draw(t) {
    grains ??= prepare();
    stamps ??= makeStamps();
    const w=canvas.width, h=canvas.height, size=Math.min(w,h);
    if (!bitmap || bitmap.width!==w) {
      bitmap=ctx.createImageData(w,h);
      pixels=new Uint32Array(bitmap.data.buffer);
    }
    pixels.fill(0);
    for (const g of grains) {
      const p=smooth((t-g.delay)/.495), arc=4*p*(1-p);
      const x=Math.round(w/2-2+g.sx*w*.93*(1-p)+(g.x*p+arc*g.dx)*size);
      const y=Math.round(h/2-2+g.sy*w*.93*(1-p)+(g.y*p+arc*g.dy)*size);
      if(x<0||x>w-4||y<0||y>h-4) continue;
      const stamp = p<.28+g.delay*.45 ? stamps.signature[Math.floor((g.sx+.5)*64)] : stamps.pigments[g.ink];
      for (let row=0;row<4;row++) {
        const pos=(y+row)*w+x, k=row*4;
        pixels[pos]=stamp[k];
        pixels[pos+1]=stamp[k+1];
        pixels[pos+2]=stamp[k+2];
        pixels[pos+3]=stamp[k+3];
      }
    }
    ctx.putImageData(bitmap,0,0);
  }

  function render() {
    frame=0;
    if (!active || reduced.matches) return;
    const rect=section.getBoundingClientRect();
    const t=clamp(-rect.top/(rect.height-view.offsetHeight));
    if (t===previous) return;
    previous=t;
    const dissolve=smooth((t-.045)/.085);
    const resolve=smooth((t-.82)/.14);
    const travel=clamp((t-.085)/.66);
    const gap=copy.offsetLeft>stage.offsetLeft+stage.clientWidth ? 0 : (stage.clientHeight-mark.clientHeight)/2;
    copy.style.transform='translateY('+(-gap*(1-smooth((t-.04)/.24)))+'px)';
    mark.style.opacity=1-dissolve;
    canvas.style.opacity=resolve===1 ? 0 : dissolve;
    photo.style.opacity=resolve;
    if (dissolve>0 && resolve<1 && travel!==painted) {
      draw(travel);
      painted=travel;
    }
  }
  function schedule() {
    if (!frame && active && !reduced.matches) frame=requestAnimationFrame(render);
  }
  function resize() {
    if (reduced.matches) return;
    const w=Math.round(canvas.height*stage.clientWidth/stage.clientHeight);
    if (canvas.width!==w) canvas.width=w;
    painted=previous=-1;
    schedule();
  }
  function mode() {
    section.classList.toggle('moving',!reduced.matches);
    if (reduced.matches) {
      for (const el of [mark,photo,canvas,copy]) el.removeAttribute('style');
    } else resize();
  }
  mode();
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    schedule();
  },{rootMargin:'250px'}).observe(section);
  new ResizeObserver(resize).observe(stage);
  reduced.addEventListener('change',mode);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',resize);
}

(() => {
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const header = $('.header');
  const menuButton = $('.menu-toggle');
  const menu = $('#menu');
  const pageLinks = $$('#menu a');
  const contactLink = $('.contact-link');
  const sections = pageLinks.map(link => $(link.hash));
  let ticking = false;
  function positionHeader() {
    header.classList.toggle('opaque', scrollY > 12);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    if (atEnd) contactLink.setAttribute('aria-current','location');
    else contactLink.removeAttribute('aria-current');
    const active = atEnd ? sections.at(-1) : sections.findLast(section => section.getBoundingClientRect().top <= innerHeight*.36);
    pageLinks.forEach((link, i) => {
      if (sections[i] === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    ticking = false;
  }
  function trackHeader() {
    if (!ticking) {
      requestAnimationFrame(positionHeader);
      ticking = true;
    }
  }
  positionHeader();
  addEventListener('scroll', trackHeader, {passive: true});
  addEventListener('resize', trackHeader);
  function openMenu(open) {
    header.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    if (open) pageLinks[0].focus({preventScroll:true});
  }
  menuButton.addEventListener('click', () => openMenu(!header.classList.contains('open')));
  document.addEventListener('click', e => {
    if (!menuButton.contains(e.target)) openMenu(false);
  });
  document.addEventListener('focusin', e => {
    if (!header.contains(e.target)) openMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('open')) {
      openMenu(false);
      menuButton.focus();
    }
  });
  matchMedia('(min-width: 961px)').addEventListener('change', () => openMenu(false));
  const languages = $('.lang');
  languages.addEventListener('toggle', () => {
    if (languages.open) openMenu(false);
  });
  function dismissLanguages(e) {
    if (!languages.contains(e.target)) languages.open = false;
  }
  document.addEventListener('click',dismissLanguages);
  document.addEventListener('focusin',dismissLanguages);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && languages.open) {
      languages.open = false;
      $('.lang summary').focus({preventScroll:true});
    }
  });
  for (const item of $$('.lang a')) item.addEventListener('click', () => {
    item.hash = menu.querySelector('[aria-current]')?.hash || '';
  });

  const animateInk = pigmentField($('.pigments'), motionPreference);
  const caption = $('#caption');
  const descriptions = $$('.descriptions p');
  let index = 0, timer, visible = false;
  let erasing = false, count = 0;
  const hold = 4800;

  function renderCaption() {
    caption.textContent = descriptions[index].dataset.title.slice(0,count);
  }
  function selectCaption(next) {
    index = next;
    animateInk(true,index);
    descriptions.forEach((p,i) => {
      if (i === index) p.removeAttribute('aria-hidden');
      else p.setAttribute('aria-hidden','true');
    });
  }
  function length() {
    return descriptions[index].dataset.title.length;
  }
  function tick() {
    count += erasing ? -1 : 1;
    if (count === 0) {
      selectCaption((index+1)%descriptions.length);
      erasing = false;
    }
    renderCaption();
    const complete = count === length();
    if (complete) erasing = true;
    caption.classList.toggle('typing',!complete);
    timer = setTimeout(tick, complete ? hold : count === 0 ? 220 : erasing ? 36 : 73);
  }
  function syncCaption() {
    animateInk(visible && !document.hidden,index);
    clearTimeout(timer);
    caption.classList.remove('typing');
    count = length();
    erasing = true;
    renderCaption();
    if (visible && !document.hidden && !motionPreference.matches) {
      timer = setTimeout(tick,hold);
    }
  }
  motionPreference.addEventListener('change',syncCaption);
  document.addEventListener('visibilitychange',syncCaption);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncCaption();
  }).observe(caption);
  function swipe(target, action) {
    let start;
    target.addEventListener('touchstart', e => {
      start = e.touches.length===1 ? e.touches[0] : null;
    }, {passive:true});
    target.addEventListener('touchend', e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX-start.clientX;
      const dy = e.changedTouches[0].clientY-start.clientY;
      if (Math.abs(dx) > Math.max(48,Math.abs(dy)*1.5)) action(dx<0 ? 1 : -1);
      start = null;
    }, {passive:true});
  }

  const photo = $('.tech-photo');
  const inspect = $('#inspect');
  function zoom(active, x = 50, y = 50) {
    photo.classList.toggle('inspected', active);
    inspect.setAttribute('aria-pressed', String(active));
    if (!active) return;
    // The bottle is a landscape camera original shown in portrait orientation.
    if (photo.children[1].getAttribute('aria-hidden') === null) [x,y] = [y,100-x];
    photo.style.setProperty('--focus-x', x+'%');
    photo.style.setProperty('--focus-y', y+'%');
  }
  inspect.hidden = false;
  photo.addEventListener('click', e => {
    const active = !photo.classList.contains('inspected');
    if (inspect.contains(e.target)) return zoom(active);
    const bounds = photo.getBoundingClientRect();
    zoom(active,100*(e.clientX-bounds.left)/bounds.width,100*(e.clientY-bounds.top)/bounds.height);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') zoom(false);
  });

  const chapters = $$('.chapters details');
  const showPhoto = (group, i) => {
    $$(group+' img').forEach((image, n) => {
      if (n===i) image.removeAttribute('aria-hidden');
      else image.setAttribute('aria-hidden','true');
    });
  };
  chapters.forEach((panel,i) => panel.addEventListener('toggle',() => {
    if (panel.open) {
      for (const other of chapters) if (panel !== other) other.open = false;
      zoom(false);
      showPhoto('.tech-photo',i);
    }
  }));
  const choices = $$('.choices button');
  let current = 0;
  function selectProject(i) {
    current = (i+choices.length)%choices.length;
    choices.forEach((button,n) => button.setAttribute('aria-pressed',String(n===current)));
    showPhoto('.gallery',current);
  }
  choices.forEach((button,i) => button.addEventListener('click',() => selectProject(i)));
  swipe($('.gallery'), dir => selectProject(current + dir));
  $('.choices').hidden = false;

  const copy = $('#copy');
  let clearMessage;
  if (navigator.clipboard?.writeText) copy.hidden = false;
  copy.addEventListener('click', async () => {
    const message = $('.copy-message');
    try {
      await navigator.clipboard.writeText($('.mail a').textContent.trim());
      message.textContent = copy.dataset.success;
    } catch { message.textContent = copy.dataset.error; }
    clearTimeout(clearMessage);
    clearMessage = setTimeout(() => { message.textContent = ''; }, 2300);
  });

  const changes = $('#changes');
  const savingNumber = $('#saving');
  const lcdNumber = $('#lcd-kwh');
  const paperNumber = $('#paper-kwh');
  const paperBar = $('#paper-bar');
  const lcdBar = $('#lcd-bar');
  const full = estimate(0).lcd;
  let displayed;
  let frame;
  let started = false;

  const format = new Intl.NumberFormat(document.documentElement.lang,{minimumFractionDigits:1,maximumFractionDigits:1}).format;
  function paint(values) {
    displayed = values;
    savingNumber.textContent = Math.round(values.saving)+'%';
    lcdNumber.textContent = format(values.lcd);
    paperNumber.textContent = format(values.paper);
    lcdBar.style.transform = 'scaleX(' + values.lcd/full + ')';
    paperBar.style.transform = 'scaleX(' + values.paper/full + ')';
  }
  function updateEstimate(duration) {
    cancelAnimationFrame(frame);
    const n = Number(changes.value);
    const target = estimate(n);
    $('.range output').value = n;
    changes.style.setProperty('--range',(n-1)/239*100+'%');
    if (!duration || motionPreference.matches) return paint(target);
    const from = displayed;
    const start = performance.now();
    function tick(now) {
      const t = Math.max(0,(now-start)/duration);
      if (t >= 1) return paint(target);
      const progress = 1 - (1-t)**3;
      const interpolate = key => from[key] + (target[key]-from[key])*progress;
      paint({lcd:interpolate('lcd'), paper:interpolate('paper'), saving:interpolate('saving')});
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  // Only the first view counts up from zero. A drag takes priority over the intro.
  const intro = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || started) return;
    intro.disconnect();
    started = true;
    paint({lcd:0, paper:0, saving:0});
    updateEstimate(1550);
  }, {threshold:0});
  changes.addEventListener('input', () => {
    intro.disconnect();
    updateEstimate(started ? 180 : 0);
    started = true;
  });
  motionPreference.addEventListener('change', () => {
    if (motionPreference.matches) updateEstimate(0);
  });
  updateEstimate(0);
  $('.range').hidden = false;
  if (!motionPreference.matches) intro.observe($('.result'));
})();

perceptonePrint({"width":180,"height":180,"palette":["#212731","#fcfbf6","#b54132","#e6b644","#36588b","#3e8358"],"dots":"gYGBOS05dTd1N3U3dXV1N3U3LSsrKytzf4E3Ky11gXmBglF1gTE5OTl1N3V/f39/fzd1c3Nzc3M3N3U3mj2aYX9bN4eZM3U3dD2ZpaUzdXU3KystmT10N3M3mkV2PUWmPaajozc6OnY9mIWaP3Z2Nzc3NzdzNzd1gaSBdXY9UTc6mTGmN3V2cz2ZP3VzNytzN1A3LS03dX+FUTF1gTd0dj91Nzl0hTc5UVE3dnVzczctmZc3PzqYh1F/hTF1gnR1ozd1MVCFUTF1KzcrT389N3NzMT84gnamPaY/mTd0MZkxdDF2dj1QNy4sdHNPczd1gFE6UDF0N3QxNzqmUTFRN3RRMaQ5OS03N5k3LSstUaOjN6U3UDdRMVGXczF1MVIxP3Q9UDc3lzcuLS2ZpmOjM8oxpnUrdDF0MTp2PT+HhXY9dHMrc3M3czdPNzc5mDdQfzGYOTp0MS2ZNzmZUaM5dDGYOSw3MTEtjHY6UHU/LTc3T6NRdlFRf392dDFcMXRzKy0tLSstTzFSfzE/mFE3UU83LXY3P5l1MXSFPXQ3czd0cyt0h1x5pqNReSwrK3SFozE0Pz8xmYd2hXQ3K3NzK3UrdU9/MZhRMZgxP3Q9dDd2N3YxmKM3UaMxUE8rLHQrpIc6UD85LHMrdaM3dD9ReVJRMXWddTF0Ny03MTcxczE/dDE/OTmZN5h1MXU3MVE3dXU/OHaZNyx0T3MxeXyFpnVSWzcrKzdRMXSHdjc/UTF0hVIxdE9Pc3MrmTdRMTp1pjGCMXU3LFI9dDdSPZg3UqMxmDGZNz0th5mBMTM5OnU3N1E3dTF2h6Z/djc6dDFTNyw3Nyx1N5mZN5k5dXZPN3YxMS10T3M3dTFRN3QxdT10MS11OXymh1KFUDF1cytQN1IxUTd0N3ZPMVB/MTctN08rLHSFpTGYP1ExdTctUTFRMVAxmDdQozGYMXQ3LFE3h1ExUDF0hVIxUTF1PXU/UHlSMS0tdYs9UDcxLCxRTzF0hT9RWzF0PS1QK1ExmTctdTGZNz91maMxUjE9MYdQo6WlMzNQMXQ9dTFRYYUxUDE3K3UxdTEtc3MrLVGjMVExdoU9UXMrUTc3OpijMZk3UDemN3Q9dT11UVKLOnU9mIdSMVA5dDc6dFGFdjcsNystLCw3LS0tN5lRMTpQP3R2N1E3Nz1QN3R1T3MxmTEtUDd0Ujd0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h16CmlExgqY/UD1QN1B1czdQo4d5pjlRN2kPS1x1N3Q3dDFQN3RQdX+CXXuAXV0SXDktLSwtLHVzTzc3Xoeme16FMVB5poCmnzM0NHU3OnSmN5iHyoGAXX51MTc0UTeZpTOHMYB/XHt7gHtUbnRPNzE3NzExN083h4JQpod1N6Q/OD50dlJRNyxQo6U3hnk3UY1uSns5N3RQdTF7MTiBgT2Ae3qAgV0OezgtcyssLSwtdDdzfKaGh5hjMVJbnVuHh4emhzE3dDFQmT+YP3t7V343dTc0pmijdIg+poGLXVxdXXtUWnVzMTc3MU9zK083h1CdM3p2dVGmhz46OlAxdDd0MVCHeXk6UI1uS3t1N3WAUaU5ezJ8cjGAe1x7gVxWWjktLSwtLC1RMSw3h6BiYZp7UoUxpVulXKaHUFI3mT90dj9RMYF7D4A3dTctdTGZh4kyelB/e3qAe11uenQxMTcxNzE3K083pKWlgF6FUH+mhz46mFExpjGZN1F5nVt5po1ublw5dTFRPXUxdX9/N4GHXVxdgXsSFDktLVErdXNPfzdzpmOHpoeGplA3mFGHfKaHgqUxUIWYM1CFN117V4A3MS10N1B/MTOYM5h/e3qAXYF4foFPTytPKywsLE83pIdenZ+lOYamgaYxUHmlnTF0N3WFhT90po1vb1p1K1E3OXUxgX85UX/JFVd7gVdWXDktLVE3MTc3Nyw3oHumhnQ0oFA3UoWkh6aFdIdeMZgzpX9eN4FcV4A3UTdRN3R1MT91glB/XXuAe11KgFBPTzc3LSx0MTcsh6Z7poZQh4deM6R5goKkYzGYUX+Fdpg3pmlvblp1N3U3UTdQN3Q6dXmHV1x7gVx6XTktLTEtdHMrLSw3XmOme6ZjpodQhXZjYaMxmIdeMT90MYJjMYEVXYA3dTFRN1E3gTFRgXR/e3qAgIAMgIMxUXNPKzdRNzd1hl6HpnuChz+GUYd2OoamezE/jH95gjF0pod6SlotLXWjh3k6PoBQPaWBFVd7gVx6ezl1czExMSwxT3MrXqamh6afh6YzpjGkn3lehaalmZg/mT9QN8kVe351Ny10N3V1dT9QgXTHXVx7gXoMgKUxMS0tdU8rLC10jHyGpIdSXnmmgaZReaYxpKV5hzFRMaWHh4JcD3p1N3Q3UDFRMXU5dHmBV1Z7e1x6XDl1K1BPKyx1czErn4emY4eGmIZeYTGHplBjUjGkMaQzXjGZMYEUXXg3dTd0N3UxUX9SMZh/e1x7gXtKejktUCssdE9zTyt1faCfh6afh4eYOIaCUoeCh6aHUHYxmFGBMXwXV1p1Nzc3dDF1OXR/UYGHFVeAXFxagYExN3U3Ny0tLDE3Y15SY2M/pId8oDOYM16jeV4xpqWHM6Y9psl7XHh1N3QxUTd0hTEzM3V/XVZ7gXpWWnVzMTEtLDExNy0sjIZipqRjXoempYdchZiGPpiHUTFQf1FdN4AXV1p1N3U3dTdRN3RRf16BX3tce1xagTmZc08xNywtLHVzh16me6Z7plCHh3Sae6aBgl4zhqY/PlA9pMddb3g3dTFRMVAxgVsxM3V/e1R7XXsUXHU3UTErdHM3MTc3aKafY4emM6AzpmN5mjM+UD+mpaWlUaZRhYeNelo5N3U3dTc5dHVRfzOAFVeAXHt4gDktLXUxNzExc0+kpsOGpmNjY15hhnyme6alhl55UjF0NHSFmX9fS3p1dTdRN3RRN1B/mH+Le3p6XHtXXIFPT083UU9zN15/aKafpKSHgoamUYc6mFGCnYemn2OmpYd0gjGMb3qBe1x7ezl0UX8xgT+AFVd7XFxcezkuLSwxKy0xMVCHXoeGhqakh16Hhl6dh4ZQNHSCdlBbMVB5Mcp7elR6gIGBe1ZWVlZWe4CBXVx6XHt7FHVzMTEtUE9zc3t/sGimY4depoemn4eCOqZhpWOdn4c0podSMYDLS3pcXXtcXXtcXMPIVlZWVm5cV4FXezktc3MxNy1RN1E5XodeXqYyUIdeh6akh4CkP6RQMYeHXjEzmFFdFVeAgICAXF1XV3pWaFd7WntaXG+BWjtRMVErLHR5dH+FsGhoh3wrdXmmeVCFUD2CXlKHplCCh6aZgcGNbm56e3t7gVx7XFd7XGh6Vlpcb4FdXTktLStRc09RMVGBfaZppqQtNy10MqZQozd1MYcxMzOZMTlehYJ7V3tce1x7eoBce3p6VnsUe29Wen57XDlQTzEsLXR/XTd0aKGHfCtzc3kxUjc/gIZiUXU3dU83UTF1dJ3Je3hcXFdXe3pcV29cXFxcFFyAfoFdb4NzMSs3MU8/dId5h4JepTgtLS11e4Zeh14xpoemNzp1N3UxN3SBXIFce3p6VlxcelxvXFdXe1dXFXtdXS1Rc1FPUTdRWzd0dTeZMSw3Nzc5mF2dh6CMhqR7fFExUDEtdaONb3pdV3tcXFdXV1Z7XHuAXF17gIGBXTk3dXM3K3V5PzmlN5k5h3RzczdRW4WCNHSle1KHUKZQfzF1N3WBFXuAgVx7e4CAgIFcexRXXFdXe4GBb1E3MTd0fyt0f5h1czcxdTctNzd0PzlQo2Kmh6AzNHR5OnQxT52BgXqAgYGBgXuBXXt7XHt7Vlxce4GBgYNzNyw3LIB5PzmBdStzc3NzLXRbf3Q3dYExpIGmXGOGUDFQdHOFe0uBXYGAXYF7gV2BgYGAgBR7gYCBXTlRNzctMXV1WzF0NzctLTc3UX9RNzd1f1KHUod5pqWlh6aknzOAyYBcgYGBgYGBgYFde3uBXYGBXIGByTl1MVAxdXl5OTg/cytzNy0xOTl0N3V/gTlzNzeHh4aGhlyHXlt1gw6BgYGBgYGBgYGBgYGBgIF7fn6Bg3SHdHtcMXR0hVt/N3QtLXVzeXMrc3+BN4EtUVWjpXteh6Z7UKCBw4BUXHpWelZcVld7e4GAXVd7gRUVgVleWKZigaV5OTg5NysxKysrLS03gYFdOSt5Ny10cz2leV6HoIGFg296e3tcXYB6XFxXXFZWVlyBb4F7gGljh3xeMXR0hXWCK3UrUTctN11/f1Z6VlwtLTdzN3U3gId5gYJQw1xLgICBe3t7gVyBXF1de4BLgRVvg6VcWGNidX95OThRf3M3dHM3LYFcV1xWgVxWenQ3Kzd0K3M3dj1/XRWBV1dWe4BcV11XXXt7XBWBgRWBOXnFXHxehYeleYWCM1A3Ny03N1B7gHtceoymY1UxdCstUTc3N3V0x2+BgYGBgV2BgW+BfhJvEoGBgYESgWOkaGNjdTd0UTlRWHpQMVE3dTc3f117X31cXoZ0KzE3c3NzN5eBxciBgYGBgYGBgYGBgYGBgYGBgRKBOXloacXCUXmBM3SBnzNWXTFRNy0tLTd1NytzKzcrdS0tLS0tN4E/XG+BgYGBgYGBgYGBgYGBgYGBgYF+OY1efYx9OXSaf4eFhqAyenp6UDd1czctLXU3fzd1Nzc3NzdzK09bwIyDN383gYONgYGBgYGBgYGBgW9vNcnCwmiefzOBP3WBn3ugUDF0MXU3OHQ3f3M3LC03T3NzKystdU+AgFo5N3WLQ3U3gYGBgYGBgYGBgYGDgXyMaGiDUH9Sf4IxjKCHnjJQelZ5UD11NzE3NzctLXVPfzExczfDw7Y7d0M5OYF/L3d/gYGBgW+BgWl6dH9djciedTMzgDF0X4fCjFxWWFU+el2CMVFRc083NystLXNzNzeMeyDIOTl3f0M5gcd1g4GDEoF+gYGKgVExXH1feX9RUX83YsqGpqqHXKafY6CfUF5VM3Q3dDF1czctLS2ByVeMpWmlY8uLdTuNf8vJgW+BgY2AMXtdaWnCdJgzgjOBpZ/Dn1ehh4ZYp3teWIc0YlZ5MSx1MXNzT3OdgX07gjeMgl7S19TXj4ODy4GBgY1+gE+mXFlfjXl/mTd0MV6HaKaHhliHfKaHpGNpgl5QXF1cN3Q3N3NzZ8NdmYd0M4dde19cwyMFbLSNy8lXaHqAXYHCdHUzgXV5dZmjgV6hY4d8pnugY6Skn2NYMzJQelwxdDd1yGingX+FhVFfWWjFe4GBgYGBgWmMVsVojIeNOKRbMaV1poE5UjGBfKFjaGKHjMRiYlyHWFhWXHpcgVA3W8M4oMJWXqCBf4GByYGBgYE5dQ8OaFlZplxZhnU5My05eqB5M6GGaIeMXqekwqR7p2Nepp+GXlUyMoAxdVxoXH1oelxjjcuHgsrLyYGD01lajMhowmhofTGHN1CBY15ixKSfh15Zh4dpaYdoXsqfV3xen2JVVldcyIF/gzOBgcvCVlZWaGiNjY29jUpoWVlZa2jFpHU3LHWFfaaNpozEnoamUTGmh8RoY1Zeyp+fh6SeY6YzgIU5OXUtLXU3dX+Be1nC1NXLV8nCaGhowmhoWTeAczeAyoagn5+HxaQzM3Q5goKmjMqke3yCXnmCM3uHmIExdXU3Vzd1N3UrN3V/gYGBgYN7WcVoa1/FyHQ3OSt1aGOljHxYp4emhqZcUYaGpozEhqWfUYc3Ujc3OS10N1F/N3U3dXkxdTeBfzd1gYGBgYGBgWhfxTl0Tzd/pIdiY2mHfF6Hh4CFpodew6SkpYd8XjdQN1E3dDEtUTcsdH83dTd1dTctLXU3dTeBgTdRN3V/N3UrdDd1faaleTqAUId5UmE4gIKdh15efIJQh4IxUTd1Nzd/czc3dTFRf3V/N3V/fzctP3VzNzuHfDl1fzE3N1BzpoeHOVE3MS10N6RjplCCfIaHP6SHXmNeXTcxLSwtUHl0MXU3LXQ3Vzd1N3V/K3U7d4V1mYc5dHV1dTc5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","mask":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP//////AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA//////////8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA//////8fAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMD//////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAID//////38AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwP//////////AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP///////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA//////////8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA////////BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMD//////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AID///////8PAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwP//////////AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP8DgP///////x8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA//////////8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA/w+A////////fwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMD//////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPDvH4D///////9/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwP//////////AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AE/gP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA//////////8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4ADyA/////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMD//////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALz/eID/////////AwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwP//////////AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAnP9xgP////////8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADA//////////8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACc//OA/////////wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMD//////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJ7v44D//wEA/P//DwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP//AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjs/jgP//AQDg//8PAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA//8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACO/+OA//8BAID//x8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAID//wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAI7/4YD//wEAAP//HwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP//AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjv/hgP//AQAA/v8fAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA//8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACe//GA//8BAAD8/z8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAID//wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJzv8YD//wEAAPj/PwAAAPADAAAAAAAAAB4AAADwAwAAAAAAAPgAAAAAAAAAAPABAAAAgP//AQAAAAD4AQAAAAAAAADABwAAAAAAAB8AAAAAvO9zgP//AQAA+P8/AADA//8BAAAAAADg/wAA4P//AQAAAADw/38AAAAAAACA/38AAACA//8BAAAA8P//AAAAAAAAAP//AQAAAAD+/w8AAAA8x3uA//8BAADw/z8AAPj//w8AAPD/H/D/AAD4//8PAAAAAP7//wMAAPz/B+D//wEAAID//wEAAAD+//8HAADw/x/A//8HAAAAwP//fwAAAPgAPID//wEAAPD/fwAA/v//PwAA8P8f/P8AAP7//z8AAACA////DwAA/P8H+P//BwAAgP//AQAAgP///x8AAPD/H/D//x8AAADw////AQAA8AE/gP//AQAA8P9/AID/////AADw/x/+/wDA/////wAAAOD///8/AAD8/wf8//8fAACA//8BAADg////fwAA8P8f+P//PwAAAPz///8HAADg/x+A//8BAADg/38AwP////8BAPD/H///AOD/////AQAA8P///38AAPz/B////z8AAID//wEAAPD/////AQDw/x/8//9/AAAA/v///w8AAMD/B4D//wEAAOD/fwDw/////wcA8P8f//8A8P////8HAAD8/////wEA/P+H////fwAAgP//AQAA/P////8DAPD/H/7///8AAID/////PwAAAP8DgP//AQAA4P9/APj/////DwDw/5///wD8/////w8AAP7/////AwD8/8f/////AACA//8BAAD+/////wcA8P8f/////wEAwP////9/AAAAAACA//8BAADg/38A/P////8fAPD/3///AP7/////HwAA//////8HAPz/x/////8BAID//wEAAP//////DwDw/5//////AwDg//////8AAAAAAID//wEAAOD/fwD+/////z8A8P/f//8A//////8/AID//////w8A/P/n/////wMAgP//AQCA//////8fAPD/3/////8HAPD//////wEAAAAAgP//AQAA4P9/AP//////PwDw/9///4D//////38AwP//////HwD8//f/////AwCA//8BAMD//////z8A8P/f/////wcA+P//////AwAAAACA//8BAADg/3+A//////9/APD/////gP//////fwDA//////8/APz/9/////8HAID//wEA4P//////fwDw////////DwD8//////8DAAAAAID//wEAAOD/f4D///////8A8P/////A////////AOD//////z8A/P///////w8AgP//AQDg////////APD///////8PAPz//////wcAAAAAgP//AQAA8P9/wP//D/j//wHw/////+D///////8B8P//A/7/fwD8////////DwCA//8BAPD///////8A8P///////w8A/v9/wP//DwAAAACA//8BAADw/3/g//8DwP//AfD/////4P//B/D//wHw//8A8P9/APz///////8fAID//wEA+P//A/z//wHw////////HwD+/x8A/v8PAAAAAID//wEAAPD/P+D//wCA//8D8P//P8Dw//8BwP//A/j/PwDA//8A/P//D8D//x8AgP//AQD4//8A4P//AfD//w+A//8fAP//BwD8/x8AAAAAgP//AQAA+P8/8P9/AAD//wPw//8HAPD//wAA//8D+P8fAID//wD8//8DAP//PwCA//8BAPz/PwDA//8D8P//AwD+/x+A//8DAPj/HwAAAACA//8BAAD4/z/w/z8AAP7/B/D//wMA+P9/AAD//wf8/w8AAP//Afz//wEA/v8/AID//wEA/P8fAID//wPw//8BAPz/H4D//wEA8P8/AAAAAID//wEAAPz/P/D/HwAA/P8H8P//AQD4/z8AAP7/B/z/BwAA//8B/P//AAD8/z8AgP//AQD8/w8AAP//B/D//wAA/P8/gP//AADg/z8AAAAAgP//AQAA/v8f+P8PAAD4/wfw//8AAPz/HwAA/P8H/v8HAAD+/wP8/38AAPj/fwCA//8BAP7/DwAA/v8H8P9/AAD4/z/A/38AAMD/fwAAAACA//8BAAD//x/4/w8AAPj/D/D/fwAA/P8PAAD4/wf+/wMAAPz/A/z/PwAA8P9/AID//wEA/v8HAAD+/w/w/38AAPj/P8D/fwAAwP9/AAAAAID//wEAgP//D/z/BwAA8P8P8P8/AAD8/w8AAPj/D/7/AwAA/P8D/P8/AADw/38AgP//AQD//wcAAPz/D/D/PwAA8P8/wP8/AACA/38AAAAAgP//AQDg//8P/P8HAADw/w/w/z8AAPz/BwAA+P8P/v8BAAD8/wP8/x8AAOD/fwCA//8BAP//AwAA/P8P8P8/AADw/z/g/z8AAID/fwAAAACA//8BAPz//w/8/wcAAPD/D/D/PwAA/v8HAADw/w///wEAAPj/B/z/HwAA4P9/AID//wEA//8DAAD4/w/w/x8AAOD/P+D/PwAAgP9/AAAAAID/////////B/z/AwAA4P8f8P8fAAD+/wcAAPD/D///AQAA+P8H/P8PAADA//8AgP//AQD//wEAAPj/H/D/HwAA4P8/4P8/AAAA//8AAAAAgP////////8D/P8DAADg/x/w/x8AAP7/BwAAAAAA//8AAAD4/wf8/w8AAMD//wCA//8BAP//AQAA+P8f8P8fAADg/z/g/x8AAAD//wAAAACA/////////wP+////////H/D/HwAA/v8DAAAAAAD/////////B/z/BwAAwP//AID//wEA//8BAAD4/x/w/x8AAOD/P+D/////////AAAAAID/////////Af7///////8f8P8fAAD+/wMAAAAAAP////////8H/P8HAADA//8AgP//AYD//wEAAPj/H/D/HwAA4P8/8P////////8AAAAAgP////////8A/v///////x/w/x8AAP//AwAAAACA/////////wf8/wcAAMD//wCA//8BgP//AQAA8P8f8P8fAADg/z/w/////////wAAAACA////////fwD+////////H/D/HwAA//8DAAAAAID/////////D/z/BwAAgP//AID//wGA//8BAADw/x/w/x8AAOD/P/D/////////AAAAAID///////8/AP7///////8f8P8fAAD//wMAAAAAgP////////8P/P8HAACA//8AgP//AYD//wEAAPD/H/D/HwAA4P8/8P////////8AAAAAgP///////x8A/v///////x/w/x8AAP//AwAAAACA/////////w/8/wcAAID//wCA//8BgP//AQAA8P8f8P8fAADg/z/w/////////wAAAACA////////DwD+////////H/D/HwAA//8DAAAAAID/////////D/z/BwAAgP//AID//wGA//8BAADw/x/w/x8AAOD/P/D/////////AAAAAID///////8DAP7///////8f8P8fAAD//wMAAAAAgP////////8P/P8HAACA//8AgP//AYD//wEAAPD/H/D/HwAA4P8/8P////////8AAAAAgP///////wAA/v///////x/w/x8AAP//AwAAAACA/////////w/8/wcAAID//wCA//8BgP//AQAA8P8f8P8fAADg/z/w/////////wAAAACA//////8/AAD+////////H/D/HwAA//8DAAAAAID/////////D/z/BwAAgP//AID//wGA//8BAADw/x/w/x8AAOD/P/D/////////AAAAAID//////wcAAP7///////8f8P8fAAD//wMAAAAAgP////////8P/P8HAACA//8AgP//AYD//wEAAPD/H/D/HwAA4P8/8P////////8AAAAAgP////9/AAAA/v8DAAAAAADw/x8AAP//AwAAAACA//8AAAAAAAD8/wcAAID//wCA//8BgP//AQAA8P8f8P8fAADg/z/w/x8AAAAAAAAAAACA//8BAAAAAAD+/wMAAAAAAPD/HwAA/v8DAAAAAID//wAAAAAAAPz/BwAAwP//AID//wGA//8BAADw/x/w/x8AAOD/P/D/HwAAAAAAAAAAAID//wEAAAAAAP7/AwAAAAAA8P8fAAD+/wMAAAAAAP//AAAAAAAA/P8HAADA//8AgP//AYD//wEAAPj/H/D/HwAA4P8/4P8fAAAAAAAAAAAAgP//AQAAAAAA/P8DAAAAAADw/x8AAP7/BwAAAAAA//8AAAAAAAD8/w8AAMD//wCA//8BAP//AQAA+P8f8P8fAADg/z/g/x8AAAAAAAAAAACA//8BAAAAAAD8/wMAAAAAAPD/HwAA/v8HAADw/wf//wEAAAAAAPz/DwAAwP//AID//wEA//8BAAD4/x/w/x8AAOD/P+D/HwAAAAAAAAAAAID//wEAAAAAAPz/BwAAAAAA8P8fAAD+/wcAAPD/D///AQAAAAAA/P8PAADg/38AgP//AQD//wMAAPj/D/D/HwAA4P8/4P8/AAAAAAAAAAAAgP//AQAAAAAA/P8HAAAAAADw/x8AAPz/BwAA+P8P//8BAAAAAAD8/x8AAOD/fwCA//8BAP//AwAA/P8P8P8fAADg/z/g/z8AAAAAAAAAAACA//8BAAAAAAD8/wcAAAAAAPD/HwAA/P8PAAD4/w/+/wEAAAAAAPz/HwAA8P9/AID//wEA//8HAAD8/w/w/x8AAOD/P+D/PwAAAAAAAAAAAID//wEAAAAAAPj/DwAA4P8P8P8fAAD8/w8AAPj/B/7/AwAA+P8H/P8/AADw/38AgP//AQD+/wcAAP7/D/D/HwAA4P8/wP9/AAAA//8AAAAAgP//AQAAAAAA+P8PAADg/w/w/x8AAPz/HwAA/P8H/v8HAAD4/wf8/38AAPj/fwCA//8BAP7/DwAA/v8H8P8fAADg/z/A/38AAAD/fwAAAACA//8BAAAAAAD4/x8AAPD/D/D/HwAA+P8/AAD8/wf8/wcAAPz/A/z/fwAA/P8/AID//wEA/v8PAAD//wfw/x8AAOD/P8D//wAAgP9/AAAAAID//wEAAAAAAPD/PwAA+P8P8P8fAAD4/z8AAP7/B/z/DwAA/P8D/P//AAD+/z8AgP//AQD8/x8AgP//B/D/HwAA4P8/gP//AQDA/38AAAAAgP//AQAAAAAA8P8/AAD8/w/w/x8AAPD/fwAA//8D/P8fAAD+/wP8//8DAP//PwCA//8BAPz/PwDA//8D8P8fAADg/z+A//8BAOD/fwAAAACA//8BAAAAAADg//8AAP7/B/D/HwAA8P//AYD//wP4/z8AgP//Afz//weA//8fAID//wEA+P9/AOD//wPw/x8AAOD/PwD//wcA8P8/AAAAAID//wEAAAAAAOD//wGA//8H8P8fAADg//8H4P//Afj//wDA//8B/P//f/j//x8AgP//AQD4//8B+P//AfD/HwAA4P8/AP//DwD8/z8AAAAAgP//AQAAAAAAwP//D+D//wPw/x8AAOD//3////8B8P//A/j//wD8////////DwCA//8BAPD//7////8B8P8fAADg/z8A/v9/AP//HwAAAACA//8BAAAAAADA////////AfD/HwAAwP///////wDg////////APz///////8PAID//wEA8P///////wDw/x8AAOD/PwD+//////8fAAAAAID//wEAAAAAAID///////8B8P8fAADA////////AOD//////38A/P///////wcAgP//AQDg//////9/APD/HwAA4P8/APz//////w8AAAAAgP//AQAAAAAAAP///////wDw/x8AAID//////38AwP//////PwD8//f/////BwCA//8BAMD//////z8A8P8fAADg/z8A+P//////BwAAAACA//8BAAAAAAAA/v////9/APD/HwAAAP//////PwCA//////8/APz/5/////8DAID//wEAgP//////PwDw/x8AAOD/PwDw//////8DAAAAAID//wEAAAAAAAD8/////z8A8P8fAAAA/v////8fAAD//////x8A/P/n/////wEAgP//AQAA//////8fAPD/HwAA4P8/AOD//////wEAAAAAgP//AQAAAAAAAPj/////HwDw/x8AAAD8/////w8AAP7/////DwD8/8f/////AACA//8BAAD+/////w8A8P8fAADg/z8AwP//////AQAAAACA//8BAAAAAAAA8P////8PAPD/HwAAAPj/////BwAA/P////8HAPz/h////38AAID//wEAAPz/////AwDw/x8AAOD/PwCA/////38AAAAAAID//wEAAAAAAADg/////wcA8P8fAAAA4P////8DAAD4/////wEA/P8H////PwAAgP//AQAA+P////8BAPD/HwAA4P8/AAD/////PwAAAAAAgP//AQAAAAAAAID/////AwDw/x8AAADA/////wAAAOD/////AAD8/wf+//8fAACA//8BAADg/////wAA8P8fAADg/z8AAPz///8fAAAAAACA//8BAAAAAAAAAP////8AAPD/HwAAAAD///8/AAAAgP///z8AAPz/B/j//w8AAID//wEAAID///8/AADw/x8AAOD/PwAA+P///wcAAAAAAID//wEAAAAAAAAA/P//PwAA8P8fAAAAAPz//w8AAAAA/v//DwAA/P8H8P//AwAAgP//AQAAAP7//w8AAPD/HwAA4P8/AADA////AQAAAAAAgP//AQAAAAAAAADg//8HAADw/x8AAAAA4P//AwAAAADw//8BAAD8/wfA//8AAACA//8BAAAA+P//AQAA8P8fAADg/z8AAAD//z8AAAAAAAAAAAAAAAAAAAAAAAD8PwAAAAAAAAAAAAAA/B8AAAAAAAD/HwAAAPz/BwD8DwAAAAAAAAAAAAAA/w8AAAAAAAAAAAAAAAAAAOD/AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8/wcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/P8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==","maskHeight":134});