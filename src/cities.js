// Ciudades de referencia: buscador sin conexión, nombres de lugares y amaneceres.
// [nombre, país, lat, lng]
export const CITIES = [
  ['Madrid', 'España', 40.4168, -3.7038], ['Barcelona', 'España', 41.3874, 2.1686], ['Valencia', 'España', 39.4699, -0.3763],
  ['Sevilla', 'España', 37.3891, -5.9845], ['Zaragoza', 'España', 41.6488, -0.8891], ['Málaga', 'España', 36.7213, -4.4214],
  ['Bilbao', 'España', 43.263, -2.935], ['Palma', 'España', 39.5696, 2.6502], ['Las Palmas de Gran Canaria', 'España', 28.1235, -15.4363],
  ['Santa Cruz de Tenerife', 'España', 28.4636, -16.2518], ['Murcia', 'España', 37.9922, -1.1307], ['Alicante', 'España', 38.3452, -0.481],
  ['Valladolid', 'España', 41.6523, -4.7245], ['Vigo', 'España', 42.2406, -8.7207], ['A Coruña', 'España', 43.3623, -8.4115],
  ['Granada', 'España', 37.1773, -3.5986], ['Oviedo', 'España', 43.3614, -5.8494], ['Santander', 'España', 43.4623, -3.8099],
  ['Pamplona', 'España', 42.8125, -1.6458], ['San Sebastián', 'España', 43.3183, -1.9812], ['Salamanca', 'España', 40.9701, -5.6635],
  ['Córdoba', 'España', 37.8882, -4.7794], ['Cádiz', 'España', 36.527, -6.2886], ['Toledo', 'España', 39.8628, -4.0273],
  ['Badajoz', 'España', 38.8794, -6.9707], ['Logroño', 'España', 42.4627, -2.445], ['Santiago de Compostela', 'España', 42.8782, -8.5448],
  ['Lisboa', 'Portugal', 38.7223, -9.1393], ['Oporto', 'Portugal', 41.1579, -8.6291], ['París', 'Francia', 48.8566, 2.3522],
  ['Marsella', 'Francia', 43.2965, 5.3698], ['Lyon', 'Francia', 45.764, 4.8357], ['Toulouse', 'Francia', 43.6047, 1.4442],
  ['Londres', 'Reino Unido', 51.5074, -0.1278], ['Mánchester', 'Reino Unido', 53.4808, -2.2426], ['Edimburgo', 'Reino Unido', 55.9533, -3.1883],
  ['Dublín', 'Irlanda', 53.3498, -6.2603], ['Ámsterdam', 'Países Bajos', 52.3676, 4.9041], ['Bruselas', 'Bélgica', 50.8503, 4.3517],
  ['Berlín', 'Alemania', 52.52, 13.405], ['Múnich', 'Alemania', 48.1351, 11.582], ['Fráncfort', 'Alemania', 50.1109, 8.6821],
  ['Hamburgo', 'Alemania', 53.5511, 9.9937], ['Zúrich', 'Suiza', 47.3769, 8.5417], ['Ginebra', 'Suiza', 46.2044, 6.1432],
  ['Viena', 'Austria', 48.2082, 16.3738], ['Roma', 'Italia', 41.9028, 12.4964], ['Milán', 'Italia', 45.4642, 9.19],
  ['Nápoles', 'Italia', 40.8518, 14.2681], ['Venecia', 'Italia', 45.4408, 12.3155], ['Atenas', 'Grecia', 37.9838, 23.7275],
  ['Estambul', 'Turquía', 41.0082, 28.9784], ['Ankara', 'Turquía', 39.9334, 32.8597], ['Copenhague', 'Dinamarca', 55.6761, 12.5683],
  ['Estocolmo', 'Suecia', 59.3293, 18.0686], ['Oslo', 'Noruega', 59.9139, 10.7522], ['Helsinki', 'Finlandia', 60.1699, 24.9384],
  ['Reikiavik', 'Islandia', 64.1466, -21.9426], ['Varsovia', 'Polonia', 52.2297, 21.0122], ['Praga', 'Chequia', 50.0755, 14.4378],
  ['Budapest', 'Hungría', 47.4979, 19.0402], ['Bucarest', 'Rumanía', 44.4268, 26.1025], ['Kiev', 'Ucrania', 50.4501, 30.5234],
  ['Moscú', 'Rusia', 55.7558, 37.6173], ['San Petersburgo', 'Rusia', 59.9343, 30.3351], ['Novosibirsk', 'Rusia', 55.0084, 82.9357],
  ['Vladivostok', 'Rusia', 43.1155, 131.8855], ['Murmansk', 'Rusia', 68.9585, 33.0827], ['Yakutsk', 'Rusia', 62.0355, 129.6755],
  ['Rabat', 'Marruecos', 34.0209, -6.8416], ['Casablanca', 'Marruecos', 33.5731, -7.5898], ['Marrakech', 'Marruecos', 31.6295, -7.9811],
  ['Argel', 'Argelia', 36.7538, 3.0588], ['Túnez', 'Túnez', 36.8065, 10.1815], ['El Cairo', 'Egipto', 30.0444, 31.2357],
  ['Dakar', 'Senegal', 14.7167, -17.4677], ['Lagos', 'Nigeria', 6.5244, 3.3792], ['Accra', 'Ghana', 5.6037, -0.187],
  ['Kinsasa', 'R. D. del Congo', -4.4419, 15.2663], ['Nairobi', 'Kenia', -1.2921, 36.8219], ['Adís Abeba', 'Etiopía', 9.03, 38.74],
  ['Jartum', 'Sudán', 15.5007, 32.5599], ['Luanda', 'Angola', -8.839, 13.2894], ['Johannesburgo', 'Sudáfrica', -26.2041, 28.0473],
  ['Ciudad del Cabo', 'Sudáfrica', -33.9249, 18.4241], ['Antananarivo', 'Madagascar', -18.8792, 47.5079], ['Dar es-Salam', 'Tanzania', -6.7924, 39.2083],
  ['Riad', 'Arabia Saudí', 24.7136, 46.6753], ['Dubái', 'Emiratos Árabes Unidos', 25.2048, 55.2708], ['Doha', 'Catar', 25.2854, 51.531],
  ['Teherán', 'Irán', 35.6892, 51.389], ['Bagdad', 'Irak', 33.3152, 44.3661], ['Tel Aviv', 'Israel', 32.0853, 34.7818],
  ['Karachi', 'Pakistán', 24.8607, 67.0011], ['Delhi', 'India', 28.7041, 77.1025], ['Bombay', 'India', 19.076, 72.8777],
  ['Bangalore', 'India', 12.9716, 77.5946], ['Calcuta', 'India', 22.5726, 88.3639], ['Daca', 'Bangladés', 23.8103, 90.4125],
  ['Katmandú', 'Nepal', 27.7172, 85.324], ['Colombo', 'Sri Lanka', 6.9271, 79.8612], ['Almaty', 'Kazajistán', 43.222, 76.8512],
  ['Pekín', 'China', 39.9042, 116.4074], ['Shanghái', 'China', 31.2304, 121.4737], ['Cantón', 'China', 23.1291, 113.2644],
  ['Hong Kong', 'China', 22.3193, 114.1694], ['Chengdú', 'China', 30.5728, 104.0668], ['Urumchi', 'China', 43.8256, 87.6168],
  ['Ulán Bator', 'Mongolia', 47.8864, 106.9057], ['Seúl', 'Corea del Sur', 37.5665, 126.978], ['Tokio', 'Japón', 35.6762, 139.6503],
  ['Osaka', 'Japón', 34.6937, 135.5023], ['Sapporo', 'Japón', 43.0618, 141.3545], ['Taipéi', 'Taiwán', 25.033, 121.5654],
  ['Manila', 'Filipinas', 14.5995, 120.9842], ['Hanói', 'Vietnam', 21.0278, 105.8342], ['Ho Chi Minh', 'Vietnam', 10.8231, 106.6297],
  ['Bangkok', 'Tailandia', 13.7563, 100.5018], ['Kuala Lumpur', 'Malasia', 3.139, 101.6869], ['Singapur', 'Singapur', 1.3521, 103.8198],
  ['Yakarta', 'Indonesia', -6.2088, 106.8456], ['Bali', 'Indonesia', -8.3405, 115.092], ['Port Moresby', 'Papúa Nueva Guinea', -9.4438, 147.1803],
  ['Sídney', 'Australia', -33.8688, 151.2093], ['Melbourne', 'Australia', -37.8136, 144.9631], ['Brisbane', 'Australia', -27.4698, 153.0251],
  ['Perth', 'Australia', -31.9505, 115.8605], ['Darwin', 'Australia', -12.4634, 130.8456], ['Alice Springs', 'Australia', -23.698, 133.8807],
  ['Auckland', 'Nueva Zelanda', -36.8485, 174.7633], ['Suva', 'Fiyi', -18.1248, 178.4501], ['Honolulu', 'Estados Unidos', 21.3069, -157.8583],
  ['Anchorage', 'Estados Unidos', 61.2181, -149.9003], ['Vancouver', 'Canadá', 49.2827, -123.1207], ['Seattle', 'Estados Unidos', 47.6062, -122.3321],
  ['San Francisco', 'Estados Unidos', 37.7749, -122.4194], ['Los Ángeles', 'Estados Unidos', 34.0522, -118.2437], ['Las Vegas', 'Estados Unidos', 36.1699, -115.1398],
  ['Phoenix', 'Estados Unidos', 33.4484, -112.074], ['Denver', 'Estados Unidos', 39.7392, -104.9903], ['Dallas', 'Estados Unidos', 32.7767, -96.797],
  ['Houston', 'Estados Unidos', 29.7604, -95.3698], ['Chicago', 'Estados Unidos', 41.8781, -87.6298], ['Atlanta', 'Estados Unidos', 33.749, -84.388],
  ['Miami', 'Estados Unidos', 25.7617, -80.1918], ['Washington', 'Estados Unidos', 38.9072, -77.0369], ['Nueva York', 'Estados Unidos', 40.7128, -74.006],
  ['Boston', 'Estados Unidos', 42.3601, -71.0589], ['Toronto', 'Canadá', 43.6532, -79.3832], ['Montreal', 'Canadá', 45.5017, -73.5673],
  ['Calgary', 'Canadá', 51.0447, -114.0719], ['Winnipeg', 'Canadá', 49.8951, -97.1384], ['Nuuk', 'Groenlandia', 64.1814, -51.6941],
  ['Ciudad de México', 'México', 19.4326, -99.1332], ['Guadalajara', 'México', 20.6597, -103.3496], ['Monterrey', 'México', 25.6866, -100.3161],
  ['Cancún', 'México', 21.1619, -86.8515], ['Guatemala', 'Guatemala', 14.6349, -90.5069], ['San José', 'Costa Rica', 9.9281, -84.0907],
  ['Panamá', 'Panamá', 8.9824, -79.5199], ['La Habana', 'Cuba', 23.1136, -82.3666], ['Santo Domingo', 'República Dominicana', 18.4861, -69.9312],
  ['San Juan', 'Puerto Rico', 18.4655, -66.1057], ['Caracas', 'Venezuela', 10.4806, -66.9036], ['Bogotá', 'Colombia', 4.711, -74.0721],
  ['Medellín', 'Colombia', 6.2442, -75.5812], ['Quito', 'Ecuador', -0.1807, -78.4678], ['Guayaquil', 'Ecuador', -2.1709, -79.9224],
  ['Lima', 'Perú', -12.0464, -77.0428], ['Cuzco', 'Perú', -13.5319, -71.9675], ['La Paz', 'Bolivia', -16.4897, -68.1193],
  ['Santa Cruz de la Sierra', 'Bolivia', -17.8146, -63.1561], ['Manaos', 'Brasil', -3.119, -60.0217], ['Belém', 'Brasil', -1.4558, -48.4902],
  ['Recife', 'Brasil', -8.0476, -34.877], ['Salvador de Bahía', 'Brasil', -12.9777, -38.5016], ['Brasilia', 'Brasil', -15.8267, -47.9218],
  ['Río de Janeiro', 'Brasil', -22.9068, -43.1729], ['São Paulo', 'Brasil', -23.5505, -46.6333], ['Asunción', 'Paraguay', -25.2637, -57.5759],
  ['Montevideo', 'Uruguay', -34.9011, -56.1645], ['Buenos Aires', 'Argentina', -34.6037, -58.3816], ['Córdoba (Argentina)', 'Argentina', -31.4201, -64.1888],
  ['Mendoza', 'Argentina', -32.8895, -68.8458], ['Santiago de Chile', 'Chile', -33.4489, -70.6693], ['Antofagasta', 'Chile', -23.6509, -70.3975],
  ['Punta Arenas', 'Chile', -53.1638, -70.9171], ['Ushuaia', 'Argentina', -54.8019, -68.303],
  ['Lubumbashi', 'R. D. del Congo', -11.6876, 27.5026], ['Kisangani', 'R. D. del Congo', 0.5153, 25.191], ['Bangui', 'República Centroafricana', 4.3947, 18.5582],
  ['Yamena', 'Chad', 12.1348, 15.0557], ['Niamey', 'Níger', 13.5116, 2.1254], ['Bamako', 'Malí', 12.6392, -8.0029], ['Tombuctú', 'Malí', 16.7666, -3.0026],
  ['Agadez', 'Níger', 16.9742, 7.9865], ['Kano', 'Nigeria', 12.0022, 8.592], ['Yuba', 'Sudán del Sur', 4.8594, 31.5713], ['Mogadiscio', 'Somalia', 2.0469, 45.3182],
  ['Harare', 'Zimbabue', -17.8252, 31.0335], ['Lusaka', 'Zambia', -15.3875, 28.3228], ['Gaborone', 'Botsuana', -24.6282, 25.9231], ['Windhoek', 'Namibia', -22.5609, 17.0658],
  ['Maputo', 'Mozambique', -25.9692, 32.5732], ['Tamanrasset', 'Argelia', 22.785, 5.5228], ['Trípoli', 'Libia', 32.8872, 13.1913], ['Kufra', 'Libia', 24.1997, 23.2905],
  ['Porto Velho', 'Brasil', -8.7612, -63.9004], ['Cuiabá', 'Brasil', -15.601, -56.0974], ['Iquitos', 'Perú', -3.7437, -73.2516], ['Fortaleza', 'Brasil', -3.7319, -38.5267],
  ['Lhasa', 'China', 29.652, 91.1721], ['Kabul', 'Afganistán', 34.5553, 69.2075], ['Taskent', 'Uzbekistán', 41.2995, 69.2401], ['Krasnoyarsk', 'Rusia', 56.0153, 92.8932],
  ['Irkutsk', 'Rusia', 52.2869, 104.305], ['Norilsk', 'Rusia', 69.3558, 88.1893], ['Omsk', 'Rusia', 54.9885, 73.3242], ['Magadán', 'Rusia', 59.5612, 150.8301],
  ['Petropávlovsk-Kamchatski', 'Rusia', 53.0452, 158.6483], ['Mascate', 'Omán', 23.588, 58.3829], ['Saná', 'Yemen', 15.3694, 44.191],
  ['Kalgoorlie', 'Australia', -30.7489, 121.4658], ['Townsville', 'Australia', -19.259, 146.8169], ['Hobart', 'Australia', -42.8821, 147.3272],
  ['Papeete', 'Tahití', -17.5516, -149.5585], ['Isla de Pascua', 'Chile', -27.1127, -109.3497], ['Guam', 'Estados Unidos', 13.4443, 144.7937],
  ['Galápagos', 'Ecuador', -0.9538, -90.9656], ['Ponta Delgada', 'Azores (Portugal)', 37.7412, -25.6756], ['Praia', 'Cabo Verde', 14.933, -23.5133],
  ['Bermudas', 'Reino Unido', 32.2949, -64.7814], ['Malé', 'Maldivas', 4.1755, 73.5093], ['Port Louis', 'Mauricio', -20.1609, 57.5012],
  ['Victoria', 'Seychelles', -4.6191, 55.4513], ['Nouméa', 'Nueva Caledonia', -22.2758, 166.458], ['Apia', 'Samoa', -13.8333, -171.75],
  ['Fairbanks', 'Estados Unidos', 64.8378, -147.7164], ['Yellowknife', 'Canadá', 62.454, -114.3718], ['Iqaluit', 'Canadá', 63.7467, -68.517],
  ['Longyearbyen', 'Svalbard (Noruega)', 78.2232, 15.6267], ['Stanley', 'Islas Malvinas', -51.6977, -57.8517], ['Santa Elena', 'Reino Unido', -15.9387, -5.7168],
];

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const LIST = CITIES.map(([name, country, lat, lng]) => ({ name, country, lat, lng, key: norm(name) }));

