import { eyes } from "./sloth-eyes";
import { gazePair, gazeAngles } from "./sloth-motion";

const base = "/assets/sloth-motion/";
const count = gazeAngles.length;

// 60 clockwise poses, each with a 160 × 240 midpoint displacement field.
// The vectors were computed offline from the original transparent loop.
// Align the fur, eyes and nose before mixing premultiplied RGBA samples.
const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D a, b, field;
uniform vec2 tile;
uniform float phase;
uniform vec3 posture;
uniform sampler2D lids, coat, registration;
uniform bool registered;
uniform vec2 nextTile;
uniform float blink;
uniform vec4 eyeA, eyeB, eyeC, eyeD;
uniform vec2 tileA, tileB;

// Apply lids in each pose's own coordinates, before interpolating. Upper
// lids travel farther than lower lids, with soft curved leading edges.
vec4 eyelid(vec4 face, vec2 p, vec4 eye, vec2 cell) {
  vec2 offset = p*vec2(1280.,1920.)-eye.xy;
  if (max(abs(offset.x),abs(offset.y))>=95.) return face;
  vec2 q = offset / eye.zw;
  float seam = 0.19 - 0.12*q.x*q.x;
  float gap = (1.-blink)*max(0.45,1.3-0.44*q.x*q.x);
  float covered = smoothstep(-0.09,0.09,max(seam-1.24*gap-q.y,q.y-seam-0.94*gap));
  covered = max(covered,smoothstep(0.91,1.,blink))*smoothstep(0.,0.12,blink);
  vec4 lid = texture(lids,(cell+0.5+offset/192.)/vec2(12.,10.))*covered;
  return lid + face*(1.-lid.a);
}
vec4 closeEyes(vec4 face, vec2 p, vec4 left, vec4 right, vec2 cell) {
  if (blink<=0. || p.y>0.42) return face;
  return eyelid(eyelid(face,p,left,cell),p,right,cell+vec2(1.,0.));
}
vec2 flow(vec2 coord) {
  vec2 inset = 0.5 / vec2(160.,240.);
  vec2 st = (tile + clamp(coord, inset, 1.0-inset)) / vec2(10.,6.);
  return (texture(field, st).rg * 255.0 - 128.0) / vec2(1280.,1920.);
}
// These inverse maps follow the same strands back to the neutral pose.
// Interpolate the coordinates before sampling the fur, so the shoulders,
// arms and belly never dissolve between different video exposures.
vec2 strandOffset(vec2 point, vec2 cell) {
  vec2 size = vec2(80.,72.);
  vec2 local = (point - vec2(0.,768.)) / 16.;
  vec2 st = (cell + clamp(local,vec2(.5),size-.5)/size) / vec2(10.,6.);
  return texture(registration,st).rg * 255. - 128.;
}
float collar(vec2 point){
  float side = (point.x-630.)/336.;
  return point.y - 895. + 100.*min(1.,side*side);
}
void main() {
  // One continuous weight field through the whole character. The chest leads
  // the hips, the outer forearms trail, and the feet remain on the floor.
  float ground = 1.0-smoothstep(0.52,0.96,uv.y);
  float chest = smoothstep(0.22,0.6,uv.y)*ground;
  float arm = smoothstep(0.1,0.34,abs(uv.x-0.5))*chest;
  float shift = posture.x * (0.036*ground - 0.013*chest);
  vec2 pos = uv - vec2(shift - posture.z * arm * 0.013,
    ground * (posture.y*0.012 + (uv.x-0.5)*posture.x*0.024));
  pos.x += (uv.x-0.5)*posture.y*0.012*chest;
  vec4 fur = vec4(0.);
  float weight = 0.;
  if (registered && pos.y > 820./1920.) {
    vec2 point = pos * vec2(1280.,1920.);
    vec2 rest = point + mix(strandOffset(point,tile),strandOffset(point,nextTile),phase);
    // Keep both the moving chin and the reference chin clear of the blend.
    weight = smoothstep(28.,164.,min(collar(point),collar(rest)+80.));
    fur = texture(coat,rest / vec2(1280.,1920.));
    if (weight >= 1.) {
      color = fur;
      return;
    }
  }
  vec2 d = flow(pos + (0.5-phase)*flow(pos));
  vec2 p = pos-phase*d, q = pos+(1.0-phase)*d;
  color = mix(closeEyes(texture(a,p),p,eyeA,eyeB,tileA),
              closeEyes(texture(b,q),q,eyeC,eyeD,tileB), phase);
  color = mix(color,fur,weight);
}`;

function makeProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  for (const [unit, name] of [
    "a",
    "b",
    "field",
    "lids",
    "coat",
    "registration",
  ].entries()) {
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  }
  return {
    program,
    tile: gl.getUniformLocation(program, "tile"),
    nextTile: gl.getUniformLocation(program, "nextTile"),
    registered: gl.getUniformLocation(program, "registered"),
    phase: gl.getUniformLocation(program, "phase"),
    posture: gl.getUniformLocation(program, "posture"),
    blink: gl.getUniformLocation(program, "blink"),
    eyeA: gl.getUniformLocation(program, "eyeA"),
    eyeB: gl.getUniformLocation(program, "eyeB"),
    eyeC: gl.getUniformLocation(program, "eyeC"),
    eyeD: gl.getUniformLocation(program, "eyeD"),
    tileA: gl.getUniformLocation(program, "tileA"),
    tileB: gl.getUniformLocation(program, "tileB"),
  };
}

/** One full-frame transparent surface. The poster is only used before the first draw. */
export function createSlothRenderer(
  canvas: HTMLCanvasElement,
  poster: HTMLImageElement,
) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  const shader = gl && makeProgram(gl);
  const context = gl ? null : canvas.getContext("2d");
  const textures = new Map<number, WebGLTexture>();
  const frames = new Map<number, ImageBitmap>();
  const controller = new AbortController();
  const { signal } = controller;

  async function decode(name: string, options: ImageBitmapOptions) {
    const response = await fetch(base + name + ".webp", { signal });
    if (!response.ok) throw new Error("Missing sloth asset");
    return createImageBitmap(await response.blob(), options);
  }
  let disposed = false;
  let lastAngle = 0;
  let lean = 0,
    lift = 0,
    swing = 0;
  let lastDraw = -1;
  let ready = false;
  let blink = 0;
  let lids: ImageBitmap | undefined;
  let posesLoaded = 0;
  const width = Math.min(
    1280,
    Math.ceil(canvas.getBoundingClientRect().width * window.devicePixelRatio),
  );
  canvas.width = Math.max(1, width);
  canvas.height = Math.round(canvas.width * 1.5);
  gl?.viewport(0, 0, canvas.width, canvas.height);

  function upload(i: number, source: TexImageSource) {
    if (!gl || !shader) return;
    const texture = gl.createTexture();
    if (!texture) return;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    textures.set(i, texture);
  }

  function draw(
    angle: number,
    x = lean,
    y = lift,
    trail = swing,
    closed = blink,
  ) {
    const changed = x !== lean || y !== lift || trail !== swing;
    const blinking = blink !== closed;
    blink = closed;
    lean = x;
    lift = y;
    swing = trail;
    lastAngle = angle;
    if (disposed || !ready || gl?.isContextLost()) return;
    const { first, second, fraction } = gazePair(angle);
    const loaded = gl ? textures : frames;
    let i = first;
    let t = fraction;
    // During progressive loading, or with Canvas 2D, use the closest ready pose.
    if (
      !gl ||
      !textures.has(count) ||
      !loaded.has(first) ||
      !loaded.has(second)
    ) {
      t = 0;
      const nearest = fraction < 0.5 ? first : second;
      for (let d = 0; d <= count / 2; d++) {
        const left = (nearest - d + count) % count;
        const right = (nearest + d) % count;
        if (loaded.has(left) || loaded.has(right)) {
          i = loaded.has(left) ? left : right;
          break;
        }
      }
    }
    if (
      (lastDraw === i + t && (!gl || !changed) && !blinking) ||
      !loaded.has(i)
    )
      return;
    if (gl && shader) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(i)!);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(t ? second : i)!);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(count) ?? textures.get(i)!);
      gl.uniform2f(shader.tile, i % 10, Math.floor(i / 10));
      const j = t ? second : i;
      gl.uniform2f(shader.nextTile, j % 10, Math.floor(j / 10));
      const reference = textures.get(0);
      const offsets = textures.get(count + 2);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, reference ?? textures.get(i)!);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, offsets ?? textures.get(i)!);
      gl.uniform1i(shader.registered, reference && offsets ? 1 : 0);
      gl.uniform1f(shader.phase, t);
      // Preserve the full-body lean in the clip, adding only the difference
      // between the delayed weight transfer and the sampled direction.
      const rad = ((i + t) * 2 * Math.PI) / count;
      const reach = Math.min(1, Math.hypot(lean, lift));
      gl.uniform3f(
        shader.posture,
        (lean - Math.sin(rad) * 0.7) * 0.68,
        (lift + Math.cos(rad) * reach * 0.75) * 0.65,
        swing * 0.85,
      );
      const lidTexture = textures.get(count + 1);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, lidTexture ?? textures.get(i)!);
      gl.uniform1f(shader.blink, lidTexture ? blink : 0);
      if (blink > 0 && lidTexture) {
        gl.uniform4fv(shader.eyeA, eyes[i]![0]);
        gl.uniform4fv(shader.eyeB, eyes[i]![1]);
        gl.uniform4fv(shader.eyeC, eyes[j]![0]);
        gl.uniform4fv(shader.eyeD, eyes[j]![1]);
        gl.uniform2f(shader.tileA, 2 * (i % 6), Math.floor(i / 6));
        gl.uniform2f(shader.tileB, 2 * (j % 6), Math.floor(j / 6));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(frames.get(i)!, 0, 0);
      if (blink > 0 && lids) {
        context.save();
        context.scale(canvas.width / 1280, canvas.height / 1920);
        context.globalAlpha = Math.min(1, blink * 5);
        for (const [j, eye] of eyes[i]!.entries()) {
          const cx = eye[0]!,
            cy = eye[1]!,
            gap = (1 - blink) * eye[3]!;
          context.save();
          context.beginPath();
          context.rect(cx - 96, cy - 96, 192, 96 - 1.3 * gap);
          context.rect(cx - 96, cy + gap, 192, 96 - gap);
          context.clip();
          context.drawImage(
            lids,
            (2 * (i % 6) + j) * 192,
            Math.floor(i / 6) * 192,
            192,
            192,
            cx - 96,
            cy - 96,
            192,
            192,
          );
          context.restore();
        }
        context.restore();
      }
    }
    lastDraw = i + t;
    if (canvas.style.visibility !== "visible") {
      poster.style.visibility = "hidden";
      canvas.style.visibility = "visible";
    }
  }

  // Decode at display resolution with bounded concurrency, then release CPU copies.
  // Load a full circle of directions first and fill the intervening poses afterwards.
  const queue = Array.from(
    { length: count },
    (_, i) =>
      (i % 4) * 15 +
      [0, 7, 11, 4, 2, 9, 13, 5, 1, 8, 12, 3, 6, 10, 14][Math.floor(i / 4)]!,
  );
  async function load() {
    while (!disposed && queue.length) {
      const index = queue.shift()!;
      try {
        const bitmap = await decode(String(index), {
          resizeWidth: canvas.width,
          resizeHeight: canvas.height,
          resizeQuality: "high",
          premultiplyAlpha: "premultiply",
        });
        if (disposed || gl) {
          if (!disposed) upload(index, bitmap);
          bitmap.close();
        } else frames.set(index, bitmap);
        ready = ++posesLoaded >= 4;
        if (index === 0 && lastDraw !== -1) lastDraw = -1;
        if (lastAngle || lean || lift || lastDraw !== -1) draw(lastAngle);
      } catch {
        // Keep the poster or the nearest available pose if an asset is unavailable.
      }
    }
  }

  if (shader) {
    for (const [name, id] of [
      ["motion", count],
      ["coat", count + 2],
    ] as const) {
      void decode(name, {
        colorSpaceConversion: "none",
        premultiplyAlpha: "none",
      })
        .then((image) => {
          if (!disposed) {
            upload(id, image);
            if (lastDraw !== -1) {
              lastDraw = -1;
              draw(lastAngle);
            }
          }
          image.close();
        })
        .catch(() => undefined);
    }
  }
  if (context || shader) {
    void decode("lids", { premultiplyAlpha: "premultiply" })
      .then((image) => {
        if (!disposed && gl) upload(count + 1, image);
        if (disposed || gl) image.close();
        else lids = image;
      })
      .catch(() => undefined);
    for (let n = 0; n < 4; n++) void load();
  }
  return {
    draw,
    dispose() {
      disposed = true;
      controller.abort();
      lids?.close();
      for (const frame of frames.values()) frame.close();
      for (const texture of textures.values()) gl?.deleteTexture(texture);
      if (shader) gl?.deleteProgram(shader.program);
      canvas.style.visibility = "hidden";
      poster.style.visibility = "";
    },
  };
}
