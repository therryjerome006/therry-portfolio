import assert from "node:assert/strict";
import test from "node:test";
import { videoPlan } from "./video.ts";

test("une vidéo de 5 minutes tient sous 50 Mo", () => {
  for (const seconds of [10, 60, 180, 300]) {
    const plan = videoPlan(seconds, 1080, 1920);
    const bytes = ((plan.bitrate + 96_000) * seconds) / 8;
    assert.ok(bytes < 50 * 1_048_576 * 0.92, `${seconds} s : ${Math.round(bytes / 1_048_576)} Mo`);
    assert.ok(plan.width % 2 === 0 && plan.height % 2 === 0);
    assert.ok(Math.max(plan.width, plan.height) <= 1280);
  }
  assert.deepEqual(videoPlan(300, 1920, 1080), { bitrate: 1_162_291, width: 1280, height: 720 });
});
