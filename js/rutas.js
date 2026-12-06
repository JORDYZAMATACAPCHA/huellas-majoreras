'use strict';

import { map } from './mapa.js';

const ARCHIVOS = [
  'ruta1-los-estancos-tetir',
  'ruta2-rio-cabras-puerto-del-rosario',
  'ruta3-casillas-del-angel'
];
const COLORES = { 'Fácil': '#0b5d3b', 'Media': '#8a5a00', 'Difícil': '#8a1c1c' };

const lista = document.getElementById('lista-rutas');
const selDificultad = document.getElementById('filtro-dificultad');
const rango = document.getElementById('filtro-distancia');
const valorDistancia = document.getElementById('valor-distancia');
const conteo = document.getElementById('conteo');
const sinResultados = document.getElementById('sin-resultados');
const avisoMapa = document.getElementById('aviso-mapa');

const rutas = [];
let seleccionada = null;

function avisar(texto) {
  if (avisoMapa) avisoMapa.textContent = texto;
}

function crearHitos(pois) {
  const contenedor = document.createElement('div');

  const titulo = document.createElement('h4');
  titulo.textContent = 'Hitos de la ruta';

  const ol = document.createElement('ol');
  ol.className = 'poi-list';
  for (const poi of pois) {
    const li = document.createElement('li');
    const detalle = poi.descripcion ? `. ${poi.descripcion}` : '';
    li.textContent = `Km ${poi.km}: ${poi.nombre}${detalle}`;
    ol.append(li);
  }

  contenedor.append(titulo, ol);
  return contenedor;
}

function crearTarjeta(datos) {
  const li = document.createElement('li');
  li.className = 'route-card';

  const titulo = document.createElement('h3');
  titulo.textContent = datos.nombre;

  const meta = document.createElement('p');
  meta.className = 'route-meta';
  meta.textContent = `${datos.distancia_km} km · ${datos.desnivel_m} m de desnivel · Dificultad ${datos.dificultad}`;

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'btn';

  li.append(titulo, meta);
  if (Array.isArray(datos.pois) && datos.pois.length > 0) {
    li.append(crearHitos(datos.pois));
  }
  li.append(boton);
  return { item: li, boton };
}

function actualizarBoton(ruta, activo) {
  ruta.boton.textContent = activo ? 'Ocultar ruta del mapa' : 'Ver en el mapa';
  ruta.boton.setAttribute('aria-pressed', String(activo));
  ruta.boton.setAttribute(
    'aria-label',
    activo
      ? `Ocultar del mapa la ruta ${ruta.datos.nombre}`
      : `Ver en el mapa la ruta ${ruta.datos.nombre}`
  );
  ruta.item.classList.toggle('is-selected', activo);
}

function deseleccionar() {
  if (!seleccionada) return;
  map.removeLayer(seleccionada.capa);
  actualizarBoton(seleccionada, false);
  avisar(`Ruta ${seleccionada.datos.nombre} oculta del mapa.`);
  seleccionada = null;
}

function seleccionar(ruta) {
  deseleccionar();
  ruta.capa.addTo(map);
  actualizarBoton(ruta, true);
  seleccionada = ruta;
  map.fitBounds(ruta.capa.getBounds(), { padding: [30, 30] });
  ruta.trazado.openPopup();
  avisar(`Mostrando en el mapa la ruta ${ruta.datos.nombre}.`);
}

function medirRuta(coordenadas, pois) {
  const acumulado = [0];
  for (let i = 1; i < coordenadas.length; i++) {
    const a = [coordenadas[i - 1][1], coordenadas[i - 1][0]];
    const b = [coordenadas[i][1], coordenadas[i][0]];
    acumulado.push(acumulado[i - 1] + map.distance(a, b));
  }
  const aKm = (metros) => Math.round(metros / 100) / 10;
  const hitos = pois.map((poi) => {
    let mejor = 0;
    let menor = Infinity;
    coordenadas.forEach((c, i) => {
      const d = map.distance([poi.lat, poi.lon], [c[1], c[0]]);
      if (d < menor) {
        menor = d;
        mejor = i;
      }
    });
    return { ...poi, km: aKm(acumulado[mejor]) };
  });
  return { distancia_km: aKm(acumulado[acumulado.length - 1]), pois: hitos };
}

