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
