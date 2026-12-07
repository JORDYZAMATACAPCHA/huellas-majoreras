'use strict';

import { map, INICIO } from './mapa.js';

const DISTANCIA_MAXIMA_ENCUADRE = 30000;

const estado = document.getElementById('estado');
const enlaceLlegar = document.getElementById('enlace-llegar');

let marcadorUsuario = null;
let lineaHastaInicio = null;
let vigilancia = null;

function mostrarEstado(texto, esError) {
  estado.textContent = texto;
  estado.classList.toggle('is-error', Boolean(esError));
}

function actualizarCaminoAlInicio(punto, cerca) {
  if (enlaceLlegar) {
    enlaceLlegar.href =
      'https://www.google.com/maps/dir/?api=1&travelmode=walking' +
      `&origin=${punto[0]},${punto[1]}&destination=${INICIO[0]},${INICIO[1]}`;
    enlaceLlegar.hidden = false;
  }

  if (!cerca) {
    if (lineaHastaInicio) {
      map.removeLayer(lineaHastaInicio);
      lineaHastaInicio = null;
    }
    return;
  }
  if (!lineaHastaInicio) {
    lineaHastaInicio = L.polyline([punto, INICIO], {
      color: '#1b1b1b',
      weight: 3,
      dashArray: '8 8',
      interactive: false
    }).addTo(map);
  } else {
    lineaHastaInicio.setLatLngs([punto, INICIO]);
  }
}

export function iniciarGeolocalizacion() {
  if (!('geolocation' in navigator)) {
    mostrarEstado('Tu navegador no admite geolocalización.', true);
    return;
  }
  if (vigilancia !== null) return;

  mostrarEstado('Buscando tu ubicación…');

  vigilancia = navigator.geolocation.watchPosition(
    (posicion) => {
      const punto = [posicion.coords.latitude, posicion.coords.longitude];
      const metros = map.distance(punto, INICIO);
      const km = (metros / 1000).toFixed(2);
      const cerca = metros <= DISTANCIA_MAXIMA_ENCUADRE;

      if (!marcadorUsuario) {
        marcadorUsuario = L.circleMarker(punto, {
          radius: 9,
          color: '#1b1b1b',
          weight: 3,
          fillColor: '#ffffff',
          fillOpacity: 1
        }).addTo(map).bindTooltip('Tu posición');
        if (cerca) {
          map.fitBounds(map.getBounds().extend(punto), { padding: [40, 40] });
        }
      } else {
        marcadorUsuario.setLatLng(punto);
      }

      actualizarCaminoAlInicio(punto, cerca);

            mostrarEstado(
        cerca
          ? `Estás a ${km} km del Parque Tecnológico. La línea discontinua es en línea recta; para el camino real usa "Cómo llegar".`
          : `Estás a ${km} km del Parque Tecnológico, fuera de la zona de las rutas. El mapa no se mueve.`
      );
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