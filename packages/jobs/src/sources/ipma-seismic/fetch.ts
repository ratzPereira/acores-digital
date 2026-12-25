import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

export const collect = async () => parse(await getJson("https://api.ipma.pt/open-data/observation/seismic/3.json"));
