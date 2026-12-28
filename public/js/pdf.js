const EXTRA = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "−": 150, "\u00a0": 32, "\u202f": 32 };
const byte = (c) => EXTRA[c] ?? (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63);
const n = (v) => (Math.round(v * 100) / 100).toString();
export const ANCHO = 595;
export const ALTO = 842;

function rgb(c) {
  const h = /^#([0-9a-f]{3,8})$/i.exec(c)?.[1];
  if (h) return (h.length < 6 ? [...h].slice(0, 3).map((x) => x + x) : h.match(/../g).slice(0, 3)).map((x) => parseInt(x, 16) / 255);
  const m = c.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map((x) => x / 255) : [0, 0, 0];
}
const color = (c, op) => `${rgb(c).map((x) => n(x)).join(" ")} ${op}\n`;

const latin = (t) => Uint8Array.from(t, (c) => c.charCodeAt(0));

export async function crearPdf(ruta = "fuentes/") {
  const trae = async (f) => {
    const r = await fetch(ruta + f);
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return r;
  };
  const [medidas, ...letras] = await Promise.all([
    trae("informe.json").then((r) => r.json()),
    ...["normal", "fuerte"].map((f) =>
      trae(`informe-${f}.ttf`)
        .then((r) => r.arrayBuffer())
        .then((d) => new Uint8Array(d), () => null),
    ),
  ]);
  const paginas = [];
  const opacidades = [1];
  let p = null;

  const ancho = (t, tam, fuerte) => [...String(t)].reduce((s, c) => s + (medidas[fuerte ? "fuerte" : "normal"].anchos[byte(c) - 32] || 0), 0) * (tam / 1000);
  const conOpacidad = (o, hace) => {
    if (o >= 1) return hace();
    let i = opacidades.indexOf(o);
    if (i < 0) i = opacidades.push(o) - 1;
    p.push(`q /O${i} gs\n`);
    hace();
    p.push("Q\n");
  };

  const pdf = {
    ancho,
    pagina: () => paginas.push((p = [])),
    ir: (i) => (p = paginas[i]),
    cuantas: () => paginas.length,
    partir(t, max, tam, fuerte) {
      const l = [""];
      for (const x of String(t).trim().split(/[ \t\r\n]+/)) {
        const junto = l.at(-1) ? `${l.at(-1)} ${x}` : x;
        if (l.at(-1) && ancho(junto, tam, fuerte) > max) l.push(x);
        else l[l.length - 1] = junto;
      }
      return l;
    },
    texto(t, x, y, { tam = 10, fuerte = false, c = "#13262d", lado = "start" } = {}) {
      const s = [...String(t)].map((k) => String.fromCharCode(byte(k))).join("").replace(/[\\()]/g, "\\$&");
      const w = lado === "start" ? 0 : ancho(t, tam, fuerte) * (lado === "end" ? 1 : 0.5);
      p.push(`BT ${color(c, "rg")}/${fuerte ? "F" : "N"} ${n(tam)} Tf ${n(x - w)} ${n(ALTO - y)} Td (${s}) Tj ET\n`);
    },
    trazo(ordenes, { relleno, borde, grosor = 1, puntos, redondo, opacidad = 1 } = {}) {
      if (!relleno && !borde) return;
      conOpacidad(opacidad, () => {
        p.push(`q ${relleno ? color(relleno, "rg") : ""}${borde ? `${color(borde, "RG")}${n(grosor)} w ${redondo ? "1 J 1 j " : ""}${puntos ? `[${puntos.map(n).join(" ")}] 0 d ` : ""}` : ""}`);
        for (const [o, ...v] of ordenes) p.push(`${v.map((x, i) => n(i % 2 ? ALTO - x : x)).join(" ")} ${o}\n`);
        p.push(`${relleno && borde ? "B" : relleno ? "f" : "S"} Q\n`);
      });
    },
    caja(x, y, w, h, c, r = 0, mas = {}) {
      if (w <= 0 || h <= 0) return;
      const q = Math.min(r, w / 2, h / 2);
      const k = q * 0.45;
      pdf.trazo(
        q
          ? [["m", x + q, y], ["l", x + w - q, y], ["c", x + w - k, y, x + w, y + k, x + w, y + q], ["l", x + w, y + h - q], ["c", x + w, y + h - k, x + w - k, y + h, x + w - q, y + h], ["l", x + q, y + h], ["c", x + k, y + h, x, y + h - k, x, y + h - q], ["l", x, y + q], ["c", x, y + k, x + k, y, x + q, y], ["h"]]
          : [["m", x, y], ["l", x + w, y], ["l", x + w, y + h], ["l", x, y + h], ["h"]],
        { relleno: c, ...mas },
      );
    },
    raya(x1, y1, x2, y2, c, grosor = 0.7) {
      pdf.trazo([["m", x1, y1], ["l", x2, y2]], { borde: c, grosor });
    },
    terminar(titulo, nombre) {
      const objetos = [];
      const pon = (cabeza, datos) => objetos.push([cabeza, datos]);
      const de = 3 + 6;
      const utf16 = `FEFF${[...titulo].map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("")}`;
      pon("<</Type/Catalog/Pages 2 0 R/Lang(es)/ViewerPreferences<</DisplayDocTitle true>>>>");
      pon(`<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${de + 1 + i * 2} 0 R`).join(" ")}]>>`);
      for (const [i, k] of ["normal", "fuerte"].entries()) {
        const m = medidas[k];
        const base = 3 + i * 3;
        const d = letras[i];
        if (!d) {
          pon(`<</Type/Font/Subtype/Type1/BaseFont/Helvetica${i ? "-Bold" : ""}/Encoding/WinAnsiEncoding>>`);
          pon("null");
          pon("null");
          continue;
        }
        pon(`<</Type/Font/Subtype/TrueType/BaseFont/BOLSIL+Archivo-${k}/FirstChar 32/LastChar 255/Widths[${m.anchos.join(" ")}]/FontDescriptor ${base + 1} 0 R/Encoding/WinAnsiEncoding>>`);
        pon(`<</Type/FontDescriptor/FontName/BOLSIL+Archivo-${k}/Flags 32/FontBBox[${m.caja.join(" ")}]/ItalicAngle 0/Ascent ${m.sube}/Descent ${m.baja}/CapHeight 690/StemV ${i ? 140 : 80}/FontFile2 ${base + 2} 0 R>>`);
        pon(`<</Length ${d.length}/Length1 ${d.length}>>`, d);
      }
      pon(`<</Title<${utf16}>/Creator(Bolsillo)>>`);
      const estados = opacidades.map((o, i) => `/O${i}<</ca ${n(o)}/CA ${n(o)}>>`).join("");
      for (const [i, l] of paginas.entries()) {
        const d = latin(l.join(""));
        pon(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${ANCHO} ${ALTO}]/Resources<</Font<</N 3 0 R/F 6 0 R>>/ExtGState<<${estados}>>>>/Contents ${de + 2 + i * 2} 0 R>>`);
        pon(`<</Length ${d.length}>>`, d);
      }
      const partes = [latin("%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n")];
      let largo = partes[0].length;
      const mete = (d) => {
        partes.push(d);
        largo += d.length;
      };
      const sitios = objetos.map(([cabeza, datos], i) => {
        const s = largo;
        mete(latin(`${i + 1} 0 obj\n${cabeza}`));
        if (datos) {
          mete(latin("\nstream\n"));
          mete(datos);
          mete(latin("\nendstream"));
        }
        mete(latin("\nendobj\n"));
        return s;
      });
      const tabla = largo;
      mete(latin(`xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${sitios.map((s) => `${String(s).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${objetos.length + 1}/Root 1 0 R/Info 9 0 R>>\nstartxref\n${tabla}\n%%EOF`));
      return new File(partes, nombre, { type: "application/pdf" });
    },
  };
  return pdf;
}
