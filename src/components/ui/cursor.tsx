// import React, { FC, useCallback, useLayoutEffect, useRef } from "react";
// // import './cursor.scss';

// import { gsap, Expo, Power4 } from "gsap";
// import dynamicIconImports from "lucide-react/dynamicIconImports";
// import { DynamicIcon } from "lucide-react/dynamic";

// type IconName = keyof typeof dynamicIconImports;

// interface Pos {
//   x?: number;
//   y?: number;
// }

// interface Vel {
//   x?: number;
//   y?: number;
// }

// type Diff = number | undefined;

// function getScale(diffX: Diff, diffY: Diff) {
//   if (diffX && diffY) {
//     const distance = Math.sqrt(Math.pow(diffX, 2) + Math.pow(diffY, 2));
//     return Math.min(distance / 735, 0.35);
//   }
//   return;
// }

// function getAngle(diffX: Diff, diffY: Diff) {
//   if (diffX && diffY) {
//     return (Math.atan2(diffY, diffX) * 180) / Math.PI;
//   }
//   return;
// }

// // if real cursor is in the middle of the follower then the distance should be 0.. what is mathematical equasion for that?

// function getDistanceOfRealCursorInRelationToMouseFollowerCenter(
//   mouseX: number,
//   mouseY: number,
//   cursorX: number | undefined,
//   cursorY: number | undefined,
// ) {
//   if (cursorX !== undefined && cursorY !== undefined && mouseX !== undefined && mouseY !== undefined) { // Check if all values are defined numbers

//     const distanceX = mouseX - cursorX;
//     const distanceY = mouseY - cursorY;
//     const distance = Math.sqrt(Math.pow(distanceX, 2) + Math.pow(distanceY, 2));
//     return distance;
//   }
//   return;
// }



// const EMPTY = {};
// function useInstance(value = {}) {
//   const ref = useRef(EMPTY);
//   if (ref.current === EMPTY) {
//     ref.current = typeof value === "function" ? value() : value;
//   }
//   return ref.current;
// }

// function useTicker(callback: () => void, paused?: boolean) {
//   useLayoutEffect(() => {
//     if (!paused && callback) {
//       gsap.ticker.add(callback);
//     }
//     return () => {
//       gsap.ticker.remove(callback);
//     };
//   }, [callback, paused]);
// }

// interface CursorProps {
//   isGelly?: boolean;
//   animationDuration?: number;
//   animationEase?: string | gsap.EaseFunction | undefined;
//   gellyAnimationAmount?: number;
//   gellyAnimationDuration?: number;
//   stickAnimationAmount?: number;
//   stickAnimationDuration?: number;
//   stickAnimationEase?: string | gsap.EaseFunction | undefined;
//   magneticAnimationAmount?: number;
//   magneticAnimationDuration?: number;
//   magneticAnimationEase?: string | gsap.EaseFunction | undefined;
//   colorAnimationEase?: string | gsap.EaseFunction | undefined;
//   colorAnimationDuration?: number;
//   backgroundImageAnimationEase?: string | gsap.EaseFunction | undefined;
//   backgroundImageAnimationDuration?: number;
//   sizeAnimationEase?: string | gsap.EaseFunction | undefined;
//   sizeAnimationDuration?: number;
//   textAnimationEase?: string | gsap.EaseFunction | undefined;
//   textAnimationDuration?: number;
//   cursorSize?: number;
//   cursorBackgrounColor?: string;
//   exclusionBackgroundColor?: string;
//   cursorInnerColor?: string;
// }

// export const Cursor: FC<CursorProps> = ({
//   isGelly = false,
//   animationDuration = 1.25,
//   animationEase = Expo.easeOut,
//   gellyAnimationAmount = 1.65,
//   stickAnimationAmount = 0.09,
//   stickAnimationDuration = 0.7,
//   stickAnimationEase = Power4.easeOut,
//   magneticAnimationAmount = 0.2,
//   magneticAnimationDuration = 0.7,
//   magneticAnimationEase = Power4.easeOut,
//   colorAnimationEase = Power4.easeOut,
//   colorAnimationDuration = 0.2,
//   backgroundImageAnimationEase = undefined,
//   backgroundImageAnimationDuration = 0,
//   sizeAnimationEase = Expo.easeOut,
//   sizeAnimationDuration = 0.5,
//   textAnimationEase = Expo.easeOut,
//   textAnimationDuration = 1,
//   cursorSize = 48,
//   cursorBackgrounColor = "#000",
//   exclusionBackgroundColor = "#fff",
//   cursorInnerColor = "#fff",
// }) => {
//   const [iconName, setIconName] = React.useState<IconName | null>(null);
//   const [iconColor, setIconColor] = React.useState<string | null>(null);
//   const cursor = useRef<HTMLDivElement | null>(null);
//   const cursorInner = useRef<HTMLDivElement | null>(null);

//   const pos: Pos = useInstance(() => ({ x: 0, y: 0 }));
//   const vel: Vel = useInstance(() => ({ x: 0, y: 0 }));
//   const set: any = useInstance();

//   useLayoutEffect(() => {
//     set.x = gsap.quickSetter(cursor.current, "x", "px");
//     set.y = gsap.quickSetter(cursor.current, "y", "px");

//     if (isGelly) {
//       set.r = gsap.quickSetter(cursor.current, "rotate", "deg");
//       set.sx = gsap.quickSetter(cursor.current, "scaleX");
//       set.sy = gsap.quickSetter(cursor.current, "scaleY");
//       set.width = gsap.quickSetter(cursor.current, "width", "px");
//       set.rt = gsap.quickSetter(cursorInner.current, "rotate", "deg");
//     }
//   });

//   const loop = useCallback(() => {
//     const rotation = getAngle(vel.x, vel.y);
//     const scale = getScale(vel.x, vel.y);
//     let followerCenterX: number | undefined;
//     let followerCenterY: number | undefined;
//     const followerRect = cursor.current?.getBoundingClientRect();

//     if (followerRect) {
//       followerCenterX = followerRect.x + followerRect.width / 2;
//       followerCenterY = followerRect.y + followerRect.height / 2;
//   }

//   // Calculate distance between TARGET position (pos.x, pos.y) and RENDERED follower center
//   const distance = getDistanceOfRealCursorInRelationToMouseFollowerCenter(
//     pos.x,
//     pos.y,
//     followerCenterX,
//     followerCenterY,
//   );

//   // Log the distance (optional)
//   if (distance !== undefined) {
//     // console.log(distance.toFixed(2), "Distance: Target vs Rendered Center");
//   }

//     console.log(distance, "the distance")

//     set.x(pos.x);
//     set.y(pos.y);

//     if (isGelly && scale && rotation && cursor.current) {
//       // set.width(cursor.current?.style.height + scale * gellyAnimationAmount);

//       set.r(rotation);
//       set.sx(1 + scale * gellyAnimationAmount);
//       set.sy(1 - scale * gellyAnimationAmount);
//       set.rt(-rotation);

//     }
//   }, [gellyAnimationAmount, isGelly, pos.x, pos.y, set, vel.x, vel.y]);

//   useLayoutEffect(() => {
//     const sizeElements = document.querySelectorAll(
//       "[data-cursor-size]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const textElements = document.querySelectorAll(
//       "[data-cursor-text]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const colorElements = document.querySelectorAll(
//       "[data-cursor-color]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const backgroundImageElements = document.querySelectorAll(
//       "[data-cursor-background-image]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const magneticElements = document.querySelectorAll(
//       "[data-cursor-magnetic]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const stickElements = document.querySelectorAll(
//       "[data-cursor-stick]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const exclusionElements = document.querySelectorAll(
//       "[data-cursor-exclusion]",
//     ) as unknown as NodeListOf<HTMLElement>;
//     const iconElements = document.querySelectorAll(
//       "[data-cursor-icon]",
//     ) as unknown as NodeListOf<HTMLElement>;

