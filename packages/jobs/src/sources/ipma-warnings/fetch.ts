import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

export const collect = async () =>
  parse(await getJson("https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json"));
