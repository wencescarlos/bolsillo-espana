const EJEMPLOS = {
  cantidad: ["26.000", "sueldo"],
  ahorrado: ["3.000", "ahorro"],
  meta: ["10.000"],
  precio: ["190.000"],
  aporte: ["57.000"],
  "sim-casa-precio": ["190.000"],
  "sim-coche-euros": ["20.000"],
  "sim-ascenso-euros": ["3.000"],
  "ad-extra": ["10.000"],
  "of-a-horas": ["40"],
  "of-b-horas": ["40"],
  disfrutadas: ["15"],
  semana: ["40"],
  horas: ["5"],
  rendimiento: ["2.000"],
  "c-fijo": ["1.200"],
};
const cifra = (t) => +String(t ?? "").replace(/\./g, "").replace(",", ".") || 0;

export function sinEjemplos(s, ahora = new Date()) {
  if (!s || s.version >= 3) return s;
  const c = { ...s.campos };
  if (["0,6", "3"].includes(c.interes)) c.interes = c["ad-interes"] = "";
  return { ...sinAntiguos({ ...s, campos: c }, ahora), version: 3 };
}

function sinAntiguos(s, ahora) {
  if (s.version >= 2) return s;
  const c = { ...s.campos };
  const hechos = s.datos ? s.datos.hechos : ["sueldo", "lugar", "familia"];
  const edad = +c.edad || 35;
  const casa = cifra(c.precio);
  for (const [id, [v, paso]] of Object.entries(EJEMPLOS)) if (c[id] === v && !(paso && hechos.includes(paso))) c[id] = "";
  if (!hechos.includes("trabajo") && /-03-01$/.test(c.entrada ?? "")) c.entrada = "";
  const lleva = c.entrada ? Math.floor((ahora - new Date(c.entrada)) / 31557600000) : 0;
  const calculados = [Math.max(0, edad - 24), Math.max(0, edad - 24, Math.min(lleva, edad - 16)), Math.max(0, edad - 24, Math.min(lleva - 1, edad - 16))];
  if (calculados.includes(+c.cotizados)) c.cotizados = "";
  if (cifra(c["pp-aporta"]) === 1500) c["pp-aporta"] = "";
  if (cifra(c["of-b-bruto"]) === Math.round((cifra(c.cantidad) * 1.1) / 100) * 100) c["of-b-bruto"] = "";
  if (cifra(c["co-alquiler"]) === Math.round((casa * 0.05) / 120) * 10) c["co-alquiler"] = "";
  if (!c.precio) c["ad-debe"] = c["ad-anios"] = c["ad-interes"] = "";
  const mios = s.mios ?? [];
  for (const id of Object.keys(c)) if (id.startsWith("g-") && !mios.includes(id.slice(2))) c[id] = "";
  return { ...s, campos: c, mios, datos: { ...(s.datos ?? {}), hechos: hechos.filter((k) => k !== "ahorro" || c.ahorrado) } };
}