//     let stickStatus = false;

//     let hasExclusionAlready = false;

//     const setFromEvent = (e: MouseEvent) => {
//       const areatarget = e.target as HTMLElement;
//       let target: Element | null;
//       let bound: DOMRect | undefined;
//       let x = e.clientX;
//       let y = e.clientY;
//       let duration = animationDuration;
//       let ease = animationEase;

//       if (stickStatus) {
//         target = areatarget.querySelector(
//           areatarget.dataset["cursorStick"] as string,
//         );
//         bound = target?.getBoundingClientRect();
//         if (target && bound) {
//           y =
//             bound.top +
//             target.clientHeight / 2 -
//             (bound.top + target.clientHeight / 2 - e.clientY) *
//               stickAnimationAmount;
//           x =
//             bound.left +
//             target.clientWidth / 2 -
//             (bound.left + target.clientWidth / 2 - e.clientX) *
//               stickAnimationAmount;
//           duration = stickAnimationDuration;
//           ease = stickAnimationEase;
//         }
//       }

//       gsap.set(pos, {});

//       const xTo = gsap.quickTo(pos, "x", {
//         duration,
//         ease,
//         onUpdate: () => {
//           if (pos.x) vel.x = x - pos.x;
//         },
//       });

//       const yTo = gsap.quickTo(pos, "y", {
//         duration,
//         ease,
//         onUpdate: () => {
//           if (pos.y) vel.y = y - pos.y;
//         },
//       });

//       xTo(x);
//       yTo(y);

//       loop();
//     };

//     window.addEventListener("mousemove", (e) => {
//       setFromEvent(e);
//     });

//     document.body.addEventListener("mouseenter", (e: MouseEvent) => {
//       if (e.target instanceof HTMLElement && cursor.current) {
//         gsap.to(`#${cursor.current.id}`, {
//           opacity: 1,
//           duration: animationDuration,
//           ease: animationEase,
//         });
//       }
//     });

//     document.body.addEventListener("mouseleave", (e: MouseEvent) => {
//       if (e.target instanceof HTMLElement && cursor.current) {
//         gsap.to(`#${cursor.current.id}`, {
//           opacity: 0,
//           duration: animationDuration,
//           ease: animationEase,
//         });
//       }
//     });

//     sizeElements.forEach((el) => {
//       el.addEventListener("mouseenter", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursor.current) {
//           gsap.to(`#${cursor.current.id}`, {
//             width: `${e.target.dataset["cursorSize"]}`,
//             height: `${e.target.dataset["cursorSize"]}`,
//             duration: sizeAnimationDuration,
//             ease: sizeAnimationEase,
//           });
//         }
//       });
//     });
//     sizeElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursor.current) {
//           gsap.to(`#${cursor.current.id}`, {
//             width: `${cursorSize}`,
//             height: `${cursorSize}`,
//             duration: sizeAnimationDuration,
//             ease: sizeAnimationEase,
//           });
//         }
//       });
//     });

//     textElements.forEach((el) => {
//       el.addEventListener("mouseenter", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursorInner.current) {
//           cursorInner.current.textContent = `${e.target.dataset["cursorText"]}`;
//           gsap.to(`#${cursorInner.current.id}`, {
//             scale: 1,
//             opacity: 1,
//             duration: textAnimationDuration,
//             ease: textAnimationEase,
//           });
//         }
//       });
//     });
//     textElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursorInner.current) {
//           cursorInner.current.textContent = "";
//           gsap.to(`#${cursorInner.current.id}`, {
//             scale: 0,
//             opacity: 0,
//             duration: textAnimationDuration,
//             ease: textAnimationEase,
//           });
//         }
//       });
//     });

//     colorElements.forEach((el) => {
//       el.addEventListener("mouseenter", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursor.current) {
//           gsap.to(`#${cursor.current.id}`, {
//             backgroundColor: `${e.target.dataset["cursorColor"]}`,
//             duration: colorAnimationDuration,
//             ease: colorAnimationEase,
//           });
//           // if (e.target.dataset["cursorIcon"]) {
//           //   console.log(e.target.dataset["cursorIcon"]);
//           //   cursor.current.style.color = `${e.target.dataset["cursorColor"]}`;
//           // }
//         }
//       });
//     });
//     colorElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursor.current) {
//           gsap.to(`#${cursor.current.id}`, {
//             backgroundColor: `${cursorBackgrounColor}`,
//             duration: colorAnimationDuration,
//             ease: colorAnimationEase,
//           });
//         }
//       });
//     });

//     exclusionElements.forEach((el) => {
//       el.addEventListener("mouseenter", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursor.current) {
//           // @ts-ignore: Unreachable code error
//           cursor.current.style.mixBlendMode = "exclusion";
//           cursor.current.style.background = `${exclusionBackgroundColor}`;
//         }
//       });
//     });
//     exclusionElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursor.current) {
//           // @ts-ignore: Unreachable code error
//           cursor.current.style.mixBlendMode = "";
//           cursor.current.style.background = `${cursorBackgrounColor}`;
//         }
//       });
//     });

//     backgroundImageElements.forEach((el) => {
//       el.addEventListener("mouseenter", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursorInner.current) {
//           if (cursor.current) {
//             // @ts-ignore: Unreachable code error
//             if (cursor.current.style.mixBlendMode === "exclusion")
//               hasExclusionAlready = true;

//             // @ts-ignore: Unreachable code error
//             cursor.current.style.mixBlendMode = "exclusion";
//             cursor.current.style.backgroundColor = "transform";
//           }
//           gsap.to(`#${cursorInner.current.id}`, {
//             scale: 1,
//             opacity: 1,
//             background: `url("${e.target.dataset["cursorBackgroundImage"]}")`,
//             filter: "invert(1)",
//             duration: backgroundImageAnimationDuration,
//             ease: backgroundImageAnimationEase,
//           });
//         }
//       });
//     });
//     backgroundImageElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursorInner.current) {
//           if (cursor.current) {
//             if (!hasExclusionAlready) {
//               // @ts-ignore: Unreachable code error
//               cursor.current.style.mixBlendMode = "";
//               cursor.current.style.backgroundColor = `${cursorBackgrounColor}`;
//             } else {
//               cursor.current.style.backgroundColor = `${exclusionBackgroundColor}`;
//             }
//           }
//           gsap.to(`#${cursorInner.current.id}`, {
//             scale: 0,
//             opacity: 0,
//             background: ``,
//             filter: "none",
//             duration: backgroundImageAnimationDuration,
//           });
//         }
//       });
//     });

//     magneticElements.forEach((el) => {
//       el.addEventListener("mousemove", (e) => {
//         const areatarget = e.target as HTMLElement;
//         console.log(e.clientY);
//         gsap.to(areatarget, {
//           x:
//             (e.clientX -
//               (areatarget.offsetLeft - window.pageXOffset) -
//               areatarget.clientWidth / 2) *
//             magneticAnimationAmount,
//           y:
//             (e.screenY -
//               (areatarget.offsetTop + 200) -
//               areatarget.clientHeight / 2) *
//             magneticAnimationAmount,
//           duration: magneticAnimationDuration,
//           ease: magneticAnimationEase,
//         });
//       });
//     });
//     magneticElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e) => {
//         const areatarget = e.target as HTMLElement;
//         gsap.to(areatarget, {
//           x: 0,
//           y: 0,
//           duration: magneticAnimationDuration,
//           ease: magneticAnimationEase,
//         });
//       });
//     });

