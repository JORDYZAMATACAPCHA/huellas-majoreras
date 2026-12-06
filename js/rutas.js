'use strict';

import { map } from './mapa.js';

const ARCHIVOS = [
  'ruta1-los-estancos-tetir',
  'ruta2-rio-cabras-puerto-del-rosario',
  'ruta3-casillas-del-angel'
];
const COLORES = { 'Fácil': '#0b5d3b', 'Media': '#8a5a00', 'Difícil': '#8a1c1c' };

const capaRutas = L.layerGroup().addTo(map);
const lista = document.getElementById('lista-rutas');
const selDificultad = document.getElementById('filtro-dificultad');
const rango = document.getElementById('filtro-distancia');
const valorDistancia = document.getElementById('valor-distancia');
const conteo = document.getElementById('conteo');
const sinResultados = document.getElementById('sin-resultados');

const rutas = [];
let seleccionada = null;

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
  ruta.boton.textContent = activo ? 'Quitar hitos del mapa' : 'Ver en el mapa';
  ruta.boton.setAttribute(
    'aria-label',
    activo
      ? `Quitar los hitos de la ruta ${ruta.datos.nombre} del mapa`
      : `Ver en el mapa la ruta ${ruta.datos.nombre}`
  );
}

function deseleccionar() {
  if (!seleccionada) return;
  map.removeLayer(seleccionada.hitos);
  actualizarBoton(seleccionada, false);
  seleccionada = null;
}

function seleccionar(ruta) {
  deseleccionar();
  ruta.hitos.addTo(map);
  actualizarBoton(ruta, true);
  seleccionada = ruta;
  map.fitBounds(L.featureGroup([ruta.trazado, ruta.hitos]).getBounds(), { padding: [30, 30] });
  ruta.trazado.openPopup();
}

function puntoEnRuta(coordenadas, km, kmFinal) {
  const tramos = [];
  let total = 0;
  for (let i = 1; i < coordenadas.length; i++) {
    const a = [coordenadas[i - 1][1], coordenadas[i - 1][0]];
    const b = [coordenadas[i][1], coordenadas[i][0]];
    const largo = map.distance(a, b);
    tramos.push({ a, b, largo });
    total += largo;
  }
  let objetivo = Math.min(Math.max(km / kmFinal, 0), 1) * total;
  for (const t of tramos) {
    if (objetivo <= t.largo) {
      const f = t.largo === 0 ? 0 : objetivo / t.largo;
      return [t.a[0] + (t.b[0] - t.a[0]) * f, t.a[1] + (t.b[1] - t.a[1]) * f];
    }
    objetivo -= t.largo;
  }
  return tramos[tramos.length - 1].b;
}

async function cargarRuta(archivo) {
  const respuesta = await fetch(`data/${archivo}.geojson`);
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  const geo = await respuesta.json();
  const datos = geo.properties;

  const trazado = L.geoJSON(geo, {
    style: { color: COLORES[datos.dificultad] || '#0b5d3b', weight: 5 }
  });
  trazado.bindPopup(`<strong>${datos.nombre}</strong><br>${datos.distancia_km} km · ${datos.dificultad}`);

  const coords = geo.geometry.coordinates;
  const kmFinal = Math.max(0, ...(datos.pois || []).map((p) => p.km));
  const marcadores = (datos.pois || []).map((poi) => {
    const punto = coords.length >= 2 && kmFinal > 0
      ? puntoEnRuta(coords, poi.km, kmFinal)
      : [poi.lat, poi.lon];
    return L.circleMarker(punto, {
      radius: 7,
      color: '#1b1b1b',
      weight: 2,
      fillColor: '#ffbf00',
      fillOpacity: 1
    }).bindTooltip(poi.nombre);
  });
  const hitos = L.featureGroup(marcadores);

  const tarjeta = crearTarjeta(datos);
  const ruta = { datos, trazado, hitos, item: tarjeta.item, boton: tarjeta.boton };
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
      capaRutas.addLayer(ruta.trazado);
      visibles++;
    } else {
      if (seleccionada === ruta) deseleccionar();
      capaRutas.removeLayer(ruta.trazado);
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