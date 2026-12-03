import test from "node:test";
import assert from "node:assert/strict";
import { visibleUserImages } from "./visibleImages.js";

test("decs와 provi 저장소 이미지를 모두 보이고 더미는 뺀다", () => {
  const images = [
    { imageId: 49, imageName: "dguailab/decs" },
    { imageId: 65, imageName: "dguailab/provi" },
    { imageId: 67, imageName: "dguailab/provi" },
    { imageId: 1, imageName: "cuda" },
  ];
  assert.deepEqual(visibleUserImages(images).map((i) => i.imageId), [49, 65, 67]);
});

test("provi만 있어도 보인다", () => {
  assert.deepEqual(visibleUserImages([{ imageId: 65, imageName: "dguailab/provi" }]).map((i) => i.imageId), [65]);
});

test("운영 저장소 이미지가 없으면 전체를 보인다", () => {
  assert.deepEqual(visibleUserImages([{ imageId: 1, imageName: "x" }]).map((i) => i.imageId), [1]);
  assert.deepEqual(visibleUserImages(null), []);
});