//     stickElements.forEach((el) => {
//       el.addEventListener("mouseenter", () => (stickStatus = true));
//     });
//     stickElements.forEach((el) => {
//       el.addEventListener("mouseleave", () => (stickStatus = false));
//     });

//     iconElements.forEach((el) => {
//       el.addEventListener("mouseenter", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursorInner.current) {
//           setIconName(e.target.dataset["cursorIcon"] as IconName);
//           setIconColor(
//             e.target.dataset["cursorIconColor"] as string,
//           );
//           gsap.to(`#${cursorInner.current.id}`, {
//             scale: 1,
//             opacity: 1,
//             duration: textAnimationDuration,
//             ease: textAnimationEase,
//           });
//         }
//       });
//     });

//     iconElements.forEach((el) => {
//       el.addEventListener("mouseleave", (e: MouseEvent) => {
//         if (e.target instanceof HTMLElement && cursorInner.current) {
//           gsap.to(`#${cursorInner.current.id}`, {
//             scale: 0,
//             opacity: 0,
//             duration: textAnimationDuration,
//             ease: textAnimationEase,
//           });
//         }
//       });
//     });

//     return () => {
//       window.removeEventListener("mousemove", setFromEvent);
//       document.body.removeEventListener("mouseenter", () => {});
//       document.body.removeEventListener("mouseleave", () => {});

//       sizeElements.forEach((el) => {
//         el.removeEventListener("mouseenter", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });

//       textElements.forEach((el) => {
//         el.removeEventListener("mouseenter", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });

//       colorElements.forEach((el) => {
//         el.removeEventListener("mouseenter", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });

//       exclusionElements.forEach((el) => {
//         el.removeEventListener("mouseenter", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });

//       backgroundImageElements.forEach((el) => {
//         el.removeEventListener("mouseenter", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });

//       magneticElements.forEach((el) => {
//         el.removeEventListener("mousemove", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });

//       stickElements.forEach((el) => {
//         el.removeEventListener("mouseenter", () => {});
//         el.removeEventListener("mouseleave", () => {});
//       });
//     };
//   });

//   useTicker(loop);

//   return (
//     <div
//       ref={cursor}
//       id={"c-cursor"}
//       className="c-cursor"
//       style={{
//         width: cursorSize,
//         height: cursorSize,
//         background: cursorBackgrounColor,
//       }}
//     >
//       <div
//         style={{ color: cursorInnerColor }}
//         ref={cursorInner}
//         id={"c-cursorInner"}
//         className="c-cursor__inner"
//       >
//         {iconName && (
//           <DynamicIcon
//             name={iconName}
//             size={cursorSize * 1.5}
//             stroke={iconColor ? iconColor : cursorInnerColor}
//             className="c-cursor__inner-icon z-[9999]"
//           />
//         )}
//       </div>
//     </div>
//   );
// };


//  0980394702983470298374092873409827340982734098273094872039847209874029837409287409827340928740982734 ====================
"use client";

import React, { FC, useCallback, useEffect, useLayoutEffect, useRef } from "react";
// import './cursor.scss';

import { gsap, Expo, Power4 } from "gsap";
import dynamicIconImports from "lucide-react/dynamicIconImports";
import { DynamicIcon } from "lucide-react/dynamic";

type IconName = keyof typeof dynamicIconImports;

interface Pos {
  x?: number;
  y?: number;
}

interface Vel {
  x?: number;
  y?: number;
}

// Removed RealMousePos interface

type Diff = number | undefined; // Keep Diff type if used elsewhere, otherwise remove

// Removed getScale function (replaced by new logic)
// Removed getAngle function (replaced by new logic)
// Removed getDistanceOfRealCursorInRelationToMouseFollowerCenter function

const EMPTY = {};
function useInstance(value = {}) {
  const ref = useRef(EMPTY);
  if (ref.current === EMPTY) {
    ref.current = typeof value === "function" ? value() : value;
  }
  return ref.current;
}

function useTicker(callback: () => void, paused?: boolean) {
  useLayoutEffect(() => {
    if (!paused && callback) {
      gsap.ticker.add(callback);
    }
    return () => {
      gsap.ticker.remove(callback);
    };
  }, [callback, paused]);
}

interface CursorProps {
  isGelly?: boolean; // Keep this to enable/disable the effect easily
  animationDuration?: number;
  animationEase?: string | gsap.EaseFunction | undefined;
  gellyAnimationAmount?: number; // This will act as the main 'skewing' factor intensity
  // gellyAnimationDuration?: number; // Unused
  skewingDelta?: number; // <-- New prop from library logic
  skewingDeltaMax?: number; // <-- New prop from library logic
  stickAnimationAmount?: number; // Keep for stick position calculation
  stickAnimationDuration?: number; // Keep for stick position calculation
  stickAnimationEase?: string | gsap.EaseFunction | undefined; // Keep for stick position calculation
  // stickSkewAmount?: number; // Removed
  // stickMaxSkew?: number; // Removed
  magneticAnimationAmount?: number;
  magneticAnimationDuration?: number;
  magneticAnimationEase?: string | gsap.EaseFunction | undefined;
  colorAnimationEase?: string | gsap.EaseFunction | undefined;
  colorAnimationDuration?: number;
  backgroundImageAnimationEase?: string | gsap.EaseFunction | undefined;
  backgroundImageAnimationDuration?: number;
  sizeAnimationEase?: string | gsap.EaseFunction | undefined;
  sizeAnimationDuration?: number;
  textAnimationEase?: string | gsap.EaseFunction | undefined;
  textAnimationDuration?: number;
  cursorSize?: number;
  cursorBackgrounColor?: string;
  exclusionBackgroundColor?: string;
  cursorInnerColor?: string;
}

