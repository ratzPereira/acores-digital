import type { IslandId } from "@acores/core/islands";

/**
 * Composição do arquipélago: posições relativas reais, com o mar entre os grupos encurtado.
 * [x, y] do centro e largura da imagem, em unidades do mapa.
 */
export const WIDE = { w: 1600, h: 900 };
export const TALL = { w: 390, h: 740 };
type Spot = [x: number, y: number, width: number];
export const SPOTS: Record<IslandId, { wide: Spot; tall: Spot }> = {
  corvo: { wide: [250, 190, 62], tall: [84, 52, 42] },
  flores: { wide: [185, 400, 122], tall: [62, 160, 76] },
  graciosa: { wide: [700, 150, 104], tall: [196, 166, 66] },
  "sao-jorge": { wide: [775, 372, 290], tall: [196, 300, 158] },
  terceira: { wide: [1045, 270, 214], tall: [316, 218, 118] },
  faial: { wide: [455, 505, 138], tall: [58, 366, 84] },
  pico: { wide: [665, 580, 250], tall: [172, 412, 140] },
  "sao-miguel": { wide: [1255, 560, 360], tall: [252, 552, 214] },
  "santa-maria": { wide: [1440, 772, 122], tall: [312, 672, 76] },
};

/** Cor tradicional de cada ilha. Só em detalhes; nunca em texto. */
export const COLOURS: Record<IslandId, string> = {
  "santa-maria": "#F2C230", "sao-miguel": "#5DB56A", terceira: "#B79AE8", graciosa: "#F4F1EA", "sao-jorge": "#C08A5E",
  pico: "#9AA5AD", faial: "#6BA5EA", flores: "#F08FB4", corvo: "#2B2F33",
};

/** Ordem de passeio, de ocidente para oriente. */
export const ROUTE: IslandId[] = ["corvo", "flores", "faial", "pico", "sao-jorge", "graciosa", "terceira", "sao-miguel", "santa-maria"];

/** Nomes de mar, como nas cartas náuticas. */
export const SEAS: { name: string; en: string; wide: [number, number]; tall: [number, number]; tilt?: number }[] = [
  { name: "Grupo Ocidental", en: "Western Group", wide: [372, 322], tall: [186, 100] },
  { name: "Grupo Central", en: "Central Group", wide: [985, 468], tall: [316, 322] },
  { name: "Grupo Oriental", en: "Eastern Group", wide: [1235, 735], tall: [108, 628] },
  { name: "Oceano Atlântico", en: "Atlantic Ocean", wide: [470, 760], tall: [92, 700] },
];
