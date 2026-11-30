// Estende o app.json. A chave do Google Maps (Android) vem do ambiente de build
// (ex.: variável/secret do EAS GOOGLE_MAPS_ANDROID_API_KEY), nunca do repositório.
// No Expo Go o mapa funciona sem chave; ela só é exigida em builds próprios do Android.
module.exports = ({ config }) => {
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ...(androidKey ? [['react-native-maps', { androidGoogleMapsApiKey: androidKey }]] : []),
    ],
  };
};