function escaparXml(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function crearGpx(datos, coordenadas) {
  const waypoints = (datos.pois || [])
    .map((p) => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${escaparXml(p.nombre)}</name></wpt>`)
    .join('');
  const puntos = coordenadas
    .map((c) => `<trkpt lat="${c[1]}" lon="${c[0]}"></trkpt>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Huellas Majoreras" xmlns="http://www.topografix.com/GPX/1/1">${waypoints}<trk><name>${escaparXml(datos.nombre)}</name><trkseg>${puntos}</trkseg></trk></gpx>`;
}

function descargarGpx(datos, coordenadas) {
  const blob = new Blob([crearGpx(datos, coordenadas)], { type: 'application/gpx+xml' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${datos.id}.gpx`;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}

async function cargarRuta(archivo) {
  const respuesta = await fetch(`data/${archivo}.geojson`);
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  const geo = await respuesta.json();
  const coordenadas = geo.geometry.coordinates;
  const datos = { ...geo.properties, ...medirRuta(coordenadas, geo.properties.pois || []) };

  const trazado = L.geoJSON(geo, {
    style: { color: COLORES[datos.dificultad] || '#0b5d3b', weight: 5 }
  });
  trazado.bindPopup(`<strong>${datos.nombre}</strong><br>${datos.distancia_km} km · ${datos.dificultad}`);

  const marcadores = (datos.pois || []).map((poi) =>
    L.circleMarker([poi.lat, poi.lon], {
      radius: 7,
      color: '#1b1b1b',
      weight: 2,
      fillColor: '#ffbf00',
      fillOpacity: 1
    }).bindTooltip(poi.nombre)
  );
  const hitos = L.featureGroup(marcadores);
  const capa = L.featureGroup([trazado, hitos]);

  const tarjeta = crearTarjeta(datos);

  const botonGpx = document.createElement('button');
  botonGpx.type = 'button';
  botonGpx.className = 'btn btn-secondary';
  botonGpx.textContent = 'Descargar GPX';
  botonGpx.setAttribute('aria-label', `Descargar en GPX la ruta ${datos.nombre}`);
  botonGpx.addEventListener('click', () => descargarGpx(datos, coordenadas));
  tarjeta.item.append(botonGpx);

  const ruta = { datos, trazado, hitos, capa, item: tarjeta.item, boton: tarjeta.boton };
  actualizarBoton(ruta, false);
  ruta.boton.addEventListener('click', () => {
    if (seleccionada === ruta) {
      deseleccionar();
    } else {
      seleccionar(ruta);
    }
  });
  return ruta;
}

function aplicarFiltros() {
  const dificultad = selDificultad.value;
  const maximo = Number(rango.value);
  valorDistancia.textContent = `${maximo} km`;

  let visibles = 0;
  for (const ruta of rutas) {
    const cumple =
      (dificultad === 'todas' || ruta.datos.dificultad === dificultad) &&
      ruta.datos.distancia_km <= maximo;
    ruta.item.hidden = !cumple;
    if (cumple) {
      visibles++;
    } else if (seleccionada === ruta) {
      deseleccionar();
    }
  }

  sinResultados.hidden = visibles > 0;
  conteo.textContent = `${visibles} ${visibles === 1 ? 'ruta encontrada' : 'rutas encontradas'}`;
}

export async function iniciarRutas() {
  const elementos = [];
  for (const archivo of ARCHIVOS) {
    try {
      const ruta = await cargarRuta(archivo);
      rutas.push(ruta);
      elementos.push(ruta.item);
    } catch (error) {
      console.error(`No se pudo cargar la ruta ${archivo}`, error);
      const li = document.createElement('li');
      li.className = 'route-error';
      li.textContent = `No se pudo cargar la ruta ${archivo}.`;
      elementos.push(li);
    }
  }
  lista.replaceChildren(...elementos);
  aplicarFiltros();
}

selDificultad.addEventListener('change', aplicarFiltros);
rango.addEventListener('input', aplicarFiltros);

document.addEventListener('keydown', (evento) => {
  if (evento.key !== 'Escape' || !seleccionada) return;
  const destino = evento.target;
  if (destino instanceof HTMLElement && ['SELECT', 'INPUT'].includes(destino.tagName)) return;
  deseleccionar();
});