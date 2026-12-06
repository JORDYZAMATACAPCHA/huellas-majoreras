'use strict';

const INICIO = [28.52365, -13.89290];
const ARCHIVOS = [
  'ruta1-los-estancos-tetir',
  'ruta2-rio-cabras-puerto-del-rosario',
  'ruta3-casillas-del-angel'
];
const COLORES = { 'Fácil': '#0b5d3b', 'Media': '#8a5a00', 'Difícil': '#8a1c1c' };

const callejero = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Colaboradores de OpenStreetMap</a>'
});

const satelite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  { maxZoom: 18, attribution: 'Tiles &copy; Esri' }
);

const map = L.map('map', { layers: [callejero], keyboard: true }).setView(INICIO, 12);

L.control.layers({ 'Mapa callejero': callejero, 'Satélite': satelite }).addTo(map);
L.control.scale({ imperial: false }).addTo(map);

L.marker(INICIO, {
  title: 'Parque Tecnológico de Fuerteventura',
  alt: 'Punto de inicio de todas las rutas'
})
  .addTo(map)
  .bindPopup('<strong>Parque Tecnológico de Fuerteventura</strong><br>Punto de inicio de todas las rutas');

const capaRutas = L.layerGroup().addTo(map);
const lista = document.getElementById('lista-rutas');
const selDificultad = document.getElementById('filtro-dificultad');
const rango = document.getElementById('filtro-distancia');
const valorDistancia = document.getElementById('valor-distancia');
const conteo = document.getElementById('conteo');
const sinResultados = document.getElementById('sin-resultados');
const estado = document.getElementById('estado');
const btnUbicacion = document.getElementById('btn-ubicacion');

const rutas = [];

function crearTarjeta(datos, capa) {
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
  boton.textContent = 'Ver en el mapa';
  boton.setAttribute('aria-label', `Ver en el mapa la ruta ${datos.nombre}`);
  boton.addEventListener('click', () => {
    map.fitBounds(capa.getBounds(), { padding: [30, 30] });
    capa.openPopup();
  });

  li.append(titulo, meta, boton);
  return li;
}

async function cargarRuta(archivo) {
  const respuesta = await fetch(`data/${archivo}.geojson`);
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  const geo = await respuesta.json();
  const datos = geo.properties;

  const capa = L.geoJSON(geo, {
    style: { color: COLORES[datos.dificultad] || '#0b5d3b', weight: 5 }
  });
  capa.bindPopup(`<strong>${datos.nombre}</strong><br>${datos.distancia_km} km · ${datos.dificultad}`);

  return { datos, capa, item: crearTarjeta(datos, capa) };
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
      capaRutas.addLayer(ruta.capa);
      visibles++;
    } else {
      capaRutas.removeLayer(ruta.capa);
    }
  }

  sinResultados.hidden = visibles > 0;
  conteo.textContent = `${visibles} ${visibles === 1 ? 'ruta encontrada' : 'rutas encontradas'}`;
}

async function iniciar() {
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

let marcadorUsuario = null;
let vigilancia = null;

function mostrarEstado(texto, esError) {
  estado.textContent = texto;
  estado.classList.toggle('is-error', Boolean(esError));
}

function iniciarGeolocalizacion() {
  if (!('geolocation' in navigator)) {
    mostrarEstado('Tu navegador no admite geolocalización.', true);
    return;
  }
  if (vigilancia !== null) return;

  mostrarEstado('Buscando tu ubicación…');

  vigilancia = navigator.geolocation.watchPosition(
    (posicion) => {
      const punto = [posicion.coords.latitude, posicion.coords.longitude];
      if (!marcadorUsuario) {
        marcadorUsuario = L.circleMarker(punto, {
          radius: 9,
          color: '#1b1b1b',
          weight: 3,
          fillColor: '#ffbf00',
          fillOpacity: 1
        }).addTo(map).bindTooltip('Tu posición');
        map.fitBounds(L.latLngBounds([punto, INICIO]), { padding: [40, 40] });
      } else {
        marcadorUsuario.setLatLng(punto);
      }
      const km = (map.distance(punto, INICIO) / 1000).toFixed(2);
      mostrarEstado(`Estás a ${km} km del Parque Tecnológico.`);
    },
    (error) => {
      navigator.geolocation.clearWatch(vigilancia);
      vigilancia = null;
      if (error.code === error.PERMISSION_DENIED) {
        mostrarEstado('Has rechazado el permiso de ubicación. La página sigue funcionando sin él.', true);
      } else {
        mostrarEstado('No se pudo obtener tu ubicación. Inténtalo de nuevo.', true);
      }
    },
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
  );
}

selDificultad.addEventListener('change', aplicarFiltros);
rango.addEventListener('input', aplicarFiltros);
btnUbicacion.addEventListener('click', iniciarGeolocalizacion);

iniciar();