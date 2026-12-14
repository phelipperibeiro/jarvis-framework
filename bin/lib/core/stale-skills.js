// Skills obsoletos (`jarvis init --upgrade`): skills instalados na pasta da IDE que não existem
// mais no framework (renomeados ou removidos). O upgrade só LISTA e, com confirmação, remove.
// Nunca marca como obsoleto um skill registrado em alguma lista `*_SPECIALIZATIONS` do ENV.md
// (especializações criadas pelo usuário com o jarvis-create-specialization) nem um skill com o
// prefixo de um perfil de empresa (`{perfil}-…`, ex.: `claro-onboarding`): o perfil ativo
// (`COMPANY_PROFILE`) e os que têm pasta em `$IDE/overlays/` (ou link para ela, mesmo quebrado).
// É o skill próprio da empresa, que mora em `$IDE/skills/` e nunca vem do framework (#266).
// No Kiro, a remoção leva junto a cópia `steering/skills/skill-{nome}.md` que o sync gera de cada
// skill e a cópia antiga `steering/skill-{nome}.md` que upgrades antigos deixaram na raiz (#219);
// sem isso, o steering do skill removido ficava na pasta.
// Só lê nomes de pasta: nunca lê nem imprime o conteúdo dos skills.
import { existsSync, lstatSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isValidCompanyProfile } from "./company-profile.js";
import { specializationItems } from "./env-upgrade.js";
import { SKILL_NAME } from "./codex-assets.js";

/**
 * Nomes registrados nas listas `*_SPECIALIZATIONS` do ENV (aceita vírgulas, colchetes, aspas e espaços).
 * @param {Map<string, string>} entries - `parseEnvEntries(envText)`
 * @returns {Set<string>}
 */
export function registeredSpecializations(entries) {
  const names = new Set();
  for (const [key, value] of entries) {
    if (!key.endsWith("_SPECIALIZATIONS")) continue;
    for (const name of specializationItems(value)) names.add(name);
  }
  return names;
}

/**
 * Itens de `*_SPECIALIZATIONS` sem skill instalado (#219): o nome não tem pasta com `SKILL.md` em
 * `$IDE/skills/`, ou é inválido (fora de `^[a-z0-9][a-z0-9-]*$`, como `../x` ou `A/b`; nunca vira
 * caminho). Rode depois do sync: a pasta que ele tirou (`OBSOLETE_PATHS`) aparece aqui. O fluxo de
 * obsoletos nunca remove um skill registrado, então não cria órfão. Só lê nomes; nenhum valor de
 * outra chave é lido.
 * @param {{ entries: Map<string, string>, ideSkillsDir: string }} p - `entries`: `parseEnvEntries`
 * @returns {Array<{ key: string, item: string, invalid: boolean }>} por chave e item, sem repetidos
 */
export function findOrphanSpecializations({ entries, ideSkillsDir }) {
  const orphans = [];
  for (const [key, value] of entries) {
    if (!key.endsWith("_SPECIALIZATIONS")) continue;
    for (const item of new Set(specializationItems(value))) {
      if (!SKILL_NAME.test(item)) orphans.push({ key, item, invalid: true });
      else if (!existsSync(join(ideSkillsDir, item, "SKILL.md"))) {
        orphans.push({ key, item, invalid: false });
      }
    }
  }
  return orphans.sort((a, b) => a.key.localeCompare(b.key) || a.item.localeCompare(b.item));
}

/**
 * Perfis de empresa que o workspace já usou: os nomes das pastas em `$IDE/overlays/` aceitos por
 * `isValidCompanyProfile` (#266). A pasta de um perfil nasce quando ele é ativado e o upgrade
 * nunca a apaga, então ela marca uma empresa conhecida mesmo depois da troca de `COMPANY_PROFILE`.
 * Segue link simbólico (o próprio `overlays/{perfil}` pode ser um link). Um link quebrado também
 * conta: o destino sumiu (o repositório da empresa mudou de lugar ou não foi clonado), mas o link
 * ainda marca uma empresa que o workspace usou, e na dúvida o skill fica. Um link para arquivo não
 * conta, como um arquivo comum: o destino existe e não é pasta. Só lê nomes.
 * @param {string} overlaysDir - `$IDE/overlays`
 * @returns {Set<string>}
 */
