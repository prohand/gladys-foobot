// -----------------------------------------------------------------------------
// Multi-language texts shown by the code (action messages, connection status,
// widget contents). Gladys picks the user's language from the object, with
// `en` as the mandatory fallback.
// -----------------------------------------------------------------------------

/**
 * Build a multi-language text.
 * @returns {{ en: string, fr: string, de: string, es: string }}
 */
export function text(en, fr, de, es) {
  return { en, fr, de, es };
}

// Status messages shared by the connection status, the actions and the widget.
export const MESSAGES = {
  NOT_CONFIGURED: text(
    'Fill in your Foobot API key and account email.',
    'Renseignez votre clé d’API Foobot et l’e-mail du compte.',
    'Geben Sie Ihren Foobot-API-Schlüssel und die Konto-E-Mail ein.',
    'Introduzca su clave de API de Foobot y el correo de la cuenta.',
  ),
  AUTH: text(
    'Foobot refused the API key or the email: check the configuration.',
    'Foobot a refusé la clé d’API ou l’e-mail : vérifiez la configuration.',
    'Foobot hat den API-Schlüssel oder die E-Mail abgelehnt: Konfiguration prüfen.',
    'Foobot rechazó la clave de API o el correo: revise la configuración.',
  ),
  QUOTA: text(
    'Daily Foobot API quota reached: readings resume within the hour.',
    'Quota journalier de l’API Foobot atteint : reprise des mesures dans l’heure.',
    'Tageskontingent der Foobot-API erreicht: Messungen in einer Stunde wieder.',
    'Cuota diaria de la API de Foobot alcanzada: las lecturas vuelven en una hora.',
  ),
  NOT_FOUND: text(
    'Foobot does not know this device or account.',
    'Foobot ne connaît pas cet appareil ou ce compte.',
    'Foobot kennt dieses Gerät oder Konto nicht.',
    'Foobot no conoce este dispositivo o esta cuenta.',
  ),
  UNREACHABLE: text(
    'The Foobot cloud cannot be reached, retrying at the next refresh.',
    'Le cloud Foobot est injoignable, nouvel essai au prochain rafraîchissement.',
    'Die Foobot-Cloud ist nicht erreichbar, neuer Versuch bei der nächsten Abfrage.',
    'La nube de Foobot no responde, se reintentará en la próxima actualización.',
  ),
};