export function searchCities(q, max = 6) {
  const k = norm(q);
  if (!k) return [];
  return LIST.filter((c) => c.key.includes(k))
    .sort((a, b) => (a.key.startsWith(k) ? 0 : 1) - (b.key.startsWith(k) ? 0 : 1) || a.key.length - b.key.length)
    .slice(0, max);
}

const D2R = Math.PI / 180;
export function distKm(lat1, lng1, lat2, lng2) {
  const a = Math.sin(((lat2 - lat1) * D2R) / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(((lng2 - lng1) * D2R) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function nearestCity(lat, lng) {
  let best = null;
  let bd = Infinity;
  for (const c of LIST) {
    const d = distKm(lat, lng, c.lat, c.lng);
    if (d < bd) { bd = d; best = c; }
  }
  return { city: best, km: bd };
}

function oceanName(lat, lng) {
  if (lat > 66) return 'el océano Ártico';
  if (lat < -60) return 'el océano Antártico';
  if (lng > 25 && lng < 115 && lat < 24) return 'el océano Índico';
  if (lng > -100 && lng < -60 && lat > 8 && lat < 30) return 'el mar Caribe';
  if (lng >= -70 && lng <= 25) return 'el océano Atlántico';
  return 'el océano Pacífico';
}

// Descripción breve de un punto: "cerca de Lima (Perú)" o "el océano Pacífico".
export function describePlace(lat, lng) {
  const { city, km } = nearestCity(lat, lng);
  if (km < 120) return `${city.name} (${city.country})`;
  if (km < 1100) return `a ${Math.round(km / 10) * 10} km de ${city.name} (${city.country})`;
  return oceanName(lat, lng);
}

export function cityList() {
  return LIST;
}
