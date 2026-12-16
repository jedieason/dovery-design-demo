// Both devices are in standby outside their active time.
function estimate(changes) {
  const refreshHours = changes / 60;
  const annualKWh = (watts, hours) => (watts * hours + 0.5 * (24 - hours)) * 365 / 1000;
  const lcd = annualKWh(41, 12);
  const paper = annualKWh(8.3, refreshHours);
  return {lcd, paper, saving: 100 * (1 - paper / lcd)};
}

// Like ink on a panel, the field only needs to redraw while it changes.
function pigmentField(canvas, motion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const hero = canvas.parentElement;
  const clamp = x => Math.max(0, Math.min(1, x));
  const {sin, cos, PI} = Math;
  const blue = '#235691';
  const ink = ['#df3032','#2060df','#159447','#f4bc00'];
  const start = performance.now();
  let width, height, radius, dots, frame, last;
  let playing = false;
  let visible = false;
  let pointer;

  // Sweep a grid between two contours. Where the rows fold together,
  // individual flecks of ink read as a darker stroke at a distance.
  function compose() {
    pointer = null;
    width = hero.clientWidth;
    height = hero.clientHeight;
    const scale = Math.min(devicePixelRatio, 2, 3000/width);
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    const narrow = width <= 740;
    radius = Math.min(215, Math.max(115,width*.15));
    const spacing = Math.max(4.6,Math.min(7,width/240), width/340);
    const mark = hero.querySelector('.hero-mark');
    const button = hero.querySelector('.primary');
    const top = parseFloat(getComputedStyle(hero.querySelector('.opening')).paddingTop)-25;
    const clearance = mark.offsetTop-top;
    const depth = height-button.offsetTop-button.offsetHeight;
    const unit = Math.min(height, width*1.2, depth*(narrow ? 1.95 : 6));
    const dip = clamp((.23*unit-depth+32)/unit);
    const step = spacing/width;
    dots = [];
    let seed = 1587;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed/2147483647;
    }
    function band(rows, strength, contour, upper=false) {
      for (let row=0; row<rows; row++) {
        const v = row/(rows-1);
        const curve = sin(PI*v);
        for(let u=-.04;u<1.04;u+=step) {
          const x = u + .025 * sin(u*5+v*2.6);
          const y = contour(x,v,curve);
          const grain = random();
          const noise = (1-curve)**3 * (grain>.85 ? 44 : 7) + .65;
          const edge = Math.abs(2*x-1);
          const light = upper ? (.14+.86*edge)*clamp(clearance/140+edge)*clamp((y-top+14)/40) : 1;
          const alpha = light*strength*(.23+.77*curve)*(.52+.48*grain);
          if (!alpha) continue;
          dots.push({
            x:x*width+(random()-.5)*noise, y:y+(random()-.5)*noise,
            size:spacing*(.115+.115*grain), alpha,
            pigment:Math.floor(random()*ink.length), phase:random()*PI*2,
            dx:0, dy:0, power:0
          });
        }
      }
    }
    band(narrow?26:51,.65,(x,v,c) => {
      const a = .235+.166*cos(6.95*x-.30)+.045*sin(14*x);
      const b = .13-.12*cos(6*x-1.9)+.085*sin(10*x);
      return height - unit*((1-v)*a+v*b+c*.07*sin(9*x+v*3)-dip*sin(PI*x)**2*.79);
    });
    band(narrow?19:32,.44,(x,v,c) => {
      const a = .11+.09*cos(8*x-2.3);
      const b = .085+.135*cos(6*x+.95);
      return height - unit*((1-v)*a+v*b+c*.09*cos(6*x+1.2)-dip*.23*sin(PI*x)**2);
    });
    if (clearance > 55) band(narrow?20:31,.38,(x,v,c) => {
      const a = .46+.34*cos(x*7.4-.75);
      const b = .44+.32*cos(x*9+1.1);
      const spread = Math.max(50,clearance-24) + (narrow ? 0 : unit*(width<961 ? .055 : .17)*(1-x)**8);
      return top+spread*((1-v)*a+v*b+.26*c*sin(x*9));
    },true);
    paint(performance.now());
  }

  function paint(now) {
    cancelAnimationFrame(frame);
    frame = 0;
    const dt = Math.max(1,Math.min(50, now-last || 16));
    last = now;
    const active = playing && visible && !motion.matches && !document.hidden;
    const drift = active ? clamp(1-(now-start)/3700)**2 : 0;
    const stirring = active && pointer;
    const ease = active ? 1-Math.exp(-dt/(stirring ? 90 : 320)) : 1;
    let moving = false;
    ctx.clearRect(0,0,width,height);
    for(const dot of dots) {
      let dx=0, dy=0, power=0;
      if(stirring) {
        const x=dot.x-pointer.x, y=dot.y-pointer.y;
        const distance = (x*x+y*y)/(radius*radius);
        if(distance<1) {
          power = (1-distance)**3;
          const angle = power*2.75;
          dx = x*(cos(angle)-1)-y*sin(angle);
          dy = y*(cos(angle)-1)+x*sin(angle);
        }
      }
      if(power || dot.power) {
        dot.dx += (dx-dot.dx)*ease;
        dot.dy += (dy-dot.dy)*ease;
        dot.power += (power-dot.power)*ease;
        if (Math.abs(power-dot.power)<.002 && Math.abs(dx-dot.dx)+Math.abs(dy-dot.dy)<.1) {
          dot.dx=dx;
          dot.dy=dy;
          dot.power=power;
        } else moving=true;
      }
      let x=dot.x+dot.dx, y=dot.y+dot.dy;
      if(drift) {
        x += drift*(22*cos(dot.phase)-26);
        y += drift*(28*sin(dot.phase)+45*cos(x/width*8+drift*4));
      }
      ctx.fillStyle = dot.power > .055 ? ink[dot.pigment] : blue;
      ctx.globalAlpha = Math.min(.94,dot.alpha+dot.power*.78);
      ctx.beginPath();
      ctx.arc(x,y,dot.size*(1+.95*dot.power),0,2*PI);
      ctx.fill();
    }
    if(active && (moving || drift)) frame=requestAnimationFrame(paint);
  }
  function stir(e) {
    if(!playing || motion.matches || !visible || !dots) return;
    const bounds = canvas.getBoundingClientRect();
    const x = e.clientX-bounds.left, y = e.clientY-bounds.top;
    // Start a swirl only on the printed contours, even near their edges.
    const hit = e.pointerType === 'touch' ? 12 : 6;
    if (!dots.some(d => Math.abs(d.x-x)<hit && Math.abs(d.y-y)<hit)) {
      return release();
    }
    pointer = {x,y};
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function release() {
    if (!pointer) return;
    pointer = null;
    if (!frame && visible) frame = requestAnimationFrame(paint);
  }
  hero.addEventListener('pointerleave',release);
  hero.addEventListener('pointercancel',release);
  hero.addEventListener('pointerup',e => {
    if (e.pointerType !== 'mouse') release();
  });
  window.addEventListener('scroll',release,{passive:true});
  hero.addEventListener('pointermove',stir,{passive:true});
  hero.addEventListener('pointerdown',stir,{passive:true});
  new ResizeObserver(compose).observe(hero);
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    if (!visible) cancelAnimationFrame(frame);
    else if (dots) paint(performance.now());
  }).observe(hero);
  return running => {
    playing = running;
    if(dots && visible) paint(performance.now());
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
