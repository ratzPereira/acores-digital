/** Tudo desligado por omissão. Só se liga com autorização registada em docs/decisoes.md. */
export const features = {
  viralAgenda: false,
  whatsOn: false,
  flightsAna: false,
  flightsLajes: false,
  flightsSata: false,
  busTerceira: false,
  busSaoMiguel: false,
  ferries: false,
  webcams: false,
  touradas: false,
  carnaval: false,
  /** Diferença de 27 a 38 min face ao Instituto Hidrográfico (docs/confirmacoes.md). */
  tides: false,
  /** Os termos dos jornais pedem autorização (docs/confirmacoes.md). */
  newsAcorianoOriental: false,
  newsRtpAcores: false,
} as const satisfies Record<string, boolean>;
