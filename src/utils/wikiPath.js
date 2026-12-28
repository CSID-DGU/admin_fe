// 관리자 위키 주소 규칙. 위키는 별도 Pod이 /wiki/에서 주고, 이 화면(/admin/wiki)이 열람 쿠키를 받아 넘겨준다.
export const WIKI_ENTRY_PATH = "/admin/wiki";
const WIKI_ROOT = "/wiki/";
const NEXT_PREFIX = "?next=";

/**
 * 쿠키를 받은 뒤 갈 위키 주소. nginx가 `?next=` 뒤에 원래 주소를 인코딩하지 않고 그대로 붙이므로(값 안에 ?·&가
 * 있을 수 있다) 쿼리로 풀지 않고 통째로 읽는다. 위키 밖을 가리키면 첫 화면으로 보낸다.
 */
export function wikiTarget(search, hash, origin) {
  if (!search.startsWith(NEXT_PREFIX)) return WIKI_ROOT;
  let url;
  try {
    url = new URL(search.slice(NEXT_PREFIX.length), origin);
  } catch {
    return WIKI_ROOT;
  }
  if (url.origin !== origin || !url.pathname.startsWith(WIKI_ROOT)) return WIKI_ROOT;
  return url.pathname + url.search + hash;
}
