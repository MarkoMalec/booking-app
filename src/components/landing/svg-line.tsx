"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const SvgLine = ({ children }: { children?: React.ReactNode }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);

  useLayoutEffect(() => {
    const path = pathRef.current;

    if (!path) return;

    const pathLength = path.getTotalLength();

    gsap.set(path, {
      strokeDasharray: pathLength,
      strokeDashoffset: pathLength,
    });

    const ctx = gsap.context(() => {
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "20% top",
          end: "bottom bottom",
          scrub: 1.2,
          markers: true,
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div className="l-0 absolute top-0 z-[-1] h-full w-[700px] overflow-hidden sm:w-[900px] md:w-[1500px] lg:w-full">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          xmlnsXlink="http://www.w3.org/2000/svg"
          version="1.1"
          width="100%"
          height="100%"
          viewBox="0 0 1920 4080"
        >
          <path
            id="path1"
            ref={pathRef}
            fill="none"
            stroke="#d86f3d"
            strokeWidth={100}
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M 1030.45,176.78
           C 1414.28,570.17 2245.65,1138.75 1331.46,1425.43
             417.28,1712.11 -270.75,1807.67 310.57,2180.35
             891.89,2553.03 1930.30,2852.45 1285.27,3064.27
             640.25,3276.10 -324.90,3522.96 428.42,3586.66
             1181.75,3650.37 1476.39,3661.52 903.04,3680.63
             329.68,3699.74 -254.83,3784.15 310.57,3822.38
             875.96,3860.60 1298.02,3940.23 764.48,3930.68
             230.94,3921.12 -12.74,3973.68 312.16,3986.42
             637.06,3999.16 1028.86,4016.68 750.14,4037.39"
          >
            <title>Unnamed</title>
          </path>
        </svg>
      </div>
      {children}
    </div>
  );
};

export default SvgLine;
