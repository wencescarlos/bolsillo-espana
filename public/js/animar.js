export const sinMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function igualar(viejo, nuevo) {
  for (const { name } of [...viejo.attributes]) if (!nuevo.hasAttribute(name)) viejo.removeAttribute(name);
  for (const { name, value } of nuevo.attributes) if (viejo.getAttribute(name) !== value) viejo.setAttribute(name, value);
  hijos(viejo, nuevo);
}

function hijos(viejo, nuevo) {
  const a = [...viejo.childNodes];
  const b = [...nuevo.childNodes];
  b.forEach((n, i) => {
    const v = a[i];
    if (!v) viejo.append(n);
    else if (v.nodeName !== n.nodeName) v.replaceWith(n);
    else if (n.nodeType === 1) igualar(v, n);
    else if (v.data !== n.data) v.data = n.data;
  });
  a.slice(b.length).forEach((v) => v.remove());
}

export function pon(el, html) {
  const molde = el.cloneNode(false);
  molde.innerHTML = html;
  hijos(el, molde);
}

const cuentas = new WeakMap();
export function contar(el, valor, formato) {
  const c = cuentas.get(el) ?? { v: 0 };
  cancelAnimationFrame(c.id);
  cuentas.set(el, c);
  if (sinMovimiento() || !Number.isFinite(c.v) || document.hidden) {
    c.v = valor;
    el.textContent = formato(valor);
    return;
  }
  const desde = c.v;
  let inicio;
  const paso = (t) => {
    inicio ??= t;
    const x = Math.min(1, (t - inicio) / 600);
    c.v = x < 1 ? desde + (valor - desde) * (1 - (1 - x) ** 3) : valor;
    el.textContent = formato(c.v);
    if (x < 1) c.id = requestAnimationFrame(paso);
  };
  c.id = requestAnimationFrame(paso);
}

export function alVer(el, entra, sale) {
  new IntersectionObserver((l) => l.forEach((x) => (x.isIntersecting ? entra() : sale?.())), { rootMargin: "0px 0px -12% 0px" }).observe(el);
}

export function animarEntradas() {
  if (sinMovimiento()) return;
  const piezas = new Set([...document.querySelectorAll(".grafica,.barra,.gente")].filter((x) => x.id !== "flujo"));
  document.querySelectorAll(".mas,.regla").forEach((x) => piezas.add(x.parentElement));
  const ojo = new IntersectionObserver(
    (l) =>
      l.forEach((x) => {
        if (!x.isIntersecting) return;
        x.target.classList.remove("espera");
        ojo.unobserve(x.target);
      }),
    { rootMargin: "0px 0px -12% 0px" },
  );
  for (const x of piezas) {
    if (x.getClientRects().length && x.getBoundingClientRect().top < innerHeight) continue;
    x.classList.add("entrada", "espera");
    ojo.observe(x);
  }
}

export function tocar(svg, sigue, suelta) {
  const mueve = (e) => sigue(e.clientX - svg.getBoundingClientRect().left);
  svg.onpointermove = mueve;
  svg.onpointerdown = mueve;
  svg.onpointerleave = suelta;
}
