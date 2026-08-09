import type { ExpoConfig } from "expo/config";

// Configuración de la app. En TypeScript y no en `app.json` porque varios valores salen del
// entorno, y porque los comentarios de este archivo explican decisiones que deciden si la App Store
// acepta o rechaza el binario.

const IDENTIFICADOR = "com.rentadevehiculos.app";

const config: ExpoConfig = {
  name: "Renta de Vehículos",
  slug: "renta-de-vehiculos",
  version: "1.0.0",
  orientation: "portrait",
  scheme: "rentadevehiculos",
  userInterfaceStyle: "automatic",

  ios: {
    bundleIdentifier: IDENTIFICADOR,
    supportsTablet: false,

    infoPlist: {
      // Textos de permiso. Apple los lee: un texto genérico del tipo "esta app usa la cámara" es
      // rechazo. Tienen que decir PARA QUÉ, en el idioma del usuario, y coincidir con lo que la
      // política de privacidad promete.
      NSCameraUsageDescription:
        "Usamos la cámara para que tomes las fotos de tu vehículo y la foto de tu documento de identidad.",
      NSPhotoLibraryUsageDescription:
        "Accedemos a tus fotos para que elijas las imágenes de tu vehículo y de tu documento de identidad.",

      // Solo HTTPS estándar, sin criptografía propia. Declararlo evita el trámite de export
      // compliance en cada subida a App Store Connect.
      ITSAppUsesNonExemptEncryption: false,
    },

    // Deliberadamente NO se declaran permisos de ubicación, contactos, micrófono ni notificaciones.
    // El modelo de datos no tiene coordenadas, así que pedir ubicación sería un permiso sin uso —y
    // eso sí es motivo de rechazo bajo la guideline 5.1.1—. Menos permisos es además menos que
    // declarar en las nutrition labels.
  },

  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-image-picker",
      {
        // El plugin genera los mismos textos que arriba; se repiten aquí porque si divergen, el que
        // acaba en el binario es el del plugin.
        photosPermission:
          "Accedemos a tus fotos para que elijas las imágenes de tu vehículo y de tu documento de identidad.",
        cameraPermission:
          "Usamos la cámara para que tomes las fotos de tu vehículo y la foto de tu documento de identidad.",
      },
    ],
    // Sign in with Apple es OBLIGATORIO (guideline 4.8) porque la app ofrece login con Google. Este
    // plugin activa la capability en el proyecto nativo; sin ella el botón compila pero falla al
    // pulsarlo.
    "expo-apple-authentication",
    [
      "@stripe/stripe-react-native",
      {
        // Sin Apple Pay por ahora: habilitarlo exige un merchant ID configurado en el portal de
        // Apple, y sin cuenta de desarrollador todavía no existe. El PaymentSheet funciona igual
        // con tarjeta.
        enableGooglePay: false,
      },
    ],
  ],

  experiments: {
    typedRoutes: true,
  },
};

export default config;
