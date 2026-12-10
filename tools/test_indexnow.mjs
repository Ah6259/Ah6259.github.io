// Test qui bloque (10/12/2026) : Bing signalait « Avoid IndexNow Batch Mode ». Le robot n'envoie que les pages changées,
// au plus 500 par site, jamais toutes les adresses d'office (ni le lundi ni autrement) ; TOUT=1 seulement à la main.
import { readFileSync } from "node:fs";
const s = readFileSync(new URL("./indexnow.mjs", import.meta.url), "utf8");
const ko = [];
if (/getUTCDay|getDay\(/.test(s)) ko.push("envoi de toutes les adresses selon le jour (lundi) revenu");
if (!/const TOUT = process\.env\.TOUT === "1",/.test(s)) ko.push("TOUT doit venir seulement du lancement à la main");
if (!/slice\(0, TOUT \? 10000 : 500\)/.test(s)) ko.push("plafond de 500 adresses par site absent");
for (const k of ko) console.log("ÉCHEC " + k);
console.log(ko.length ? `${ko.length} échec(s)` : "indexnow : pas d'envoi en gros paquet — tout est bon");
process.exit(ko.length ? 1 : 0);
