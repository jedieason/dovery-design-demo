// Both devices are in standby outside their active time.
function estimate(changes) {
  const refreshHours = changes / 60;
  const annualKWh = (watts, hours) => (watts * hours + 0.5 * (24 - hours)) * 365 / 1000;
  const lcd = annualKWh(41, 12);
  const paper = annualKWh(8.3, refreshHours);
  return {lcd, paper, saving: 100 * (1 - paper / lcd)};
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
  $('.lang').addEventListener('click', e => {
    const current = menu.querySelector('[aria-current]');
    e.currentTarget.hash = current ? current.hash : '';
  });

  // The controls also work without WebGL using local stills of each composition.
  const art = $('.art'), still = $('.still'), logo = $('#logo');
  const slides = $$('.statement'), motion = $('#motion');
  const images = ['ink.webp','sheet.webp','dovery.svg'].map(path => new URL(path, logo.src).href);
  let index = 0, engine, frame, visible = true, paused = motionPreference.matches;
  let seconds = 1.3, previous = 0, changeTime = 0;
  let x = 0, y = 0, mx = 0, my = 0;
  let weights = [1,0,0], from = weights.slice();
  function syncMotion() {
    motion.classList.toggle('paused', paused);
    motion.setAttribute('aria-label', paused ? motion.dataset.play : motion.dataset.pause);
    motion.hidden = !engine;
  }
  function requestDraw() {
    if (engine && !frame && visible && !document.hidden) frame = requestAnimationFrame(animate);
  }
  function animate(now) {
    frame = 0;
    if (!visible || !engine) return;
    const dt = Math.min(.05, (now - previous)/1000);
    if (!paused && dt < .014) return requestDraw();
    previous = now;
    if (!paused) {
      seconds += dt;
      const damp = 1 - Math.exp(-dt*5);
      x += (mx-x)*damp;
      y += (my-y)*damp;
    }
    const step = paused ? 1 : Math.max(0,Math.min(1,(now-changeTime)/1200));
    const progress = step*step*step*(10 + step*(-15 + 6*step));
    for (let i=0; i<3; i++) weights[i] = from[i]*(1-progress) + (i===index ? progress : 0);
    engine.draw(seconds,x,y,weights);
    art.classList.add('live');
    if (!paused) requestDraw();
  }
  function lost() {
    engine = null;
    art.classList.remove('live');
    syncMotion();
  }
  async function startInk() {
    try {
      // Local file previews can have an opaque origin. The inline master
      // lets the renderer sample the same lettering without a fetch.
      const master = new Image();
      const svg = $('.signature svg').cloneNode(true);
      svg.setAttribute('width', '1340');
      svg.setAttribute('height', '256');
      master.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML);
      await master.decode();
      engine = window.createInk($('#ink'), master, lost);
      if (!engine) return;
      const resize = () => { engine?.resize(); requestDraw(); };
      new ResizeObserver(resize).observe(art);
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        requestDraw();
      }).observe(art);
      document.addEventListener('visibilitychange', requestDraw);
      resize();
      syncMotion();
    } catch {
      lost();
    }
  }
  motion.addEventListener('click', () => {
    paused = !paused;
    syncMotion();
    requestDraw();
  });
  motionPreference.addEventListener('change', e => {
    paused = e.matches;
    syncMotion();
    requestDraw();
  });
  function change(direction) {
    slides[index].inert = true;
    slides[index].setAttribute('aria-hidden','true');
    index = (index+direction+slides.length)%slides.length;
    slides[index].inert = false;
    slides[index].removeAttribute('aria-hidden');
    $('#current').textContent = '0' + (index+1);
    $('.progress').style.setProperty('--pos', (index*100)+'%');
    still.src = images[index];
    art.classList.toggle('mark', index===2);
    from = weights.slice();
    changeTime = performance.now();
    requestDraw();
  }
  $('#prev').addEventListener('click', () => change(-1));
  $('#next').addEventListener('click', () => change(1));
  $('.controls').addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      change(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  art.addEventListener('pointermove', e => {
    if (paused || e.pointerType !== 'mouse') return;
    const b = art.getBoundingClientRect();
    mx = (e.clientX-b.left)/b.width-.5;
    my = (e.clientY-b.top)/b.height-.5;
  });
  art.addEventListener('pointerleave', () => { mx = my = 0; });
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
  swipe(art,change);
  syncMotion();
  $('.controls').hidden = false;
  startInk();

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
  $$('.reveal,.signature').forEach(element => reveals.observe(element));

  const changes = $('#changes');
  function updateEstimate() {
    const n = Number(changes.value);
    const {paper,saving} = estimate(n);
    $('.range output').value = n;
    changes.style.setProperty('--range',(n-1)/239*100+'%');
    $('#saving').textContent = Math.round(saving)+'%';
    $('#paper-kwh').textContent = paper.toFixed(1);
    $('#paper-bar').style.width = (100-saving)+'%';
  }
  changes.addEventListener('input', updateEstimate);
  updateEstimate();
  $('.range').hidden = false;
})();
