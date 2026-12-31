const miles = (t) => t.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ".");

export function conPuntos(texto, escrito) {
  let t = escrito === "." ? texto.replace(/\.(?=\d{0,2}$)/, ",") : texto;
  t = t.replace(/[^\d,]/g, "");
  const i = t.indexOf(",");
  return i < 0 ? miles(t) : `${miles(t.slice(0, i)) || "0"},${t.slice(i + 1).replace(/,/g, "")}`;
}

export function duda(valor, mes) {
  if (!(valor > 0)) return "";
  if (mes) return valor > 12000 ? "Parece mucho para un mes. ¿Es lo que cobras al año, o sobra un cero?" : valor < 150 ? "Parece poco para un mes. ¿Falta algún cero?" : "";
  return valor > 250000 ? "Parece mucho para un año. ¿Sobra un cero?" : valor < 4000 ? "Parece poco para un año. ¿Es lo que cobras al mes, o falta un cero?" : "";
}

export const conMiles = (texto) => (/^[\d.]+,\d{3}$/.test(texto) ? texto.replace(",", "") : texto);

export function vigilarCifras() {
  const conPunto = new WeakSet();
  const suya = (el) => el.matches?.('input[inputmode="decimal"]');
  document.addEventListener(
    "input",
    (e) => {
      const el = e.target;
      if (!suya(el) || !e.inputType || e.isComposing || e.inputType === "insertFromPaste") return;
      const punto = e.data === "." && el.selectionStart === el.value.length;
      if (punto && el.nextElementSibling?.textContent !== "%") conPunto.add(el);
      const nuevo = conPuntos(conPunto.has(el) && !punto ? conMiles(el.value) : el.value, punto ? "." : "");
      if (!nuevo.includes(",")) conPunto.delete(el);
      if (nuevo === el.value) return;
      const detras = el.value.slice(el.selectionStart).replace(/\./g, "").length;
      el.value = nuevo;
      let p = nuevo.length;
      for (let n = detras; n > 0 && p > 0; p--) if (nuevo[p - 1] !== ".") n--;
      el.setSelectionRange(p, p);
    },
    true,
  );
  document.addEventListener("focusin", (e) => suya(e.target) && requestAnimationFrame(() => document.activeElement === e.target && e.target.select()));
}
