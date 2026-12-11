/** Seek one frame at a time, coalescing cursor updates while decoding. */
export function createVideoFrameScrubber(
  video: HTMLVideoElement,
  frameRate: number,
  frameCount: number,
) {
  let pendingFrame: number | null = null;
  let activeFrame: number | null = null;
  let displayedFrame: number | null = null;
  let animationFrame: number | null = null;
  let presentationCallback: number | null = null;
  let disposed = false;

  const schedule = () => {
    if (!disposed && pendingFrame !== null && animationFrame === null) {
      animationFrame = requestAnimationFrame(() => {
        animationFrame = null;
        flush();
      });
    }
  };

  function flush() {
    if (
      disposed ||
      pendingFrame === null ||
      activeFrame !== null ||
      presentationCallback !== null ||
      video.seeking ||
      video.readyState < 2
    ) {
      return;
    }

    const frame = pendingFrame;
    pendingFrame = null;
    if (frame === displayedFrame) return;

    activeFrame = frame;
    if (typeof video.requestVideoFrameCallback === "function") {
      presentationCallback = video.requestVideoFrameCallback(() => {
        presentationCallback = null;
        // Either event can arrive first. Advance only after both decoding
        // and presentation, without adding an extra display-frame delay.
        if (activeFrame === null) flush();
      });
    }
    // Sample inside the frame: WebM timestamps round to milliseconds, so
    // seeking to n / fps can land just before the intended frame boundary.
    video.currentTime = (frame + 0.5) / frameRate;
  }

  const onSeeked = () => {
    displayedFrame = activeFrame;
    activeFrame = null;
    if (typeof video.requestVideoFrameCallback === "function") {
      if (presentationCallback === null) flush();
    } else {
      // Older browsers need a rendering opportunity before seeking again.
      schedule();
    }
  };

  const cancel = () => {
    pendingFrame = null;
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
  };

  video.addEventListener("seeked", onSeeked);
  video.addEventListener("loadeddata", schedule);
  video.addEventListener("canplay", schedule);

  return {
    seek(frame: number) {
      if (disposed) return;
      pendingFrame =
        ((Math.round(frame) % frameCount) + frameCount) % frameCount;
      schedule();
    },
    cancel,
    dispose() {
      disposed = true;
      cancel();
      if (presentationCallback !== null) {
        video.cancelVideoFrameCallback(presentationCallback);
        presentationCallback = null;
      }
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("loadeddata", schedule);
      video.removeEventListener("canplay", schedule);
    },
  };
}
