"use client";

import { useEffect, useRef } from "react";

import { cn } from "~/lib/utils";

/**
 * Slow green field with a rust ember and film grain, behind the dark panels.
 * Adapted from HorizonX "Shader R" (recoloured to the landing palette).
 * Decorative only: without WebGL the parent's #183126 shows through.
 */

const VERTEX = `attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}`;

const FRAGMENT = `
precision highp float;
uniform vec2 resolution;
uniform float time;
const float scale=1.4, distortion=.55, grain=.35, contrast=.9;
const vec3 light=vec3(.184,.318,.255), dark=vec3(.094,.192,.149), ember=vec3(.847,.435,.239);
float weight(vec2 p, vec2 c, float w){ vec2 d=p-c; return exp(-dot(d,d)/w); }
float noise(vec2 p){ return fract(sin(dot(p,vec2(12.98979,78.2329)))*43758.54531); }
void main(){
  vec2 uv=gl_FragCoord.xy/resolution;
  vec2 p=(uv-.5)*scale+.5;
  float t=time*.48;
  p+=distortion*.12*vec2(sin(p.y*5.+t),cos(p.x*4.-t*.8));
  vec2 a=vec2(.44+.25*(cos(t+1.3)-cos(1.3)),.88+.4*(sin(t+1.3)-sin(1.3)));
  vec2 b=vec2(.75+.1*sin(t),.16+.6*sin(t));
  vec2 c=vec2(.9+.1*sin(t),.86-.65*sin(t));
  vec2 d=vec2(.12+.16*sin(t*.8),.12+.17*cos(t));
  vec4 w=vec4(2.8*weight(p,c,.13)+1.4*weight(p,vec2(-.12,1.15),.065),weight(p,d,.2),weight(p,b,.1),weight(p,a,.09));
  vec3 color=(dark*w.x+ember*(w.y+w.z)+light*w.w)/dot(w,vec4(1.));
  color=mix(dark,color,.3); // a glow under the text, not a wash
  color=(color-.5)*contrast+.5;
  color+=(noise(gl_FragCoord.xy)-.5)*grain*.18;
  gl_FragColor=vec4(clamp(color,0.,1.),1.);
}`;

const SPEED = 0.35;

export function EmberField({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: true,
    });
    if (!canvas || !gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uResolution = gl.getUniformLocation(program, "resolution");
    const uTime = gl.getUniformLocation(program, "time");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let time = 0;
    let visible = true;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uResolution, width, height);
      gl.uniform1f(uTime, time * SPEED);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    const tick = (now: number) => {
      frame = 0;
      if (last) time += Math.min((now - last) / 1000, 0.1);
      last = now;
      draw();
      schedule();
    };
    const schedule = () => {
      if (!frame && visible && !document.hidden && !reduced.matches)
        frame = requestAnimationFrame(tick);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      draw();
      schedule();
    };

    const resize = new ResizeObserver(refresh);
    resize.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      refresh();
    });
    intersection.observe(canvas);
    reduced.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      reduced.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none block h-full w-full", className)}
    />
  );
}
