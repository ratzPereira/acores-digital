import { AIRPORT } from "@acores/core";
import { getJson } from "../../lib/http.ts";
import { parse } from "./parse.ts";

export const collect = async () => parse(await getJson(`https://aviationweather.gov/api/data/metar?ids=${Object.values(AIRPORT).join()}&format=json`));
