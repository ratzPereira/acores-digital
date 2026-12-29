import { JOBS, JOB_IDS, type JobId, type Status } from "@acores/core";
import { suspended } from "./runner.ts";

export type Tracker = {
  open(): Promise<{ number: number; title: string }[]>;
  create(title: string, body: string): Promise<void>;
  close(number: number, comment: string): Promise<void>;
};
const title = (id: JobId) => `Fonte em baixo: ${id}`;

/** Abre uma issue por fonte à terceira falha seguida e fecha-a quando a fonte recupera. */
export async function syncIssues(status: Status, tracker: Tracker): Promise<void> {
  const open = await tracker.open();
  for (const id of JOB_IDS) {
    const s = status.jobs[id];
    if (!s) continue;
    const existing = open.filter((i) => i.title === title(id));
    if ((s.consecutiveFailures >= 3 || suspended(s)) && existing.length === 0)
      await tracker.create(title(id), [
        `**Fonte:** ${JOBS[id].sourceName}, ${JOBS[id].label}`,
        `**Erro:** \`${s.lastError?.message.replaceAll("`", "'")}\``,
        `**Última recolha boa:** ${s.lastSuccessAt ?? "nunca"}`,
        "", "O site continua a mostrar a última versão boa. Esta issue fecha-se sozinha quando a fonte recuperar.",
      ].join("\n"));
    if (s.consecutiveFailures === 0)
      for (const i of existing) await tracker.close(i.number, `Recuperou às ${s.lastSuccessAt}.`);
  }
}

export function githubTracker(repo: string, token: string, label = "fonte-em-baixo"): Tracker {
  const call = async (method: string, path: string, body?: object) => {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues${path}`, {
      method, signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "acores-digital" },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (!res.ok) throw new Error(`GitHub: ${method} issues${path} deu ${res.status}`);
    return res.json();
  };
  return {
    open: () => call("GET", `?state=open&labels=${label}&per_page=100`) as Promise<{ number: number; title: string }[]>,
    create: async (t, body) => void (await call("POST", "", { title: t, body, labels: [label] })),
    close: async (n, comment) => {
      await call("POST", `/${n}/comments`, { body: comment });
      await call("PATCH", `/${n}`, { state: "closed" });
    },
  };
}
