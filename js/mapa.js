'use strict';

export const INICIO = [28.52365, -13.89290];

const callejero = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Colaboradores de OpenStreetMap</a>'
});

const satelite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  { maxZoom: 18, attribution: 'Tiles &copy; Esri' }
);

export const map = L.map('map', { layers: [callejero], keyboard: true }).setView(INICIO, 12);

L.control.layers({ 'Mapa callejero': callejero, 'Satélite': satelite }).addTo(map);
L.control.scale({ imperial: false }).addTo(map);

L.marker(INICIO, {
  title: 'Parque Tecnológico de Fuerteventura',
  alt: 'Punto de inicio de todas las rutas'
})
  .addTo(map)
  .bindPopup('<strong>Parque Tecnológico de Fuerteventura</strong><br>Punto de inicio de todas las rutas');