export function overlayProfiles(overlaysDir) {
  const profiles = new Set();
  let names;
  try {
    names = readdirSync(overlaysDir);
  } catch {
    // sem a pasta, `overlays` como arquivo ou sem permissão: nenhum perfil, e o upgrade segue
    return profiles;
  }
  for (const name of names) {
    if (!isValidCompanyProfile(name)) continue;
    const entry = join(overlaysDir, name);
    try {
      if (statSync(entry).isDirectory()) profiles.add(name);
    } catch {
      // o `stat` segue o link e falha no link quebrado; o `lstat` lê o próprio link
      try {
        if (lstatSync(entry).isSymbolicLink()) profiles.add(name);
      } catch {
        // sem permissão: não conta como perfil
      }
    }
  }
  return profiles;
}

/**
 * Os perfis cujo prefixo o upgrade protege (#266): o ativo, mesmo sem pasta em `overlays/` (rede de
 * segurança: o sync costuma criá-la antes, mas a criação pode falhar), e os de `overlayProfiles`.
 * @param {string} activeProfile - `COMPANY_PROFILE` já resolvido (`readCompanyProfile`)
 * @param {string} overlaysDir - `$IDE/overlays`
 * @returns {Set<string>}
 */
export function companyProfilesFor(activeProfile, overlaysDir) {
  return new Set([activeProfile, ...overlayProfiles(overlaysDir)].filter(Boolean));
}

/**
 * @param {{ ideSkillsDir: string, frameworkSkillsDir: string, registered?: Set<string>,
 *   companyProfiles?: Iterable<string>, generated?: Set<string> }} p - `companyProfiles`: os perfis de empresa
 *   (`companyProfilesFor`); um skill cujo nome começa com `{perfil}-` de algum
 *   deles nunca é obsoleto. Vazio = sem esse filtro. O prefixo inclui o hífen: com `claro`, os
 *   skills `claro` e `claroapp` continuam candidatos. `generated`: nomes que o sync gera na
 *   própria IDE (no Codex, as skills dos workflows, #279) e por isso nunca são obsoletos.
 * @returns {string[]} nomes (pastas) de skills instalados que o framework não tem mais
 */
export function findStaleSkills({
  ideSkillsDir,
  frameworkSkillsDir,
  registered = new Set(),
  companyProfiles = new Set(),
  generated = new Set(),
}) {
  if (!existsSync(ideSkillsDir)) return [];
  const companyPrefixes = [...companyProfiles].filter(Boolean).map((p) => `${p}-`);
  return readdirSync(ideSkillsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && SKILL_NAME.test(e.name))
    .map((e) => e.name)
    .filter((name) => existsSync(join(ideSkillsDir, name, "SKILL.md")))
    .filter((name) => !existsSync(join(frameworkSkillsDir, name)))
    .filter((name) => !registered.has(name))
    .filter((name) => !generated.has(name))
    .filter((name) => !companyPrefixes.some((prefix) => name.startsWith(prefix)))
    .sort();
}

/**
 * Remove as pastas listadas, uma a uma (só nomes já validados por `findStaleSkills`). Na pasta do
 * Kiro (`.kiro/skills`), apaga também `.kiro/steering/skills/skill-{nome}.md` e a cópia antiga
 * `.kiro/steering/skill-{nome}.md` da raiz (#219). Fora do Kiro, nada fora de `ideSkillsDir` é tocado.
 * @returns {{ removed: string[], errors: string[] }}
 */
export function removeStaleSkills(ideSkillsDir, names) {
  const removed = [];
  const errors = [];
  const ideRoot = dirname(ideSkillsDir);
  const kiroSteering = basename(ideRoot) === ".kiro" ? join(ideRoot, "steering") : null;
  for (const name of names) {
    if (!SKILL_NAME.test(name)) {
      errors.push(`${name}: nome inválido`);
      continue;
    }
    try {
      rmSync(join(ideSkillsDir, name), { recursive: true, force: true });
      if (kiroSteering) {
        rmSync(join(kiroSteering, "skills", `skill-${name}.md`), { force: true });
        rmSync(join(kiroSteering, `skill-${name}.md`), { force: true });
      }
      removed.push(name);
    } catch (err) {
      errors.push(`${name}: ${err.message}`);
    }
  }
  return { removed, errors };
}