export const Cursor: FC<CursorProps> = ({
  isGelly = true, // Default to true to enable effect
  animationDuration = 0.55, // Adjusted default based on library
  animationEase = Expo.easeOut, // Keep or adjust
  gellyAnimationAmount = 1, // Default factor (library used separate factors per state)
  skewingDelta = 0.001, // <-- Default from library
  skewingDeltaMax = 0.15, // <-- Default from library
  stickAnimationAmount = 0.15, // Adjusted default based on library stickDelta
  stickAnimationDuration = 0.7, // Keep or adjust
  stickAnimationEase = Power4.easeOut, // Keep or adjust
  magneticAnimationAmount = 0.2,
  magneticAnimationDuration = 0.7,
  magneticAnimationEase = Power4.easeOut,
  colorAnimationEase = Power4.easeOut,
  colorAnimationDuration = 0.2,
  backgroundImageAnimationEase = undefined,
  backgroundImageAnimationDuration = 0,
  sizeAnimationEase = Expo.easeOut,
  sizeAnimationDuration = 0.5,
  textAnimationEase = Expo.easeOut,
  textAnimationDuration = 1,
  cursorSize = 48,
  cursorBackgrounColor = "#000",
  exclusionBackgroundColor = "#fff",
  cursorInnerColor = "#fff",
}) => {
  const [iconName, setIconName] = React.useState<IconName | null>(null);
  const [iconColor, setIconColor] = React.useState<string | null>(null);
  const cursor = useRef<HTMLDivElement | null>(null);
  const cursorInner = useRef<HTMLDivElement | null>(null);
  const stickStatus = useRef(false); // Keep for stick position logic
  const stickPos = useRef<{ x: number; y: number } | null>(null); // Store stick target position

  const pos: Pos = useInstance(() => ({ x: 0, y: 0 }));
  const vel: Vel = useInstance(() => ({ x: 0, y: 0 }));
  const set: any = useInstance();


  useLayoutEffect(() => {
    // Initialize setters only once
    pos.x = -window.innerWidth;
    pos.y = -window.innerHeight;
    if (cursor.current) {
        set.x = gsap.quickSetter(cursor.current, "x", "px");
        set.y = gsap.quickSetter(cursor.current, "y", "px");
        set.rotation = gsap.quickSetter(cursor.current, "rotation", "deg"); // Renamed from 'r'
        set.scaleX = gsap.quickSetter(cursor.current, "scaleX"); // Renamed from 'sx'
        set.scaleY = gsap.quickSetter(cursor.current, "scaleY"); // Renamed from 'sy'
        set.wc = gsap.quickSetter(cursor.current, 'willChange'); // Add willChange setter

        if (cursorInner.current) {
            set.inner = { // Group inner setters like library
                rotation: gsap.quickSetter(cursorInner.current, "rotate", "deg") // Renamed from 'rt'
            };
        }
    }
    // No dependencies needed if setters are based on refs that don't change
  }, []); // Empty dependency array

  const loop = useCallback(() => {
    // Ensure setters are initialized and velocity exists
    if (!set.x || vel.x === undefined || vel.y === undefined) return;

    // Apply position updates using the animated position
    set.x(pos.x);
    set.y(pos.y);

    // Check if velocity is zero (or very close to it)
    const isMoving = Math.abs(vel.x) > 0.1 || Math.abs(vel.y) > 0.1; // Add a small threshold

    if (isGelly && gellyAnimationAmount > 0) {
        set.wc('transform');

        const distance = Math.sqrt(Math.pow(vel.x, 2) + Math.pow(vel.y, 2));
        const scale = Math.min(distance * skewingDelta, skewingDeltaMax) * gellyAnimationAmount; // Use gellyAnimationAmount as factor
        const angle = Math.atan2(vel.y, vel.x) * 180 / Math.PI;

        set.rotation(angle);
        set.scaleX(1 + scale);
        set.scaleY(1 - scale);
        if (set.inner) {
            set.inner.rotation(-angle);
        }
    } else {
        set.wc('auto');
        set.rotation(0);
        set.scaleX(1);
        set.scaleY(1);
        if (set.inner) {
            set.inner.rotation(0);
        }
    }

  }, [isGelly, gellyAnimationAmount, skewingDelta, skewingDeltaMax, pos, vel, set]); // Include all dependencies used

  useLayoutEffect(() => {
    const sizeElements = document.querySelectorAll(
      "[data-cursor-size]",
    ) as unknown as NodeListOf<HTMLElement>;
    const textElements = document.querySelectorAll(
      "[data-cursor-text]",
    ) as unknown as NodeListOf<HTMLElement>;
    const colorElements = document.querySelectorAll(
      "[data-cursor-color]",
    ) as unknown as NodeListOf<HTMLElement>;
    const backgroundImageElements = document.querySelectorAll(
      "[data-cursor-background-image]",
    ) as unknown as NodeListOf<HTMLElement>;
    const magneticElements = document.querySelectorAll(
      "[data-cursor-magnetic]",
    ) as unknown as NodeListOf<HTMLElement>;
    const stickElements = document.querySelectorAll(
      "[data-cursor-stick]",
    ) as unknown as NodeListOf<HTMLElement>;
    const exclusionElements = document.querySelectorAll(
      "[data-cursor-exclusion]",
    ) as unknown as NodeListOf<HTMLElement>;
    const iconElements = document.querySelectorAll(
      "[data-cursor-icon]",
    ) as unknown as NodeListOf<HTMLElement>;


    let hasExclusionAlready = false;
    let visibleTimeout: ReturnType<typeof setTimeout>; // For show/hide delay

    // --- Event Handlers ---
    const handleMouseMove = (e: MouseEvent) => {
        // Update target position for GSAP animation
        const targetX = stickPos.current ? stickPos.current.x - ((stickPos.current.x - e.clientX) * stickAnimationAmount) : e.clientX;
        const targetY = stickPos.current ? stickPos.current.y - ((stickPos.current.y - e.clientY) * stickAnimationAmount) : e.clientY;

        gsap.to(pos, {
            x: targetX,
            y: targetY,
            overwrite: true, // Overwrite previous animation like library
            ease: stickStatus.current ? stickAnimationEase : animationEase, // Use different ease for stick
            // duration: isVisible ? (stickStatus.current ? stickAnimationDuration : animationDuration) : 0, // Use different duration for stick
            onUpdate: () => {
                // Update velocity based on difference between REAL mouse and animated position
                if (pos.x !== undefined && pos.y !== undefined) {
                    vel.x = e.clientX - pos.x;
                    vel.y = e.clientY - pos.y;
                }
            },
        });
    };

    const handleMouseEnter = () => {
        clearTimeout(visibleTimeout);
        // Add a short delay like library's showTimeout (optional, set to 0 if not needed)
        visibleTimeout = setTimeout(() => {
            if (cursor.current) {
                gsap.to(cursor.current, { opacity: 1, duration: 0.3 }); // Faster fade-in
                loop(); // Render once immediately when shown
            }
        }, 0); // Library default is 0
    };

    const handleMouseLeave = (e: MouseEvent) => {
        // Check if leaving the container (document body in this case)
        if (!e.relatedTarget && cursor.current) {
            clearTimeout(visibleTimeout);
            gsap.to(cursor.current, { opacity: 0, duration: 0.3 }); // Library default hideTimeout is 300ms
            visibleTimeout = setTimeout(() => {
                // Optionally reset position when hidden
                // pos.x = -window.innerWidth;
                // pos.y = -window.innerHeight;
            }, 300);
        }
    };

    const handleMouseOver = (e: MouseEvent) => {
        let target = e.target as HTMLElement | null;
        while (target && target !== document.body) { // Assuming body is container
            if (e.relatedTarget instanceof Node && target.contains(e.relatedTarget)) break;

            // --- Handle Data Attributes ---
            const dataset = target.dataset;
            const cursorState = dataset['cursor']; // Example: data-cursor="-pointer"
            const cursorText = dataset['cursorText'];
            const cursorIcon = dataset['cursorIcon'];
            const cursorIconColor = dataset['cursorIconColor'];
            const cursorSizeAttr = dataset['cursorSize'];
            const cursorColor = dataset['cursorColor'];
            const cursorBgImage = dataset['cursorBackgroundImage'];
            const cursorMagnetic = dataset['cursorMagnetic']; // Check if element itself is magnetic
            const cursorStickTargetSelector = dataset['cursorStick']; // Selector for stick target
            const cursorExclusion = dataset['cursorExclusion']; // Check for exclusion trigger

            // State Changes (add/remove classes)
            if (cursorState && cursor.current) {
                cursor.current.classList.add(...cursorState.split(' '));
            }
            // Text
            if (cursorText && cursorInner.current) {
                cursorInner.current.textContent = cursorText;
                gsap.to(cursorInner.current, { scale: 1, opacity: 1, duration: textAnimationDuration, ease: textAnimationEase });
            }
            // Icon
            if (cursorIcon && cursorInner.current) {
                setIconName(cursorIcon as IconName);
                setIconColor(cursorIconColor || cursorInnerColor);
                gsap.to(cursorInner.current, { scale: 1, opacity: 1, duration: textAnimationDuration, ease: textAnimationEase });
            }
            // Size
            if (cursorSizeAttr && cursor.current) {
                gsap.to(cursor.current, { width: cursorSizeAttr, height: cursorSizeAttr, duration: sizeAnimationDuration, ease: sizeAnimationEase });
            }
            // Color
            if (cursorColor && cursor.current) {
                gsap.to(cursor.current, { backgroundColor: cursorColor, duration: colorAnimationDuration, ease: colorAnimationEase });
            }
            // Background Image
            if (cursorBgImage && cursorInner.current && cursor.current) {
                hasExclusionAlready = cursor.current.style.mixBlendMode === "exclusion";
                cursor.current.style.mixBlendMode = "exclusion";
                cursor.current.style.backgroundColor = "transparent";
                gsap.to(cursorInner.current, { scale: 1, opacity: 1, background: `url("${cursorBgImage}") center center / cover`, duration: backgroundImageAnimationDuration, ease: backgroundImageAnimationEase });
            }
            // Exclusion
            if (cursorExclusion !== undefined && cursor.current) {
                cursor.current.style.mixBlendMode = "exclusion";
                cursor.current.style.backgroundColor = exclusionBackgroundColor; // Use exclusion color
            }
            // Stick
            if (cursorStickTargetSelector !== undefined) {
                let stickTargetElement: HTMLElement | null = null;
                if (cursorStickTargetSelector) {
                    // Try finding target relative to the hovered element first
                    stickTargetElement = target.querySelector(cursorStickTargetSelector);
                    // Fallback: global query
                    if (!stickTargetElement) {
                        stickTargetElement = document.querySelector(cursorStickTargetSelector);
                    }
                } else {
                    // If data-cursor-stick has no value, stick to the element itself
                    stickTargetElement = target;
                }

                if (stickTargetElement) {
                    const rect = stickTargetElement.getBoundingClientRect();
                    stickPos.current = {
                        y: rect.top + (rect.height / 2),
                        x: rect.left + (rect.width / 2),
                    };
                    stickStatus.current = true;
                }
            }

            target = target.parentElement; // Move up the DOM tree
        }
    };

    const handleMouseOut = (e: MouseEvent) => {
         let target = e.target as HTMLElement | null;
         while (target && target !== document.body) {
            if (e.relatedTarget instanceof Node && target.contains(e.relatedTarget)) break;

            // --- Handle Data Attributes on Leave ---
            const dataset = target.dataset;
            const cursorState = dataset['cursor'];
            const cursorText = dataset['cursorText'];
            const cursorIcon = dataset['cursorIcon'];
            const cursorSizeAttr = dataset['cursorSize'];
            const cursorColor = dataset['cursorColor'];
            const cursorBgImage = dataset['cursorBackgroundImage'];
            const cursorStickTargetSelector = dataset['cursorStick'];
            const cursorExclusion = dataset['cursorExclusion'];

            // State Changes
            if (cursorState && cursor.current) {
                cursor.current.classList.remove(...cursorState.split(' '));
            }
            // Text / Icon Reset
            if ((cursorText || cursorIcon) && cursorInner.current) {
                // Don't clear textContent immediately if icon was set
                if (cursorText && !cursorIcon) cursorInner.current.textContent = "";
                gsap.to(cursorInner.current, { scale: 0, opacity: 0, duration: textAnimationDuration, ease: textAnimationEase, onComplete: () => {
                    // Clear icon name only after fade out if needed
                    // if(cursorIcon) setIconName(null);
                }});
            }
             // Size Reset
            if (cursorSizeAttr && cursor.current) {
                gsap.to(cursor.current, { width: cursorSize, height: cursorSize, duration: sizeAnimationDuration, ease: sizeAnimationEase });
            }
             // Color Reset
            if (cursorColor && cursor.current) {
                gsap.to(cursor.current, { backgroundColor: cursorBackgrounColor, duration: colorAnimationDuration, ease: colorAnimationEase });
            }
             // Background Image Reset
            if (cursorBgImage && cursorInner.current && cursor.current) {
                if (!hasExclusionAlready) {
                    cursor.current.style.mixBlendMode = "";
                    cursor.current.style.backgroundColor = cursorBackgrounColor;
                } else {
                    cursor.current.style.backgroundColor = exclusionBackgroundColor; // Restore exclusion bg
                }
                gsap.to(cursorInner.current, { scale: 0, opacity: 0, background: ``, duration: backgroundImageAnimationDuration, ease: backgroundImageAnimationEase });
            }
             // Exclusion Reset
            if (cursorExclusion !== undefined && cursor.current) {
                 // Only reset if not leaving into another exclusion element
                 const relatedTarget = e.relatedTarget as HTMLElement | null;
                 if (!relatedTarget || !relatedTarget.closest('[data-cursor-exclusion]')) {
                    cursor.current.style.mixBlendMode = "";
                    cursor.current.style.backgroundColor = cursorBackgrounColor;
                 }
            }
            // Stick Reset
            if (cursorStickTargetSelector !== undefined) {
                stickStatus.current = false;
                stickPos.current = null;
            }

            target = target.parentElement;
         }
    };

    // Magnetic Effect (applied directly to magnetic elements, not the cursor itself)
    const handleMagneticMove = (e: MouseEvent) => {
        const target = e.currentTarget as HTMLElement; // Use currentTarget for the element listener is attached to
        const bound = target.getBoundingClientRect();
        gsap.to(target, {
          x: (e.clientX - bound.left - target.clientWidth / 2) * magneticAnimationAmount,
          y: (e.clientY - bound.top - target.clientHeight / 2) * magneticAnimationAmount,
          duration: magneticAnimationDuration,
          ease: magneticAnimationEase,
        });
    };
    const handleMagneticLeave = (e: MouseEvent) => {
         const target = e.currentTarget as HTMLElement;
         gsap.to(target, {
          x: 0,
          y: 0,
          duration: magneticAnimationDuration,
          ease: magneticAnimationEase,
        });
    };


    // --- Attach Listeners ---
    document.body.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.body.addEventListener('mouseenter', handleMouseEnter, { passive: true });
    document.body.addEventListener('mouseleave', handleMouseLeave, { passive: true }); // Use body for leave detection

    // Use event delegation on body for hover effects if performance is concern,
    // otherwise attach directly as before. Direct attachment is simpler here.
    document.body.addEventListener('mouseover', handleMouseOver, { passive: true });
    document.body.addEventListener('mouseout', handleMouseOut, { passive: true });

    // Attach magnetic listeners directly
    magneticElements.forEach(el => {
        el.addEventListener('mousemove', handleMagneticMove, { passive: true });
        el.addEventListener('mouseleave', handleMagneticLeave, { passive: true });
    });


    // --- Cleanup ---
    return () => {
      clearTimeout(visibleTimeout);
      document.body.removeEventListener('mousemove', handleMouseMove);
      document.body.removeEventListener('mouseenter', handleMouseEnter);
      document.body.removeEventListener('mouseleave', handleMouseLeave);
      document.body.removeEventListener('mouseover', handleMouseOver);
      document.body.removeEventListener('mouseout', handleMouseOut);

      magneticElements.forEach(el => {
        el.removeEventListener('mousemove', handleMagneticMove);
        el.removeEventListener('mouseleave', handleMagneticLeave);
      });
      // Ensure GSAP animations are killed if component unmounts
      gsap.killTweensOf(pos);
      if(cursor.current) gsap.killTweensOf(cursor.current);
      if(cursorInner.current) gsap.killTweensOf(cursorInner.current);
      magneticElements.forEach(el => gsap.killTweensOf(el));
    };
  }, [ // Update dependencies
      animationDuration, animationEase, stickAnimationAmount, stickAnimationDuration, stickAnimationEase,
      sizeAnimationDuration, sizeAnimationEase, cursorSize, textAnimationDuration, textAnimationEase,
      colorAnimationDuration, colorAnimationEase, cursorBackgrounColor, exclusionBackgroundColor,
      backgroundImageAnimationDuration, backgroundImageAnimationEase, magneticAnimationAmount,
      magneticAnimationDuration, magneticAnimationEase, cursorInnerColor,
      pos, vel, loop // loop is included because its definition depends on props outside this effect
  ]);

  useTicker(loop, !cursor.current); // Pass loop to ticker

    return (
    <div
      ref={cursor}
      id={"c-cursor"}
      className="c-cursor"
      style={{
        width: cursorSize,
        height: cursorSize,
        background: cursorBackgrounColor,
      }}
    >
      <div
        style={{ color: cursorInnerColor }}
        ref={cursorInner}
        id={"c-cursorInner"}
        className="c-cursor__inner"
      >
        {iconName && (
          <DynamicIcon
            name={iconName}
            size={cursorSize * 1.5}
            stroke={iconColor ? iconColor : cursorInnerColor}
            className="c-cursor__inner-icon z-[9999]"
          />
        )}
      </div>
    </div>
  );
};

