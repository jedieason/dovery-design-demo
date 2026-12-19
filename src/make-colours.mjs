// Optional importer. A regular build reads the checked-in assets and colour map.
import {chromium} from 'playwright-core';
import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const width=180, height=180;
const palette=['#212731','#fcfbf6','#b54132','#e6b644','#36588b','#3e8358'];
const colours=palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));

// Six-colour error diffusion for the illustration, not the proprietary algorithm.
function separate(pixels) {
  const rgb = new Float32Array(width*height*3);
  for (let i=0; i<rgb.length; i+=3) {
    const n=i/3*4, mid=(pixels[n]+pixels[n+1]*2+pixels[n+2])/4;
    for(let c=0;c<3;c++) rgb[i+c]=Math.max(0,Math.min(255,(mid-128)*1.1+133+(pixels[n+c]-mid)*1.2));
  }
  const map = new Uint8Array(width*height);
  for(let y=0;y<height;y++){
    const dir=y%2?-1:1;
    for(let k=0;k<width;k++) {
      const x=dir>0?k:width-1-k;
      const i=y*width+x;
      let best=Infinity;
      colours.forEach((col,n)=>{
        const delta=col.reduce((sum,v,c)=>sum+(v-rgb[i*3+c])**2,0);
        if(delta<best){best=delta;map[i]=n;}
      });
      for(let c=0;c<3;c++){
        const e=(rgb[i*3+c]-colours[map[i]][c])/16;
        const send=(dx,dy,weight)=>{
          if(x+dx>=0 && x+dx<width && y+dy<height)rgb[(i+dx+dy*width)*3+c]+=weight*e;
        };
        send(dir,0,7);send(-dir,1,3);send(0,1,5);send(dir,1,1);
      }
    }
  }
  const bytes=Buffer.alloc(map.length/3);
  for(let i=0;i<map.length;i+=3)bytes[i/3]=map[i]+6*map[i+1]+36*map[i+2];
  return bytes.toString('base64');
}

const source = '../相框展示圖片/01_精品香水專櫃_IrisClair_1086x1448.png';
const film = readFileSync('../01_E_Ink_PercepTone_Text_Animation/text_animation_demo.html','utf8');
const rules = film.match(/<style>([\s\S]*?)<\/style>/)[1];
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
try {
  const page=await browser.newPage({deviceScaleFactor:3});
  // Render just the original film mark, without playing the movie or loading its scripts.
  await page.setContent(`<style>${rules}html,body{background:transparent!important}
    .kinetic-text-row{position:static;transform:none}</style>
    <div class="kinetic-text-row"><span class="word-unit word-perceptone"><span class="perceptone-label">PercepTone</span><span class="symbol-reg">®</span></span></div>`);
  const mark=await page.locator('.word-perceptone').screenshot({omitBackground:true,path:'assets/images/perceptone.png'});
  const art='assets/images/perfume.webp';
  execFileSync('cwebp',['-quiet','-crop','44','408','998','998','-q','92',source,'-o',art]);
  const {pixels,mask,maskHeight}=await page.evaluate(async({photo,logo,width,height})=>{
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    async function raster(url,w,h){
      const img=new Image();
      img.src=url;
      await img.decode();
      canvas.width=w;
      canvas.height=h||Math.round(w*img.height/img.width);
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,0,w,canvas.height);
      return ctx.getImageData(0,0,w,canvas.height).data;
    }
    const pixels=Array.from(await raster(photo,width,height));
    const alpha=await raster(logo,640);
    const mask=new Uint8Array(alpha.length/32);
    for(let i=0;i<alpha.length/4;i++)if(alpha[4*i+3]>127)mask[i>>3]|=1<<(i%8);
    return {pixels,mask:Array.from(mask),maskHeight:canvas.height};
  },{photo:'data:image/webp;base64,'+readFileSync(art).toString('base64'),logo:'data:image/png;base64,'+mark.toString('base64'),width,height});
  const data={width,height,palette,dots:separate(pixels),mask:Buffer.from(mask).toString('base64'),maskHeight};
  writeFileSync('src/colour-maps.json',JSON.stringify(data,null,2)+'\n');
} finally {
  await browser.close();
}
