import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

/** Interface pública da Proteção Civil: https://www.prociv.azores.gov.pt/developer */
export const collect = async () => parse(await getJson("https://prociv.azores.gov.pt/alertas/api?lang=pt&limit_last_alerts=80"));
