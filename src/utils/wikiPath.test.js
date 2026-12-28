import assert from "node:assert/strict";
import { test } from "node:test";
import { wikiTarget } from "./wikiPath.js";

const ORIGIN = "https://provi.example:30081";

test("돌아갈 주소가 없으면 위키 첫 화면으로 간다", () => {
  assert.equal(wikiTarget("", "", ORIGIN), "/wiki/");
});

test("보던 문서의 쿼리와 위치까지 그대로 돌아간다", () => {
  assert.equal(
    wikiTarget("?next=/wiki/system/%EA%B0%9C%EC%9A%94/?h=a&b=c", "#설치", ORIGIN),
    "/wiki/system/%EA%B0%9C%EC%9A%94/?h=a&b=c#설치",
  );
});

test("위키 밖을 가리키면 첫 화면으로 보낸다", () => {
  const outside = [
    "https://evil.example/wiki/", "//evil.example/wiki/", "\\\\evil.example/wiki/", "javascript:alert(1)",
    "/admin", "/wiki/../admin", "/wiki/%2e%2e/admin", "/wikipedia/", "http://[",
  ];
  for (const next of outside) assert.equal(wikiTarget(`?next=${next}`, "", ORIGIN), "/wiki/", next);
});
