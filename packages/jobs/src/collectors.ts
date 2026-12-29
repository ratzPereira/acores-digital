import type { Collectors } from "./lib/runner.ts";
import { collect as bullfights } from "./sources/cmpv-touradas/fetch.ts";
import { collect as forecast } from "./sources/ipma-forecast/fetch.ts";
import { collect as seismic } from "./sources/ipma-seismic/fetch.ts";
import { collect as warnings } from "./sources/ipma-warnings/fetch.ts";
import { collect as clouds } from "./sources/noaa-metar/fetch.ts";
import { collect as hours } from "./sources/openmeteo-hours/fetch.ts";
import { collect as now } from "./sources/openmeteo-now/fetch.ts";
import { collect as sea } from "./sources/openmeteo-sea/fetch.ts";
import { collect as felt } from "./sources/prociv-felt/fetch.ts";
import { collect as trails } from "./sources/visitazores-trails/fetch.ts";

export const collectors: Collectors = {
  "ipma-warnings": warnings, "ipma-seismic": seismic, "prociv-felt": felt, "ipma-forecast": forecast,
  "openmeteo-now": now, "openmeteo-hours": hours, "openmeteo-sea": sea, "visitazores-trails": trails, "noaa-metar": clouds, "cmpv-touradas": () => bullfights(),
};
