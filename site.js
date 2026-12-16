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
  const blue = '#264c7f';
  const colours = ['#c93236','#235db1','#108755','#ecb20b'];
  const bayer = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];
  const clamp = n => Math.max(0,Math.min(1,n));
  const smooth = x => x*x*(3-2*x);
  const hill = x => Math.exp(-x*x);
  const start = performance.now();
  let width, height, pitch, radius, cols, cells, dots;
  let visible = false, playing = false, frame = 0, last = start, pointer, tapTimer;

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
    pointer = null;
    width = hero.clientWidth;
    height = hero.clientHeight;
    const scale = Math.min(devicePixelRatio,2,3200/width);
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    const mobile = width <= 740;
    const depth = height-button.offsetTop-button.offsetHeight;
    const unit = Math.min(height, width*1.05, depth*(mobile ? 1.86 : 6.1));
    pitch = Math.max(3,Math.round(width/355));
    radius = Math.min(190, Math.max(84,width*.128));
    cols = Math.ceil(width/pitch);
    cells = [];
    dots = [];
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

        // Interleave warm summits and cool shadows. The offset matrix places
        // neighbouring pigments in different cells even on the same contour.
        const mix = bayer[((i+1)%4)*4+(j+2)%4];
        const warmth = clamp(.93-below*10+.15*Math.sin(31*u+k));
        const colour = mix < warmth*16 ? (mix%3 ? 3 : 0) : (mix%3 ? 2 : 1);
        const dot = {
          x, y:height-(j+.5)*pitch, size:pitch*(.17+.225*value),
          opacity:.17+.63*value, colour:colours[colour], rank,
          delay:100+u*920+rank*410+k*260, level:0
        };
        cells[j*cols+i] = dot;
        dots.push(dot);
      }
    }
    if (visible) draw(performance.now());
  }

  function draw(now) {
    cancelAnimationFrame(frame);
    frame = 0;
    const active = playing && visible && !motion.matches && !document.hidden;
    const elapsed = active ? now-start : Infinity;
    const step = Math.max(1,Math.min(50,now-last));
    last = now;
    let changing = false;
    ctx.clearRect(0,0,width,height);
    for (const dot of dots) {
      // The first refresh builds the print from back to front. Subsequent
      // local refreshes only switch inks in occupied cells, never positions.
      const progress = clamp((elapsed-dot.delay)/540);
      if (progress<1) changing=true;
      if (!progress) continue;
      let target = 0;
      if (active && pointer) {
        const dx = dot.x-pointer.x, dy = dot.y-pointer.y;
        const distance = (dx*dx+dy*dy)/(radius*radius);
        target = clamp(1-distance);
      }
      if (!active) dot.level=0;
      if (target !== dot.level) {
        const delta = target-dot.level;
        const amount = step/(delta>0 ? 230 : 460);
        dot.level = Math.abs(delta)<=amount ? target : dot.level+Math.sign(delta)*amount;
        if (dot.level !== target) changing=true;
      }
      const coverage = clamp((dot.level-dot.rank*.62)*2.7);
      ctx.fillStyle = coverage>0 ? dot.colour : blue;
      ctx.globalAlpha = smooth(progress)*(dot.opacity+(.68-.7*dot.opacity)*coverage);
      ctx.beginPath();
      ctx.arc(dot.x,dot.y,dot.size,0,2*Math.PI);
      ctx.fill();
    }
    if(active && changing) frame=requestAnimationFrame(draw);
  }

  function refresh(e) {
    if (!playing || motion.matches || !visible || !cells) return;
    const bounds = canvas.getBoundingClientRect();
    const x = e.clientX-bounds.left, y = e.clientY-bounds.top;
    const col = Math.floor(x/pitch), row = Math.floor((height-y)/pitch);
    const reach = e.pointerType==='touch' ? 2 : 1;
    for (let j=row-reach;j<=row+reach;j++) {
      for (let i=Math.max(0,col-reach);i<=Math.min(cols-1,col+reach);i++) {
        if (!cells[j*cols+i]) continue;
        clearTimeout(tapTimer);
        pointer = {x,y};
        if (!frame) frame=requestAnimationFrame(draw);
        return;
      }
    }
    release();
  }
  function release() {
    clearTimeout(tapTimer);
    if (!pointer) return;
    pointer = null;
    if (!frame && visible) frame=requestAnimationFrame(draw);
  }
  // Touch produces pointerleave immediately after pointerup. Let a short
  // tap finish its print pass, while scrolling still cancels it immediately.
  hero.addEventListener('pointerleave',e => {
    if (e.pointerType !== 'touch') release();
  });
  hero.addEventListener('pointercancel',release);
  hero.addEventListener('pointerup',e => {
    if (e.pointerType === 'touch' && pointer) tapTimer = setTimeout(release,480);
    else if (e.pointerType === 'pen') release();
  });
  window.addEventListener('scroll',release,{passive:true});
  hero.addEventListener('pointermove',refresh,{passive:true});
  hero.addEventListener('pointerdown',refresh,{passive:true});
  new ResizeObserver(compose).observe(hero);
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    if (visible && dots) draw(performance.now());
    else cancelAnimationFrame(frame);
  }).observe(hero);
  return running => {
    playing = running;
    if (!running || motion.matches || document.hidden) pointer=null;
    if (dots && visible) draw(performance.now());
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
