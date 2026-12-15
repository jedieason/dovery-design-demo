// Like ink on a panel, the field only needs to redraw while it changes.
function pigmentField(canvas, motion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const hero = canvas.parentElement;
  const clamp = x => Math.max(0, Math.min(1, x));
  const {sin, cos, PI} = Math;
  // Brand blues dominate at rest. A gesture reveals the other colours.
  const ink = ['#1e467d','#2c67a6','#138980','#e9a10b','#cf4d38','#172b4b'];
  const start = performance.now();
  let width, height, radius, dots, frame, last;
  let playing = false;
  let visible = false;
  let pointer;

  // Sweep a grid between two contours. Where the rows fold together,
  // individual flecks of ink read as a darker stroke at a distance.
  function compose() {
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
          const colour = random();
          const index = colour < .86 ? (x+v*.25 < .8 ? 0 : 1) : colour<.93 ? 2 : colour<.96 ? 3 : colour<.98 ? 4 : 5;
          const edge = Math.abs(2*x-1);
          const light = upper ? (.14+.86*edge)*clamp(clearance/140+edge)*clamp((y-top+14)/40) : 1;
          const alpha = light*strength*(.23+.77*curve)*(.52+.48*grain);
          dots.push({
            x:x*width+(random()-.5)*noise, y:y+(random()-.5)*noise,
            size:spacing*(.115+.115*grain), alpha, colour:index,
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
    // A dormant lattice lets a gesture carry colour across the open paper.
    for (let x=0;x<width;x+=spacing*1.5) {
      for (let y=0;y<height;y+=spacing*1.5) {
        dots.push({x,y,size:spacing*.19,alpha:0,pigment:Math.floor(random()*ink.length),
          dx:0,dy:0,power:0});
      }
    }
    paint(performance.now());
  }

  function paint(now) {
    cancelAnimationFrame(frame);
    frame = 0;
    const dt = Math.max(1,Math.min(50, now-last || 16));
    last = now;
    const active = playing && visible && !motion.matches && !document.hidden;
    const drift = active ? clamp(1-(now-start)/3700)**2 : 0;
    const stirring = active && pointer && now-pointer.time<140;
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
        if (!power && dot.power<.002) dot.power=dot.dx=dot.dy=0;
        else moving=true;
      }
      if(!dot.alpha && !dot.power) continue;
      let x=dot.x+dot.dx, y=dot.y+dot.dy;
      if(drift && dot.alpha) {
        x += drift*(22*cos(dot.phase)-26);
        y += drift*(28*sin(dot.phase)+45*cos(x/width*8+drift*4));
      }
      ctx.fillStyle = ink[dot.power>.07 || !dot.alpha ? dot.pigment : dot.colour];
      ctx.globalAlpha = Math.min(.94,dot.alpha+dot.power*(dot.alpha ? .78 : .42));
      ctx.beginPath();
      ctx.arc(x,y,dot.size*(1+.95*dot.power),0,2*PI);
      ctx.fill();
    }
    if(active && (moving || drift)) frame=requestAnimationFrame(paint);
  }
  function stir(e) {
    if(!playing || motion.matches || !visible) return;
    const bounds = canvas.getBoundingClientRect();
    pointer = {x:e.clientX-bounds.left,y:e.clientY-bounds.top,time:performance.now()};
    if (!frame) frame = requestAnimationFrame(paint);
  }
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
