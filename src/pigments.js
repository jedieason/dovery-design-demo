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