// ========================================================== GOOD/BAD

// "use client";
// import React, { FC, useCallback, useLayoutEffect, useRef } from "react";
// // import './cursor.scss'; // Assuming you might have styles

// import { gsap, Expo, Power4 } from "gsap";
// import dynamicIconImports from "lucide-react/dynamicIconImports";
// import { DynamicIcon } from "lucide-react/dynamic";

// type IconName = keyof typeof dynamicIconImports;

// interface Pos {
//   x?: number;
//   y?: number;
// }

// interface Vel {
//   x?: number;
//   y?: number;
// }

// // Helper function to create a ref that initializes only once
// const EMPTY = {};
// function useInstance(value = {}) {
//   const ref = useRef(EMPTY);
//   if (ref.current === EMPTY) {
//     ref.current = typeof value === "function" ? value() : value;
//   }
//   return ref.current;
// }

// // Custom hook to run a callback on GSAP's ticker
// function useTicker(callback: () => void, paused?: boolean) {
//   useLayoutEffect(() => {
//     if (!paused && callback) {
//       gsap.ticker.add(callback);
//     }
//     return () => {
//       gsap.ticker.remove(callback);
//     };
//   }, [callback, paused]);
// }

// interface CursorProps {
//   isGelly?: boolean;
//   animationDuration?: number;
//   animationEase?: string | gsap.EaseFunction | undefined;
//   gellyAnimationAmount?: number;
//   skewingDelta?: number; // Added from the newer logic
//   skewingDeltaMax?: number; // Added from the newer logic
//   stickAnimationAmount?: number;
//   stickAnimationDuration?: number;
//   stickAnimationEase?: string | gsap.EaseFunction | undefined;
//   magneticAnimationAmount?: number;
//   magneticAnimationDuration?: number;
//   magneticAnimationEase?: string | gsap.EaseFunction | undefined;
//   colorAnimationEase?: string | gsap.EaseFunction | undefined;
//   colorAnimationDuration?: number;
//   backgroundImageAnimationEase?: string | gsap.EaseFunction | undefined;
//   backgroundImageAnimationDuration?: number;
//   sizeAnimationEase?: string | gsap.EaseFunction | undefined;
//   sizeAnimationDuration?: number;
//   textAnimationEase?: string | gsap.EaseFunction | undefined;
//   textAnimationDuration?: number;
//   cursorSize?: number;
//   cursorBackgrounColor?: string;
//   exclusionBackgroundColor?: string;
//   cursorInnerColor?: string;
// }

