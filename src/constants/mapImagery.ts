export const MAPTILER_API_KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY || '';

export const SATELLITE_SOURCE = MAPTILER_API_KEY
    ? {
          type: 'raster',
          tiles: [
              `https://api.maptiler.com/maps/satellite-v4/256/{z}/{x}/{y}.jpg?key=${encodeURIComponent(MAPTILER_API_KEY)}`,
          ],
          tileSize: 256,
          maxzoom: 22,
          attribution:
              '<a href="https://www.maptiler.com/copyright/">© MapTiler</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
      }
    : {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          attribution: 'Imagery © Esri, Vantor, Earthstar Geographics, and the GIS User Community',
      };
