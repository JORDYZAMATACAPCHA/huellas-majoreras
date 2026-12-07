'use strict';

import { map, INICIO } from './mapa.js';

const DISTANCIA_MAXIMA_ENCUADRE = 30000;

const estado = document.getElementById('estado');

let marcadorUsuario = null;
let vigilancia = null;

function mostrarEstado(texto, esError) {
  estado.textContent = texto;
  estado.classList.toggle('is-error', Boolean(esError));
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

      if (!marcadorUsuario) {
        marcadorUsuario = L.circleMarker(punto, {
          radius: 9,
          color: '#1b1b1b',
          weight: 3,
          fillColor: '#ffffff',
          fillOpacity: 1
        }).addTo(map).bindTooltip('Tu posición');
        if (metros <= DISTANCIA_MAXIMA_ENCUADRE) {
          map.fitBounds(map.getBounds().extend(punto), { padding: [40, 40] });
        }
      } else {
        marcadorUsuario.setLatLng(punto);
      }

      mostrarEstado(
        metros <= DISTANCIA_MAXIMA_ENCUADRE
          ? `Estás a ${km} km del Parque Tecnológico.`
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