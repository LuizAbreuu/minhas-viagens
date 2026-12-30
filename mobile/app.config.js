// Completa o app.json. O google-services.json fica fora do git: no EAS ele vem
// da variável de arquivo GOOGLE_SERVICES_JSON; no computador, da pasta mobile/.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
