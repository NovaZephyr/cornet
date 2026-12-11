import assert from "node:assert/strict";
import { test } from "node:test";

import { getPublicVideoObjectKey } from "./public-video-path";

test("public video links stay inside the matching owner's folder", () => {
  const ownerId = "550e8400-e29b-41d4-a716-446655440000";

  assert.equal(
    getPublicVideoObjectKey(`videos/${ownerId}/uploads/clip.mp4`, ownerId),
    `${ownerId}/uploads/clip.mp4`,
  );
  assert.equal(
    getPublicVideoObjectKey("videos/550e8400-e29b-41d4-a716-446655440001/uploads/clip.mp4", ownerId),
    null,
  );
  assert.equal(getPublicVideoObjectKey(`videos/${ownerId}/../private.mp4`, ownerId), null);
  assert.equal(getPublicVideoObjectKey(`videos/${ownerId}/uploads%2fprivate.mp4`, ownerId), null);
});