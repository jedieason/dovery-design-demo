// Both devices are in standby outside their active time.
function estimate(changes) {
  const refreshHours = changes / 60;
  const annualKWh = (watts, hours) => (watts * hours + 0.5 * (24 - hours)) * 365 / 1000;
  const lcd = annualKWh(41, 12);
  const paper = annualKWh(8.3, refreshHours);
  return {lcd, paper, saving: 100 * (1 - paper / lcd)};
}

// Fixed cells, like a printed halftone. A 4 × 4 Bayer matrix determines
// which cells take ink at each shade, from solid ridges to fine mist.
function pigmentField(canvas, motion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const hero = canvas.parentElement;
  const button = hero.querySelector('.primary');
  // Dusty red, slate blue, sage and ochre cool to a single blue print.
  const blue = [38,76,127];
  const inks = [[171,112,111],[76,106,148],[101,140,126],[188,153,88]];
  const palettes = inks.map(ink => Array.from({length:25},(_,i)=>{
    const rgb = ink.map((channel,c)=>Math.round(channel+(blue[c]-channel)*i/24));
    return 'rgb('+rgb.join(',')+')';
  }));
  const bayer = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];
  const clamp = n => Math.max(0,Math.min(1,n));
  const smooth = x => x*x*(3-2*x);
  const hill = x => Math.exp(-x*x);
  const period = 13400;
  const lead = 2650; // Start the next pass while the last print is still visible.
  const dryTime = 1180;
  let width, height, layers, lastLanding;
  let visible = false, playing = false, frame, timer;
  let elapsed = 0, started = null;
  let title, copy;

  // Sample the same four ridgelines at any viewport size.
  function sample(i) {
    const n = Math.sin(i*123.451)*7543;
    return n-Math.floor(n)-.5;
  }
  function noise(x) {
    const i = Math.floor(x);
    return sample(i)+(sample(i+1)-sample(i))*smooth(x-i);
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

  function compose() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    const scale = Math.min(devicePixelRatio,2,3200/width);
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    const mobile = width <= 740;
    const depth = height-button.offsetTop-button.offsetHeight;
    const unit = Math.min(height, width*1.05, depth*(mobile ? 1.86 : 6.1));
    const pitch = Math.max(3,Math.round(width/355));
    const cols = Math.ceil(width/pitch);
    const travel = Math.min(unit*.37,width*.22,310);
    const mark = hero.querySelector('.hero-mark');
    title = {half:mark.offsetWidth/2+8, top:mark.offsetTop-20, bottom:mark.offsetTop+mark.offsetHeight+20};
    copy = {half:Math.min(width*.47,Math.max(260,width*.19)), top:title.bottom, bottom:height-depth+10};
    layers = [[],[],[],[]];
    lastLanding = 0;
    // A seeded stream keeps the same flakes together between frames.
    let seed = 1701;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed/2147483647;
    }
    for(let i=0; i<cols; i++) {
      const x = (i+.5)*pitch;
      const u = x/width;
      const levels = ridges(u);
      const top = Math.max(...levels)*unit;
      for(let j=0; j*pitch<top; j++) {
        const altitude = (j+.5)*pitch/unit;
        // The nearest visible ridge wins. Its base fades into the valley.
        let k = levels.length-1;
        while(k>=0 && levels[k]<altitude) k--;
        if(k<0) continue;
        const below = levels[k]-altitude;
        const tint = (.395+k*.17)*(.10+.90*Math.exp(-below*(k===3?9:14)));
        const rank = (bayer[(j%4)*4+i%4]+.5)/16;
        const value = clamp((tint-.36*rank)/.64);
        if(!value) continue;

        // Nearby grains travel in the same gust. Arrival runs from distant
        // peaks to foreground, with a rough edge along each advancing crest.
        const edge = Math.abs(2*u-1);
        const gust = noise(9*u+altitude*3+19*k);
        const sweep = k%2 ? u : 1-u;
        const landing = 1470+k*980+sweep*1490+gust*530+random()*435+below*950;
        const weight = random();
        const spread = travel*(.32+.9*weight);
        const side = u<.5 ? -1 : 1;
        const lift = smooth(clamp((edge-.29)*2.2));
        const mix = random()*16;
        const shade = mix < 3 ? 0 : mix < 9 ? 1 : mix < 13 ? 2 : 3;
        layers[k].push({
          x, y:height-(j+.5)*pitch, size:pitch*(.17+.225*value),
          opacity:.17+.63*value, palette:palettes[shade],
          landing, duration:1520+weight*960+random()*380,
          dx:spread*(side*(.16+1.1*gust)+random()-.5),
          dy:spread*(.48-1.15*lift+(random()-.5)*1.35),
          bend:spread*(gust+.27*(random()-.5)), phase:random()*Math.PI*2,
          flake:random()<.075 ? 1.15+random()*1.6 : 0
        });
        lastLanding = Math.max(landing,lastLanding);
      }
    }
    sync();
  }

  function clearance(x,y,box) {
    return Math.max(Math.abs(x-width/2)-box.half,box.top-y,y-box.bottom);
  }

  function render(cycle,repeat) {
    ctx.clearRect(0,0,width,height);
    for (const layer of layers) {
      for (const dot of layer) {
        const remaining = dot.landing-cycle;
        let x=dot.x, y=dot.y, size=dot.size, opacity=dot.opacity;
        let shade=24, tilt=0, flutter=0;
        if (remaining>0) {
          const flight = remaining/dot.duration;
          // Previous layers stay on the paper until the next pass reaches them.
          if (flight>=1) {
            if (!repeat) continue;
            opacity *= smooth(clamp((flight-1)/.24));
          } else {
            const distance = flight*flight*(1.55-.55*flight);
            const arc = 4*flight*(1-flight);
            const wind = Math.sin(dot.phase+flight*5);
            x += dot.dx*distance + dot.bend*arc*(.64+.28*wind);
            y += dot.dy*distance + dot.bend*arc*.38*wind;
            if (x<0 || x>width || y<0 || y>height) continue;
            const margin = Math.min(clearance(x,y,title),clearance(x,y,copy));
            const space = smooth(clamp(margin/34));
            opacity = (.21+dot.opacity*.63)*smooth(clamp((1-flight)*3))*space;
            opacity += (dot.opacity-opacity)*smooth(clamp(1-flight*6));
            if (opacity<.004) continue;
            shade=0;
            size *= 1+arc*.32;
            if (dot.flake) {
              flutter = dot.flake*arc;
              tilt = dot.phase+flight*6;
            }
          }
        } else {
          shade = Math.round(24*smooth(clamp(-remaining/dryTime)));
        }
        ctx.fillStyle = dot.palette[shade];
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        if (flutter>.3) {
          // A few larger flecks turn edge-on, then fold down to dot size.
          const a = size*(1+flutter);
          const ax = a*Math.cos(tilt), ay = a*Math.sin(tilt);
          const b = (.16+.5*Math.abs(Math.cos(tilt*1.65)));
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
  }

  function tick(now) {
    const time = elapsed+Math.max(0,now-started);
    const cycle = (time+lead)%period-lead;
    render(cycle,time>=period-lead);
    // Leave the completed picture untouched during the hold.
    if (cycle>=lastLanding+dryTime) {
      timer = setTimeout(()=>{ frame=requestAnimationFrame(tick); },period-lead-cycle);
    } else {
      frame=requestAnimationFrame(tick);
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    const now = performance.now();
    if (started!==null) elapsed += now-started;
    started = null;
    if (!visible || !layers || document.hidden) return;
    if (motion.matches) return render(lastLanding+dryTime,false);
    if (!playing) return render((elapsed+lead)%period-lead,elapsed>=period-lead);
    started = now;
    tick(now);
  }
  new ResizeObserver(compose).observe(hero);
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  return running => {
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
    animateInk(!paused);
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
