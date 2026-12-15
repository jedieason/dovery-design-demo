/*
 * One buffer holds a flat grid and a sample of the original wordmark.
 * Every pigment keeps its identity across all three shapes. Only time,
 * the pointer and three interpolation weights change from frame to frame.
 */
window.createInk = function createInk(canvas, logo, onLost) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const vertex = `#version 300 es
    precision highp float;
    const float PI = 3.14159265;
    uniform float time, scale;
    uniform vec2 cursor;
    uniform vec3 weight;
    in vec2 printPosition;
    in vec4 seed;
    out vec4 ink;

    mat2 rotate(float theta) {
      float c = cos(theta), s = sin(theta);
      return mat2(c, s, -s, c);
    }

    vec3 ribbon(float u, float v) {
      float a = 2. * PI * u;
      float t = time * .195;
      float wave = 3. * a + t;
      float twist = 1.5 * a + .58 * t;
      float k = v * 2. - 1.;
      float r = .63 + .04 * sin(wave) + .248 * k * cos(twist);
      vec3 p = vec3(r*cos(a), r*sin(a), .16*cos(wave) + .33*k*sin(twist));
      p.yz = rotate(.57 + .1*sin(t*.5) + cursor.y*.36) * p.yz;
      p.xz = rotate(.11*sin(t*.8) + cursor.x*.40) * p.xz;
      p.xy = rotate(.56 + .19*sin(t*.61)) * p.xy;
      return p;
    }

    vec3 sheet(float u, float v) {
      float x = u - .5, y = v - .5;
      vec3 p = vec3(1.48*x, 1.15*y, .28*sin(6.*x + 2.*y + time*.66) + .15*cos(4.*y-time*.4));
      p.yz = rotate(.91+cursor.y*.32) * p.yz;
      p.xz = rotate(-.53+cursor.x*.32) * p.xz;
      p.xy = rotate(.36) * p.xy;
      return p;
    }

    void main() {
      float u = seed.x, v = seed.y, j = seed.z, h = seed.w;
      float stray = pow(h, 24.);
      vec3 p = vec3(0.);
      if (weight.x > 0.) p += weight.x * ribbon(u, v);
      if (weight.y > 0.) p += weight.y * sheet(u, v);
      if (weight.z > 0.) p.xy += weight.z * printPosition;

      // Loose flecks lift away at the edges and scatter between forms.
      float drift = 1. - dot(weight, weight);
      vec3 noise = vec3(sin(j*400. + time*.54), cos(h*500. + time*.36), .1);
      p += noise * (.115*stray + .46*drift*j);
      float z = clamp(.5 + .63*p.z, 0., 1.);
      vec3 colour = mix(vec3(.14,.37,.75), vec3(.035,.116,.25), z);
      if (weight.y > 0.) {
        float band = u + .16*sin(3.5*v + time*.32);
        vec3 pigment = mix(vec3(.03,.19,.44), vec3(.05,.52,.51), smoothstep(.03,.4,band));
        pigment = mix(pigment,vec3(.98,.68,.12),smoothstep(.36,.7,band));
        pigment = mix(pigment,vec3(.85,.19,.055),smoothstep(.62,.94,band));
        colour = mix(colour, pigment*(.64+.48*z), weight.y);
      }
      colour = mix(colour, vec3(43.,70.,112.) / 255., weight.z);
      float alpha = (.49+.37*j) * (1.-.54*stray);
      ink = vec4(colour,alpha);
      gl_Position = vec4(p.xy, 0., 1.);
      gl_PointSize = max(1., scale*(.96+j*.68+.28*z));
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec4 ink;
    out vec4 pixel;
    void main() {
      float r = length(gl_PointCoord-.5);
      pixel = vec4(ink.rgb, ink.a*(1.-smoothstep(.26,.5,r)));
    }`;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  function attribute(name, size, array) {
    const index = gl.getAttribLocation(program, name);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, 0, 0);
  }

  const uniform = name => gl.getUniformLocation(program, name);
  const scale = uniform('scale'), time = uniform('time');
  const cursor = uniform('cursor'), weight = uniform('weight');
  const small = canvas.clientWidth < 520;
  const rows = small ? 70 : 82, cols = small ? 1420 : 2340, count = rows*cols;
  const seeds = new Float32Array(count*4);
  const printPositions = new Float32Array(count*2);
  let s = 17;
  const random = () => (s = s*16807 % 2147483647) / 2147483647;

  // Use the actual alpha mask. This keeps the custom kerning and round stroke caps.
  const mask = document.createElement('canvas');
  const w = mask.width = 1340, h = mask.height = 256;
  const ctx = mask.getContext('2d');
  ctx.drawImage(logo, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const solid = [];
  for (let i = 0; i < w*h; i++) {
    if (pixels[i*4+3] > 127) solid.push(i);
  }
  if (!solid.length) return null;
  for (let i = 0; i < count; i++) {
    seeds[4*i] = (i%cols + random()*.6)/cols;
    seeds[4*i+1] = (Math.floor(i/cols) + random()*.08)/rows;
    seeds[4*i+2] = random();
    seeds[4*i+3] = random();
    const pixel = solid[Math.floor(random()*solid.length)];
    printPositions[2*i] = (pixel%w + random() - w*.5)*1.78/w;
    printPositions[2*i+1] = (h*.5 - Math.floor(pixel/w) - random())*1.78/w;
  }
  attribute('seed', 4, seeds);
  attribute('printPosition', 2, printPositions);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  canvas.addEventListener('webglcontextlost', onLost, {once: true});

  function resize() {
    const dpr = Math.min(2, Math.max(devicePixelRatio, 1.65));
    const size = Math.min(1800, Math.round(canvas.clientWidth*dpr));
    if (canvas.width === size && canvas.height === size) return;
    canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.uniform1f(scale, size/(small ? 470 : 620));
  }
  function draw(seconds, x, y, weights) {
    gl.uniform2f(cursor, x, y);
    gl.uniform1f(time, seconds);
    gl.uniform3fv(weight, weights);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  }
  return {resize, draw};
};
