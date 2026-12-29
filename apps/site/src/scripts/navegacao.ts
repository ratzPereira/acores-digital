import { ROOT } from "@acores/core/lang";

/** A ilha pode mudar sem nova página no mapa e nos filtros. */
export function updateDestinations(island: string | null, name = "") {
  const explore = document.querySelector<HTMLAnchorElement>("#explorar");
  if (explore) {
    // Na própria lista, mantém também os restantes filtros e os favoritos.
    explore.href = explore.hasAttribute("aria-current") ? location.href : ROOT + "/explorar" + (island ? "#ilha=" + island : "");
    explore.querySelector("#destino-ilha")!.textContent = name;
  }
  const suffix = island ? "/" + island : "";
  for (const link of document.querySelectorAll<HTMLAnchorElement>(".nav-site a[data-destino]")) {
    const target = link.dataset.destino;
    link.href = target === "mapa" ? (ROOT + suffix || "/") : ROOT + "/" + target + suffix;
  }
}