// export const Cursor: FC<CursorProps> = ({
//   isGelly = true, // Keep gelly effect enabled by default
//   animationDuration = 1.25,
//   animationEase = Expo.easeOut,
//   gellyAnimationAmount = 1.0, // Adjusted default, can be tuned
//   skewingDelta = 0.001, // Default from newer logic
//   skewingDeltaMax = 0.15, // Default from newer logic
//   stickAnimationAmount = 0.15, // Adjusted default based on newer logic
//   stickAnimationDuration = 0.7,
//   stickAnimationEase = Power4.easeOut,
//   magneticAnimationAmount = 0.2,
//   magneticAnimationDuration = 0.7,
//   magneticAnimationEase = Power4.easeOut,
//   colorAnimationEase = Power4.easeOut,
//   colorAnimationDuration = 0.2,
//   backgroundImageAnimationEase = undefined,
//   backgroundImageAnimationDuration = 0.2, // Give a slight duration
//   sizeAnimationEase = Expo.easeOut,
//   sizeAnimationDuration = 0.5,
//   textAnimationEase = Expo.easeOut,
//   textAnimationDuration = 0.4, // Slightly faster text/icon fade
//   cursorSize = 48,
//   cursorBackgrounColor = "#000",
//   exclusionBackgroundColor = "#fff",
//   cursorInnerColor = "#fff",
// }) => {
//   const [iconName, setIconName] = React.useState<IconName | null>(null);
//   const [iconColor, setIconColor] = React.useState<string | null>(null);
//   const cursor = useRef<HTMLDivElement | null>(null);
//   const cursorInner = useRef<HTMLDivElement | null>(null);

//   // Use refs for position and velocity to avoid re-renders on change
//   const pos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
//   const vel = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
//   const set: any = useInstance(); // Store GSAP setters

//   // Setup GSAP quickSetters for performance
//   useLayoutEffect(() => {
//     // Initialize position off-screen
//     pos.current = { x: -window.innerWidth, y: -window.innerHeight };

//     if (cursor.current) {
//       set.x = gsap.quickSetter(cursor.current, "x", "px");
//       set.y = gsap.quickSetter(cursor.current, "y", "px");
//       set.rotation = gsap.quickSetter(cursor.current, "rotation", "deg");
//       set.scaleX = gsap.quickSetter(cursor.current, "scaleX");
//       set.scaleY = gsap.quickSetter(cursor.current, "scaleY");
//       set.wc = gsap.quickSetter(cursor.current, 'willChange'); // will-change setter

//       if (cursorInner.current) {
//         set.inner = {
//           rotation: gsap.quickSetter(cursorInner.current, "rotate", "deg")
//         };
//       }
//     }
//     // No dependencies needed, setters depend on refs which don't change
//   }, []);

//   // The main animation loop, runs on GSAP ticker
//   const loop = useCallback(() => {
//     // Ensure setters are initialized and velocity exists
//     if (!set.x || vel.current.x === undefined || vel.current.y === undefined) return;

//     // Apply position updates using the animated position ref
//     set.x(pos.current.x);
//     set.y(pos.current.y);

//     // Gelly/Skewing effect logic integrated from the newer code
//     if (isGelly && gellyAnimationAmount > 0) {
//         set.wc('transform'); // Optimize rendering

//         const distance = Math.sqrt(Math.pow(vel.current.x, 2) + Math.pow(vel.current.y, 2));
//         // Calculate scale based on velocity, delta, max, and amount factor
//         const scale = Math.min(distance * skewingDelta, skewingDeltaMax) * gellyAnimationAmount;
//         // Calculate angle based on velocity
//         const angle = Math.atan2(vel.current.y, vel.current.x) * 180 / Math.PI;

//         // Apply transformations
//         set.rotation(angle);
//         set.scaleX(1 + scale);
//         set.scaleY(1 - scale);
//         // Counter-rotate inner element if it exists
//         if (set.inner) {
//             set.inner.rotation(-angle);
//         }
//     } else {
//         // Reset transformations if gelly effect is off or velocity is near zero
//         set.wc('auto');
//         set.rotation(0);
//         set.scaleX(1);
//         set.scaleY(1);
//         if (set.inner) {
//             set.inner.rotation(0);
//         }
//     }
//   // Dependencies for the loop: Include all external values used
//   }, [isGelly, gellyAnimationAmount, skewingDelta, skewingDeltaMax, set]); // pos and vel are refs, set is stable

