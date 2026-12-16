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
