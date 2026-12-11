import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { createVideoFrameScrubber } from "../src/lib/video-frame-scrubber.js";

class FakeVideo extends EventTarget {
  readyState = 2;
  seeking = false;
  requests: number[] = [];
  private time = 0;

  get currentTime() {
    return this.time;
  }

  set currentTime(time: number) {
    assert.equal(this.seeking, false, "must not interrupt a pending seek");
    this.time = time;
    this.requests.push(time);
    this.seeking = true;
  }

  finishSeek() {
    this.seeking = false;
    this.dispatchEvent(new Event("seeked"));
  }
}

function harness(t: TestContext, reportsPresentation = false) {
  const callbacks = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  t.mock.method(
    globalThis,
    "requestAnimationFrame",
    (callback: FrameRequestCallback) => {
      callbacks.set(++nextId, callback);
      return nextId;
    },
  );
  t.mock.method(globalThis, "cancelAnimationFrame", (id: number) => {
    callbacks.delete(id);
  });
  const video = new FakeVideo();
  let present: (() => void) | null = null;
  if (reportsPresentation) {
    Object.assign(video, {
      requestVideoFrameCallback(callback: () => void) {
        present = callback;
        return 1;
      },
      cancelVideoFrameCallback() {
        present = null;
      },
    });
  }
  const scrubber = createVideoFrameScrubber(
    video as unknown as HTMLVideoElement,
    24,
    180,
  );
  t.after(() => scrubber.dispose());
  return {
    video,
    scrubber,
    presentFrame: () => {
      const callback = present;
      present = null;
      callback?.();
    },
    render: () => {
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) callback(0);
    },
  };
}

// Node has no animation-frame globals; these are replaced by the test clock.
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => undefined;

void test("waits for decoding and presentation in either event order", (t) => {
  const { video, scrubber, render, presentFrame } = harness(t, true);
  scrubber.seek(1);
  render();
  scrubber.seek(2);
  render();
  video.finishSeek();
  assert.equal(
    video.requests.length,
    1,
    "wait for the decoded frame to display",
  );
  presentFrame();
  assert.equal(video.currentTime, 2.5 / 24);

  scrubber.seek(3);
  render();
  presentFrame();
  assert.equal(video.requests.length, 2, "wait for the seek to finish too");
  video.finishSeek();
  assert.equal(video.currentTime, 3.5 / 24);
  scrubber.dispose();
  presentFrame();
  assert.equal(video.requests.length, 3);
});

void test("cursor updates coalesce without starving the active video seek", (t) => {
  const { video, scrubber, render } = harness(t);
  scrubber.seek(1);
  render();
  assert.deepEqual(video.requests, [1.5 / 24]);

  for (let frame = 2; frame <= 40; frame++) {
    scrubber.seek(frame);
    render();
  }
  assert.equal(video.requests.length, 1);

  video.finishSeek();
  assert.equal(video.requests.length, 1, "allow a render before the next seek");
  render();
  assert.deepEqual(video.requests, [1.5 / 24, 40.5 / 24]);
  video.finishSeek();
  scrubber.seek(40);
  render();
  assert.equal(
    video.requests.length,
    2,
    "do not decode the displayed frame again",
  );
});

void test("loop seeks stay inside frame boundaries, including the last frame", (t) => {
  const { video, scrubber, render } = harness(t);
  scrubber.seek(-1);
  render();
  assert.equal(video.currentTime, 179.5 / 24);
  assert.ok(video.currentTime < 7.5);
  video.finishSeek();
  scrubber.seek(180);
  render();
  assert.equal(video.currentTime, 0.5 / 24);
});

void test("waits for frame data and cancels queued work on leave or unmount", (t) => {
  const { video, scrubber, render } = harness(t);
  video.readyState = 0;
  scrubber.seek(20);
  render();
  assert.equal(video.requests.length, 0);
  video.readyState = 2;
  video.dispatchEvent(new Event("loadeddata"));
  render();
  assert.equal(video.currentTime, 20.5 / 24);

  scrubber.seek(50);
  scrubber.cancel();
  video.finishSeek();
  render();
  assert.equal(video.requests.length, 1);
  scrubber.seek(60);
  scrubber.dispose();
  render();
  scrubber.seek(70);
  video.dispatchEvent(new Event("canplay"));
  render();
  assert.equal(video.requests.length, 1);
});
