'use strict';

import { iniciarRutas } from './rutas.js';
import { iniciarGeolocalizacion } from './geolocalizacion.js';

document.getElementById('btn-ubicacion').addEventListener('click', iniciarGeolocalizacion);

iniciarRutas();