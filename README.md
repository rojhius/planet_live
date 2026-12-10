# Planeta en vivo

Globo terráqueo 3D con datos reales en directo:

- **Vuelos**: todos los aviones en el aire ahora mismo (OpenSky Network), orientados según su rumbo y con su posición estimada entre actualizaciones.
- **Terremotos** de las últimas 24 horas (USGS), con altura y color según la magnitud y ondas en los más recientes.
- **Estaciones espaciales** (ISS y Tiangong) calculadas en tiempo real a partir de sus órbitas, con el recorrido de la próxima hora y media.
- **Starlink**: miles de satélites calculados en segundo plano (Web Worker).
- **Incendios activos** de las últimas 24 horas (NASA FIRMS).
- **Alertas de desastres** en curso: ciclones, inundaciones, volcanes, sequías (GDACS).
- **Nubes del día**: la foto real de la Tierra tomada ayer por el satélite VIIRS (NASA GIBS).
- **Día y noche**: la luz del sol en este momento, con las luces de las ciudades en el lado nocturno.
- **¿Qué pasa sobre tu cabeza?**: busca tu ciudad (o usa tu ubicación) y verás los aviones que pasan cerca, cuándo podrás ver la ISS a simple vista y lo que ocurre en los alrededores.
- **Piloto automático**: recorre solo lo más interesante del momento con titulares. Arranca tras un minuto sin tocar nada.

Se puede pulsar cualquier avión, terremoto o satélite para ver su ficha y seguirlo con la cámara.

## Desarrollo

```bash
npm install
npm run dev      # sin las funciones /api (se usan las alternativas directas)
npx vercel dev   # con las funciones /api
```

## Publicación en Vercel

Importa el repositorio en Vercel: detecta Vite automáticamente y publica las funciones de la carpeta `api/`.

Opcional, pero recomendado: crea una cuenta gratuita en OpenSky Network, genera un *API client* en tu página de cuenta y añade estas variables de entorno en Vercel para tener vuelos más actualizados:

- `OPENSKY_CLIENT_ID`
- `OPENSKY_CLIENT_SECRET`

Sin ellas funciona igual, pero los vuelos se refrescan cada 15 minutos (entre medias la app mueve los aviones según su velocidad y rumbo).

## Créditos

Datos: OpenSky Network, USGS, NASA FIRMS, NASA GIBS, GDACS, CelesTrak, Open-Meteo (buscador). Texturas de la Tierra: NASA (vía three-globe).
