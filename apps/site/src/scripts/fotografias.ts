import { tr } from "@acores/core/lang";
import photos from "../data/fotografias.json";
import { el } from "./dom";

type Photo = (typeof photos)[keyof typeof photos];
export const byPlace: Record<string, Photo> = photos;
export const photoPath = (id: number | string, mini = false) => `/locais/${id}${mini ? "-mini" : ""}.webp`;

export function credits(photo: Photo) {
  const link = (href: string, label: string) => el("a", { href, target: "_blank", rel: "noreferrer" }, label);
  return [
    el("span", {}, photo.credito), " · ",
    link(photo.termos, photo.licenca === "Public domain" ? tr("Domínio público", "Public domain") : photo.licenca),
    typeof photo.id === "string" ? el("div", {}, link("https://sma.idea.azores.gov.pt/geonetwork/srv/api/records/3003697b-38aa-4338-b345-05c76882d15c",
      tr("Ortofotomapa de 2024", "2024 orthophoto")), " · ", tr("Recorte com ajustes de cor e luz", "Cropped with colour and lighting adjustments")) :
      el("div", {}, tr("Original no ", "Original on "), link("https://commons.wikimedia.org/?curid=" + photo.id, "Wikimedia Commons"), " · ", photo.titulo),
  ];
}
