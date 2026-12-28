const FIN = 0xfffffffa;

function libro(b) {
  if (b.readUInt32BE(0) !== 0xd0cf11e0) throw new Error("No es un fichero de Excel");
  const tam = 1 << b.readUInt16LE(30);
  const sector = (n) => b.subarray((n + 1) * tam, (n + 2) * tam);
  const porSector = tam / 4;
  const indices = [];
  for (let i = 0; i < 109; i++) indices.push(b.readUInt32LE(76 + i * 4));
  for (let s = b.readUInt32LE(68); s < FIN; ) {
    const d = sector(s);
    for (let i = 0; i < porSector - 1; i++) indices.push(d.readUInt32LE(i * 4));
    s = d.readUInt32LE(tam - 4);
  }
  const tabla = indices.filter((n) => n < FIN).map(sector);
  const siguiente = (n) => tabla[Math.floor(n / porSector)].readUInt32LE((n % porSector) * 4);
  const cadena = (n) => {
    const trozos = [];
    for (; n < FIN; n = siguiente(n)) {
      if (trozos.length > b.length / tam) throw new Error("Fichero de Excel dañado");
      trozos.push(sector(n));
    }
    return Buffer.concat(trozos);
  };
  const carpeta = cadena(b.readUInt32LE(48));
  for (let p = 0; p < carpeta.length; p += 128) {
    const nombre = carpeta.toString("utf16le", p, p + Math.max(0, carpeta.readUInt16LE(p + 64) - 2));
    if (nombre === "Workbook") return cadena(carpeta.readUInt32LE(p + 116)).subarray(0, carpeta.readUInt32LE(p + 120));
  }
  throw new Error("El fichero de Excel no tiene libro");
}

function textos(trozos) {
  let t = 0;
  let p = 8;
  const saltar = (n) => {
    while (n > 0) {
      if (p === trozos[t].length) [t, p] = [t + 1, 0];
      const k = Math.min(n, trozos[t].length - p);
      p += k;
      n -= k;
    }
  };
  const total = trozos[0].readUInt32LE(4);
  const lista = [];
  while (lista.length < total) {
    if (p === trozos[t].length) [t, p] = [t + 1, 0];
    let faltan = trozos[t].readUInt16LE(p);
    const marcas = trozos[t][p + 2];
    p += 3;
    let extra = 0;
    if (marcas & 8) {
      extra += trozos[t].readUInt16LE(p) * 4;
      p += 2;
    }
    if (marcas & 4) {
      extra += trozos[t].readUInt32LE(p);
      p += 4;
    }
    let ancho = 1 + (marcas & 1);
    let texto = "";
    while (faltan > 0) {
      if (p === trozos[t].length) {
        t++;
        ancho = 1 + (trozos[t][0] & 1);
        p = 1;
      }
      const n = Math.min(faltan, Math.floor((trozos[t].length - p) / ancho));
      texto += trozos[t].toString(ancho === 2 ? "utf16le" : "latin1", p, p + n * ancho);
      p += n * ancho;
      faltan -= n;
    }
    saltar(extra);
    lista.push(texto);
  }
  return lista;
}

export function filas(fichero) {
  const b = libro(fichero);
  const salida = [];
  let trozos = null;
  let lista = [];
  for (let p = 0; p + 4 <= b.length; ) {
    const tipo = b.readUInt16LE(p);
    const datos = b.subarray(p + 4, p + 4 + b.readUInt16LE(p + 2));
    p += 4 + datos.length;
    if (tipo === 0xfc) trozos = [datos];
    else if (tipo === 0x3c && trozos) trozos.push(datos);
    else {
      if (trozos) lista = textos(trozos);
      trozos = null;
      if (tipo === 0xfd) (salida[datos.readUInt16LE(0)] ??= [])[datos.readUInt16LE(2)] = lista[datos.readUInt32LE(6)];
      else if (tipo === 0x203) (salida[datos.readUInt16LE(0)] ??= [])[datos.readUInt16LE(2)] = String(datos.readDoubleLE(6));
    }
  }
  return salida;
}
