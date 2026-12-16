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
