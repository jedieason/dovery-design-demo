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
