// Scroll through the PercepTone film mark, a six-colour print and its source photo.
// Glyph coverage and print colours are precomputed so file:// previews work too.
function perceptonePrint({width, height, palette, dots, mask, maskHeight}) {
  const section = document.querySelector('#perceptone');
  const view = section.querySelector('.tone-view');
  const stage = section.querySelector('.tone-stage');
  const mark = section.querySelector('h2');
  const canvas = section.querySelector('canvas');
  const photo = section.querySelector('.tone-photo');
  const copy = section.querySelector('p');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0,Math.min(1,n));
  function smooth(n) {
    const t = clamp(n);
    return t*t*(3-2*t);
  }

  // Match each destination to a point in the original lettering. Bias the
  // matching by column so that individual letters unravel in a broad wave.
  function prepare() {
    const bits = atob(mask), stride = bits.length*8/maskHeight;
    const source = [];
    for (let x=0;x<stride;x++) {
      for (let y=0;y<maskHeight;y++) {
        const index = y*stride+x;
        if (bits.charCodeAt(index>>3) & (1<<(index%8))) source.push(index);
      }
    }
    let seed=6284;
    const random = () => (seed=seed*16807%2147483647)/2147483647;
    const grains = [];
    for (const byte of atob(dots)) {
      let code = byte.charCodeAt(0);
      for (let k=0;k<3;k++) {
        const i = grains.length;
        const x = (i%width+.5)/width-.5;
        const y = (Math.floor(i/width)+.5)/height-.5;
        const u = clamp(.5 + x*.77 + (random()-.5)*.48);
        const index = source[Math.min(source.length-1, Math.floor(u*source.length))];
        const sx = (index%stride+.5)/stride-.5;
        const sy = (Math.floor(index/stride)+.5-maskHeight/2)/stride;
        grains.push({x,y,sx,sy,ink:code%6,delay:.41*(sx+.5)+.095*random(),
          dx:(random()-.5)*.29,dy:(random()-.5)*.40});
        code = Math.floor(code/6);
      }
    }
    return grains;
  }

  // Rasterise small round stamps once. During a scroll frame we only copy
  // their pixels, with no per-dot canvas paths or colour string allocations.
  function makeStamps() {
    const tile = document.createElement('canvas');
    tile.width=tile.height=4;
    const brush=tile.getContext('2d',{willReadFrequently:true});
    function stamp(rgb) {
      brush.clearRect(0,0,4,4);
      brush.fillStyle=rgb;
      brush.beginPath();
      brush.arc(2,2,2,0,Math.PI*2);
      brush.fill();
      return new Uint32Array(brush.getImageData(0,0,4,4).data.buffer);
    }
    const pigments = palette.map(stamp);
    const gradient = brush.createLinearGradient(0,0,64,0);
    for (const [at,colour] of [[0,'#00d2ff'],[.25,'#2979ff'],[.55,'#9d4edd'],[.82,'#f72585'],[1,'#ff2a2a']]) {
      gradient.addColorStop(at,colour);
    }
    tile.width=64;
    brush.fillStyle=gradient;
    brush.fillRect(0,0,64,1);
    const colours = brush.getImageData(0,0,64,1).data;
    const signature = Array.from({length:64},(_,i)=>stamp('rgb('+colours.slice(i*4,i*4+3).join(',')+')'));
    return {pigments,signature};
  }

  let grains, stamps, frame, bitmap, pixels, active=false, previous=-1, painted=-1;
  function draw(t) {
    grains ??= prepare();
    stamps ??= makeStamps();
    const w=canvas.width, h=canvas.height, size=Math.min(w,h);
    if (!bitmap || bitmap.width!==w) {
      bitmap=ctx.createImageData(w,h);
      pixels=new Uint32Array(bitmap.data.buffer);
    }
    pixels.fill(0);
    for (const g of grains) {
      const p=smooth((t-g.delay)/.495), arc=4*p*(1-p);
      const x=Math.round(w/2-2+g.sx*w*.93*(1-p)+(g.x*p+arc*g.dx)*size);
      const y=Math.round(h/2-2+g.sy*w*.93*(1-p)+(g.y*p+arc*g.dy)*size);
      if(x<0||x>w-4||y<0||y>h-4) continue;
      const stamp = p<.28+g.delay*.45 ? stamps.signature[Math.floor((g.sx+.5)*64)] : stamps.pigments[g.ink];
      for (let row=0;row<4;row++) {
        const pos=(y+row)*w+x, k=row*4;
        pixels[pos]=stamp[k];
        pixels[pos+1]=stamp[k+1];
        pixels[pos+2]=stamp[k+2];
        pixels[pos+3]=stamp[k+3];
      }
    }
    ctx.putImageData(bitmap,0,0);
  }

  function render() {
    frame=0;
    if (!active || reduced.matches) return;
    const rect=section.getBoundingClientRect();
    const t=clamp(-rect.top/(rect.height-view.offsetHeight));
    if (t===previous) return;
    previous=t;
    const dissolve=smooth((t-.045)/.085);
    const resolve=smooth((t-.82)/.14);
    const travel=clamp((t-.085)/.66);
    const gap=copy.offsetLeft>stage.offsetLeft+stage.clientWidth ? 0 : (stage.clientHeight-mark.clientHeight)/2;
    copy.style.transform='translateY('+(-gap*(1-smooth((t-.04)/.24)))+'px)';
    mark.style.opacity=1-dissolve;
    canvas.style.opacity=resolve===1 ? 0 : dissolve;
    photo.style.opacity=resolve;
    if (dissolve>0 && resolve<1 && travel!==painted) {
      draw(travel);
      painted=travel;
    }
  }
  function schedule() {
    if (!frame && active && !reduced.matches) frame=requestAnimationFrame(render);
  }
  function resize() {
    if (reduced.matches) return;
    const w=Math.round(canvas.height*stage.clientWidth/stage.clientHeight);
    if (canvas.width!==w) canvas.width=w;
    painted=previous=-1;
    schedule();
  }
  function mode() {
    section.classList.toggle('moving',!reduced.matches);
    if (reduced.matches) {
      for (const el of [mark,photo,canvas,copy]) el.removeAttribute('style');
    } else resize();
  }
  mode();
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    schedule();
  },{rootMargin:'250px'}).observe(section);
  new ResizeObserver(resize).observe(stage);
  reduced.addEventListener('change',mode);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',resize);
}