//   // Effect for handling mouse events and interactions
//   useLayoutEffect(() => {
//     const sizeElements = document.querySelectorAll("[data-cursor-size]") as NodeListOf<HTMLElement>;
//     const textElements = document.querySelectorAll("[data-cursor-text]") as NodeListOf<HTMLElement>;
//     const colorElements = document.querySelectorAll("[data-cursor-color]") as NodeListOf<HTMLElement>;
//     const backgroundImageElements = document.querySelectorAll("[data-cursor-background-image]") as NodeListOf<HTMLElement>;
//     const magneticElements = document.querySelectorAll("[data-cursor-magnetic]") as NodeListOf<HTMLElement>;
//     const stickElements = document.querySelectorAll("[data-cursor-stick]") as NodeListOf<HTMLElement>;
//     const exclusionElements = document.querySelectorAll("[data-cursor-exclusion]") as NodeListOf<HTMLElement>;
//     const iconElements = document.querySelectorAll("[data-cursor-icon]") as NodeListOf<HTMLElement>;

//     let stickStatus = false; // Is the cursor currently sticking?
//     let stickTargetPos = { x: 0, y: 0 }; // Target position when sticking
//     let hasExclusionAlready = false; // Track if exclusion was active before background image hover
//     let isVisible = false; // Track cursor visibility
//     let visibleTimeout: ReturnType<typeof setTimeout>; // Timeout for hide delay

//     // Function to update cursor position based on mouse event
//     const setFromEvent = (e: MouseEvent) => {
//       let targetX = e.clientX;
//       let targetY = e.clientY;
//       let duration = animationDuration;
//       let ease = animationEase;

//       // Adjust target position and animation if sticking
//       if (stickStatus) {
//         targetY = stickTargetPos.y - (stickTargetPos.y - e.clientY) * stickAnimationAmount;
//         targetX = stickTargetPos.x - (stickTargetPos.x - e.clientX) * stickAnimationAmount;
//         duration = stickAnimationDuration;
//         ease = stickAnimationEase;
//       }

//       // Animate the position ref using GSAP quickTo for performance
//       gsap.to(pos.current, {
//         x: targetX,
//         y: targetY,
//         overwrite: true, // Important to prevent conflicting animations
//         ease: ease,
//         // duration: isVisible ? duration : 0, // Animate only if visible
//         onUpdate: () => {
//           // Update velocity ref based on the difference between
//           // the actual mouse position (e.clientX/Y) and the animated position (pos.current.x/y)
//           vel.current.x = e.clientX - pos.current.x;
//           vel.current.y = e.clientY - pos.current.y;
//         },
//       });

//       // Call loop manually ONLY if not using useTicker or if needing immediate update
//       loop(); // Generally not needed if useTicker is active
//     };

//     // --- Global Mouse Event Listeners ---
//     const handleMouseMove = (e: MouseEvent) => {
//       setFromEvent(e);
//     };

//     const handleMouseEnterBody = () => {
//         clearTimeout(visibleTimeout);
//         if (!isVisible && cursor.current) {
//             isVisible = true;
//             gsap.to(cursor.current, {
//                 opacity: 1,
//                 duration: 0.3, // Faster fade-in
//                 ease: "power2.out", // Smoother ease
//             });
//             // Ensure the loop runs at least once when cursor becomes visible
//              if (gsap.ticker.lagSmoothing()) { // Check if ticker is active
//                  loop();
//              }
//         }
//     };

//     const handleMouseLeaveBody = (e: MouseEvent) => {
//         // Only hide if the mouse truly left the body/window
//         if (!e.relatedTarget && cursor.current) {
//             clearTimeout(visibleTimeout);
//             isVisible = false;
//             gsap.to(cursor.current, {
//                 opacity: 0,
//                 duration: 0.3, // Fade-out duration
//                 ease: "power2.in", // Smoother ease
//             });
//             // Optional: Add a delay before potentially resetting position off-screen
//             // visibleTimeout = setTimeout(() => {
//             //     pos.current = { x: -window.innerWidth, y: -window.innerHeight };
//             // }, 300);
//         }
//     };

//     // Add global listeners
//     window.addEventListener("mousemove", handleMouseMove, { passive: true });
//     document.body.addEventListener("mouseenter", handleMouseEnterBody, { passive: true });
//     document.body.addEventListener("mouseleave", handleMouseLeaveBody, { passive: true });


//     // --- Interaction Event Listeners (Hover Effects) ---

//     // Helper for Enter events
//     const addEnterListener = (elements: NodeListOf<HTMLElement>, handler: (e: MouseEvent) => void) => {
//       elements.forEach((el) => el.addEventListener("mouseenter", handler));
//     };

//     // Helper for Leave events
//     const addLeaveListener = (elements: NodeListOf<HTMLElement>, handler: (e: MouseEvent) => void) => {
//       elements.forEach((el) => el.addEventListener("mouseleave", handler));
//     };

//     // Size Change
//     addEnterListener(sizeElements, (e) => {
//       if (e.target instanceof HTMLElement && cursor.current) {
//         gsap.to(cursor.current, {
//           width: e.target.dataset["cursorSize"],
//           height: e.target.dataset["cursorSize"],
//           duration: sizeAnimationDuration,
//           ease: sizeAnimationEase,
//         });
//       }
//     });
//     addLeaveListener(sizeElements, () => {
//       if (cursor.current) {
//         gsap.to(cursor.current, {
//           width: cursorSize,
//           height: cursorSize,
//           duration: sizeAnimationDuration,
//           ease: sizeAnimationEase,
//         });
//       }
//     });

//     // Text Change
//     addEnterListener(textElements, (e) => {
//       if (e.target instanceof HTMLElement && cursorInner.current) {
//         cursorInner.current.textContent = e.target.dataset["cursorText"] || "";
//         setIconName(null); // Clear icon when text appears
//         gsap.to(cursorInner.current, {
//           scale: 1,
//           opacity: 1,
//           duration: textAnimationDuration,
//           ease: textAnimationEase,
//         });
//       }
//     });
//     addLeaveListener(textElements, () => {
//       if (cursorInner.current) {
//         gsap.to(cursorInner.current, {
//           scale: 0,
//           opacity: 0,
//           duration: textAnimationDuration,
//           ease: textAnimationEase,
//           onComplete: () => {
//             if (cursorInner.current) cursorInner.current.textContent = "";
//           }
//         });
//       }
//     });

//     // Color Change
//     addEnterListener(colorElements, (e) => {
//       if (e.target instanceof HTMLElement && cursor.current) {
//         gsap.to(cursor.current, {
//           backgroundColor: e.target.dataset["cursorColor"],
//           duration: colorAnimationDuration,
//           ease: colorAnimationEase,
//         });
//       }
//     });
//     addLeaveListener(colorElements, () => {
//       if (cursor.current && !cursor.current.style.mixBlendMode) { // Don't revert if in exclusion/bg mode
//         gsap.to(cursor.current, {
//           backgroundColor: cursorBackgrounColor,
//           duration: colorAnimationDuration,
//           ease: colorAnimationEase,
//         });
//       }
//     });

//     // Exclusion Mode
//     addEnterListener(exclusionElements, () => {
//       if (cursor.current) {
//         cursor.current.style.mixBlendMode = "exclusion";
//         cursor.current.style.backgroundColor = exclusionBackgroundColor;
//       }
//     });
//     addLeaveListener(exclusionElements, (e) => {
//         // Only reset if not leaving into another exclusion element or a background-image element
//         const relatedTarget = e.relatedTarget as HTMLElement | null;
//         if (cursor.current && (!relatedTarget || (!relatedTarget.closest('[data-cursor-exclusion]') && !relatedTarget.closest('[data-cursor-background-image]')))) {
//             cursor.current.style.mixBlendMode = "";
//             cursor.current.style.backgroundColor = cursorBackgrounColor;
//         }
//     });


