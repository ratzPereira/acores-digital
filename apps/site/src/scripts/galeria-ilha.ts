import { tr } from "@acores/core/lang";
import { el, named } from "./dom";
import { byPlace, credits, photoPath } from "./fotografias";

function showPhoto(photo: (typeof byPlace)[string], name: string, thumb: HTMLImageElement) {
  const close = el("button", { type: "button", autofocus: "" }, tr("Fechar", "Close"));
  const image = new Image();
  image.alt = tr(photo.alt, name);
  image.onerror = () => { image.onerror = null; image.src = thumb.src; };
  image.src = photoPath(photo.id);
  const viewer = el("dialog", { class: "foto-ilha", "aria-labelledby": "nome-foto" },
    el("div", { class: "cabeca" }, el("h2", named({ id: "nome-foto" }), name), close),
    image, el("div", { class: "autoria" }, ...credits(photo))) as HTMLDialogElement;
  document.querySelector(".app")!.append(viewer);
  close.onclick = () => viewer.close();
  viewer.onclose = () => viewer.remove();
  viewer.showModal();
}

/** As listas continuam a funcionar sem o catálogo ou sem a fotografia em cache. */
export function addPhotos(view: HTMLElement) {
  if (!view.isConnected || view.hidden) return;
  for (const link of view.querySelectorAll<HTMLAnchorElement>(".locais-ilha a[data-praia]")) {
    const row = link.parentElement!;
    if (row.firstElementChild !== link) continue;
    const id = link.dataset.ir, path = link.dataset.praia!;
    const key = path.startsWith("trilhos/") ? "trilho/" + path.slice(8) : "praia/" + path;
    const photo = byPlace[`${id}/${key}`];
    const fallback = () => el("span", { class: "sem-foto", "aria-hidden": "true" },
      el("img", { alt: "", loading: "lazy", src: `/ilhas/${id}-320.webp` }));
    if (!photo) {
      row.prepend(fallback());
      continue;
    }
    const name = link.querySelector("strong")!.textContent!;
    const img = new Image();
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    const button = el("button", { type: "button", class: "miniatura", "aria-haspopup": "dialog" },
      img, el("i", { "aria-hidden": "true" }, "⤢"),
      el("span", { class: "so-leitor" }, tr("Ampliar foto e ver créditos de ", "Enlarge photo and see credits for "), el("span", named(), name)));
    img.onerror = () => button.replaceWith(fallback());
    button.onclick = () => showPhoto(photo, name, img);
    row.prepend(button);
    img.src = photoPath(photo.id, true);
  }
}
