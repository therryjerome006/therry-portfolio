import assert from "node:assert/strict";
import test from "node:test";
import { feedFrame, fitIn, visibleShare } from "./media-frame.ts";

test("media within the limits shows whole in a frame of its own shape", () => {
  assert.deepEqual(feedFrame(1080, 1080), { ratio: 1, fit: "cover" });
  assert.deepEqual(feedFrame(1080, 1350), { ratio: 0.8, fit: "cover" });
  assert.deepEqual(feedFrame(1920, 1080), { ratio: 16 / 9, fit: "cover" });
});

test("a standing phone video is held at 4:5 and shown whole, since filling would cut 30 %", () => {
  const frame = feedFrame(1080, 1920);
  assert.equal(frame.ratio, 0.8);
  assert.equal(frame.fit, "contain");
});

test("a slightly taller video fills the frame, since little is cut", () => {
  // 3:4 in 4:5 keeps about 94 %.
  assert.deepEqual(feedFrame(1080, 1440), { ratio: 0.8, fit: "cover" });
});

test("a very wide video is held at 16:9 and shown whole", () => {
  const frame = feedFrame(2560, 1080);
  assert.equal(frame.ratio, 16 / 9);
  assert.equal(frame.fit, "contain");
});

test("unknown sizes get the standing frame", () => {
  assert.deepEqual(feedFrame(0, 0), { ratio: 0.8, fit: "cover" });
  assert.deepEqual(feedFrame(Number.NaN, 100), { ratio: 0.8, fit: "cover" });
});

test("full screen: a 9:16 video fills a tall phone, a square one is shown whole", () => {
  const phone = 390 / 760;
  assert.ok(visibleShare(9 / 16, phone) > 0.9);
  assert.equal(fitIn(9 / 16, phone, 0.8), "cover");
  assert.equal(fitIn(1, phone, 0.8), "contain");
  assert.equal(fitIn(16 / 9, phone, 0.8), "contain");
});
