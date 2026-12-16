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

// The caption timer is the only scene clock. Every grain keeps its own
// colour and path characteristics as it moves between the three prints.
function pigmentField(canvas, motion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const hero = canvas.parentElement;
  const button = hero.querySelector('.primary');
  const blue = [38,76,127];
  const inks = [[171,112,111],[76,106,148],[101,140,126],[188,153,88]];
  const palettes = inks.map(ink => Array.from({length:25},(_,i)=>{
    const rgb = ink.map((channel,c)=>Math.round(channel+(blue[c]-channel)*i/24));
    return 'rgb('+rgb.join(',')+')';
  }));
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
      const mix = random()*16;
      const shade = mix < 3 ? 0 : mix < 9 ? 1 : mix < 13 ? 2 : 3;
      return {
        points, palette:palettes[shade], lag:random(), weight:random(),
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
      let shade = Math.round(24*smooth(clamp((time-delay-duration)/630)));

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
        opacity += (.41-opacity)*arc*.76;
        opacity *= 1-(1-space)*smooth(clamp(arc*2));
        if (opacity<.004) continue;
        size += ((from ? from.size : size*.45)-size)*(1-p);
        size *= 1+.36*arc;
        shade = opening ? 0 : Math.round(24*(1-smooth(clamp(t*4))));
        flutter = dot.flake*arc;
        tilt = dot.phase+(1-t)*6;
      }
      ctx.fillStyle = dot.palette[shade];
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
    if (time<(previous<0 ? 4190 : 2910)) frame=requestAnimationFrame(tick);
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

(() => {
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const header = $('.header');
  const menuButton = $('.menu-toggle');
  const menu = $('#menu');
  const pageLinks = $$('#menu a');
  const sections = pageLinks.map(link => $(link.hash));
  let ticking = false;
  function positionHeader() {
    header.classList.toggle('opaque', scrollY > 12);
    const active = sections.findLast(section => section.getBoundingClientRect().top <= innerHeight*.36);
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
  const mark = $('.hero-mark');
  const caption = $('#caption');
  const first = $('#caption span'), last = $('#caption em');
  const descriptions = $$('.descriptions p');
  const gap = document.documentElement.lang === 'zh-Hant' ? '' : ' ';
  let index = 0, timer, visible = false, paused = false;
  let erasing = false, count = 0;
  const hold = 4800;

  function renderCaption() {
    const {first:lead, last:tail} = descriptions[index].dataset;
    first.textContent = lead.slice(0,count);
    last.textContent = count > lead.length ? gap + tail.slice(0,count-lead.length) : '';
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
    const {first,last} = descriptions[index].dataset;
    return first.length + last.length;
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
    animateInk(!paused && visible && !document.hidden,index);
    clearTimeout(timer);
    caption.disabled = motionPreference.matches;
    caption.setAttribute('aria-label',paused ? caption.dataset.play : caption.dataset.pause);
    caption.classList.remove('typing');
    count = length();
    erasing = true;
    renderCaption();
    if (!paused && visible && !document.hidden && !motionPreference.matches) {
      timer = setTimeout(tick,hold);
    }
  }
  caption.addEventListener('click', () => {
    paused = !paused;
    syncCaption();
  });
  motionPreference.addEventListener('change',syncCaption);
  document.addEventListener('visibilitychange',syncCaption);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncCaption();
  }).observe(caption);
  // Restart the drawing when returning to the top from another section.
  new IntersectionObserver(([entry]) => {
    mark.classList.toggle('entered',entry.isIntersecting);
  }).observe(mark);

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

  const reveals = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('entered');
      observer.unobserve(entry.target);
    }
  }, {threshold:0.05});
  $$('.reveal').forEach(element => reveals.observe(element));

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
