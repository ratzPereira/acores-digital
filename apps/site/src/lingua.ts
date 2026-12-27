/** A língua de uma página na construção do site: o que começa por /en é inglês. No browser usa-se o `tr` de @acores/core/lang. */
export function tongue(url: URL) {
  const path = url.pathname.replace(/(?:\/index)?(?:\.html)?\/?$/, ""), en = /^\/en(\/|$)/.test(path), bare = en ? path.slice(3) : path;
  return { en, root: en ? "/en" : "", home: en ? "/en" : "/", bare,
    /** A mesma página na outra língua. */
    other: en ? bare || "/" : `/en${bare}`,
    t: (pt: string, english: string) => (en ? english : pt) };
}
