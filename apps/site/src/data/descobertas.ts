/** Só na construção do site. O browser recebe apenas as duas histórias da ilha, na língua da página. */
import { DiscoveryBook } from "@acores/core";
import { ISLAND_IDS } from "@acores/core/islands";
import { NATURE } from "@acores/core/outings";
import { catalog } from "./explorar";
import book from "./descobertas.json";
import photos from "./fotografias.json";

export const discoveries = DiscoveryBook.parse(book).stories.map(story => {
  const place = catalog.find(p => p.key === story.key);
  const photo = photos[story.key as keyof typeof photos];
  if (!place || !photo || typeof photo.id !== "number" ||
      story.topics.some(id => !NATURE.some(n => n.id === id)) ||
      (place.kind === "trilho" && (!place.item.minutos || !place.item.grau))) {
    throw new Error(`Descoberta sem dados correspondentes no catálogo: ${story.key}`);
  }
  return { ...story, place, photo };
});

for (const island of ISLAND_IDS) {
  const pair = discoveries.filter(d => d.place.island === island);
  if (pair.length !== 2 || !pair.some(d => !d.months.length)) {
    throw new Error(`A ilha ${island} precisa de duas descobertas, uma delas para todo o ano.`);
  }
}
