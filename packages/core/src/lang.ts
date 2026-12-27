/** A língua da página. Decide-se uma vez, no `lang` do HTML; na construção do site e nos programas é sempre português. */
const page = (globalThis as { document?: { documentElement: { lang: string } } }).document;
export const EN = page?.documentElement.lang.startsWith("en") ?? false;
export const LOCALE = EN ? "en-GB" : "pt-PT";
/** O início das ligações dentro do site, nesta língua. */
export const ROOT = EN ? "/en" : "";
/** O mesmo texto nas duas línguas, lado a lado, para nunca se mudar um sem ver o outro. */
export const tr = <P, E>(pt: P, en: E): P | E => (EN ? en : pt);