//     // Background Image
//     addEnterListener(backgroundImageElements, (e) => {
//       if (e.target instanceof HTMLElement && cursorInner.current && cursor.current) {
//         hasExclusionAlready = cursor.current.style.mixBlendMode === "exclusion";
//         cursor.current.style.mixBlendMode = "exclusion";
//         cursor.current.style.backgroundColor = "transparent"; // Make outer transparent
//         setIconName(null); // Clear text/icon
//         if(cursorInner.current) cursorInner.current.textContent = "";

//         gsap.to(cursorInner.current, {
//           scale: 1,
//           opacity: 1,
//           background: `url("${e.target.dataset["cursorBackgroundImage"]}") center center / cover`,
//           // filter: "invert(1)", // Optional: only if needed with exclusion
//           duration: backgroundImageAnimationDuration,
//           ease: backgroundImageAnimationEase,
//         });
//       }
//     });
//     addLeaveListener(backgroundImageElements, () => {
//       if (cursorInner.current && cursor.current) {
//         if (!hasExclusionAlready) {
//           cursor.current.style.mixBlendMode = "";
//           cursor.current.style.backgroundColor = cursorBackgrounColor;
//         } else {
//           // If it was already exclusion, revert to exclusion background color
//           cursor.current.style.backgroundColor = exclusionBackgroundColor;
//         }
//         gsap.to(cursorInner.current, {
//           scale: 0,
//           opacity: 0,
//           duration: backgroundImageAnimationDuration,
//           ease: backgroundImageAnimationEase,
//           onComplete: () => {
//              if (cursorInner.current) cursorInner.current.style.background = "";
//              // if (cursorInner.current) cursorInner.current.style.filter = "none";
//           }
//         });
//       }
//     });

//     // Magnetic Effect (applied to the target element, not the cursor)
//     const handleMagneticMove = (e: MouseEvent) => {
//         const target = e.currentTarget as HTMLElement;
//         const rect = target.getBoundingClientRect();
//         gsap.to(target, {
//           x: (e.clientX - rect.left - target.clientWidth / 2) * magneticAnimationAmount,
//           y: (e.clientY - rect.top - target.clientHeight / 2) * magneticAnimationAmount,
//           duration: magneticAnimationDuration,
//           ease: magneticAnimationEase,
//         });
//     };
//     const handleMagneticLeave = (e: MouseEvent) => {
//          const target = e.currentTarget as HTMLElement;
//          gsap.to(target, {
//           x: 0,
//           y: 0,
//           duration: magneticAnimationDuration,
//           ease: magneticAnimationEase,
//         });
//     };
//     magneticElements.forEach(el => {
//         el.addEventListener('mousemove', handleMagneticMove, { passive: true });
//         el.addEventListener('mouseleave', handleMagneticLeave, { passive: true });
//     });


//     // Stick Effect
//     addEnterListener(stickElements, (e) => {
//         if (e.target instanceof HTMLElement) {
//             const stickTargetSelector = e.target.dataset["cursorStick"];
//             let stickTargetElement: HTMLElement | null = null;

//             if (stickTargetSelector) {
//                 // Try finding target relative to the hovered element first
//                 stickTargetElement = e.target.querySelector(stickTargetSelector);
//                 // Fallback: global query
//                 if (!stickTargetElement) {
//                     stickTargetElement = document.querySelector(stickTargetSelector);
//                 }
//             } else {
//                 // If data-cursor-stick has no value, stick to the element itself
//                 stickTargetElement = e.target;
//             }

//             if (stickTargetElement) {
//                 const rect = stickTargetElement.getBoundingClientRect();
//                 stickTargetPos = {
//                     y: rect.top + rect.height / 2,
//                     x: rect.left + rect.width / 2,
//                 };
//                 stickStatus = true;
//             }
//         }
//     });
//     addLeaveListener(stickElements, () => {
//         stickStatus = false;
//     });

//     // Icon Change
//     addEnterListener(iconElements, (e) => {
//       if (e.target instanceof HTMLElement && cursorInner.current) {
//         setIconName(e.target.dataset["cursorIcon"] as IconName);
//         setIconColor(e.target.dataset["cursorIconColor"] || cursorInnerColor);
//         if(cursorInner.current) cursorInner.current.textContent = ""; // Clear text when icon appears
//         gsap.to(cursorInner.current, {
//           scale: 1,
//           opacity: 1,
//           duration: textAnimationDuration,
//           ease: textAnimationEase,
//         });
//       }
//     });
//     addLeaveListener(iconElements, () => {
//       if (cursorInner.current) {
//         gsap.to(cursorInner.current, {
//           scale: 0,
//           opacity: 0,
//           duration: textAnimationDuration,
//           ease: textAnimationEase,
//           onComplete: () => {
//              setIconName(null); // Clear icon name after fade out
//           }
//         });
//       }
//     });

//     // --- Cleanup ---
//     return () => {
//       // Remove global listeners
//       window.removeEventListener("mousemove", handleMouseMove);
//       document.body.removeEventListener("mouseenter", handleMouseEnterBody);
//       document.body.removeEventListener("mouseleave", handleMouseLeaveBody);

//       // Remove interaction listeners (important to prevent memory leaks)
//       const removeListeners = (elements: NodeListOf<HTMLElement>) => {
//           // Note: Removing specific listeners requires storing the handler function reference.
//           // For simplicity here, we assume the component unmounts entirely.
//           // If dynamically adding/removing elements with these attributes,
//           // a more robust cleanup (like storing handlers) is needed.
//       };
//       removeListeners(sizeElements);
//       removeListeners(textElements);
//       removeListeners(colorElements);
//       removeListeners(exclusionElements);
//       removeListeners(backgroundImageElements);
//       removeListeners(stickElements);
//       removeListeners(iconElements);

//       magneticElements.forEach(el => {
//         el.removeEventListener('mousemove', handleMagneticMove);
//         el.removeEventListener('mouseleave', handleMagneticLeave);
//       });

//       // Kill GSAP animations associated with this component instance
//       gsap.killTweensOf(pos.current);
//       if (cursor.current) gsap.killTweensOf(cursor.current);
//       if (cursorInner.current) gsap.killTweensOf(cursorInner.current);
//       magneticElements.forEach(el => gsap.killTweensOf(el));

//       // Clear any pending timeouts
//       clearTimeout(visibleTimeout);
//     };
//     // Dependencies for the effect hook: include all props and state used inside
//   }, [
//       animationDuration, animationEase, stickAnimationAmount, stickAnimationDuration, stickAnimationEase,
//       sizeAnimationDuration, sizeAnimationEase, cursorSize, textAnimationDuration, textAnimationEase,
//       colorAnimationDuration, colorAnimationEase, cursorBackgrounColor, exclusionBackgroundColor,
//       backgroundImageAnimationDuration, backgroundImageAnimationEase, magneticAnimationAmount,
//       magneticAnimationDuration, magneticAnimationEase, cursorInnerColor, loop // loop is included as it's called inside handleMouseEnterBody
//   ]);

//   // Register the loop function with GSAP's ticker
//   useTicker(loop, !cursor.current); // Only run ticker if cursor ref is available

//       return (
//     <div
//       ref={cursor}
//       id={"c-cursor"}
//       className="c-cursor"
//       style={{
//         width: cursorSize,
//         height: cursorSize,
//         background: cursorBackgrounColor,
//       }}
//     >
//       <div
//         style={{ color: cursorInnerColor }}
//         ref={cursorInner}
//         id={"c-cursorInner"}
//         className="c-cursor__inner"
//       >
//         {iconName && (
//           <DynamicIcon
//             name={iconName}
//             size={cursorSize * 1.5}
//             stroke={iconColor ? iconColor : cursorInnerColor}
//             className="c-cursor__inner-icon z-[9999]"
//           />
//         )}
//       </div>
//     </div>
//   );
// };