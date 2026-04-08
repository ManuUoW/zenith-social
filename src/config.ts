import 'dotenv/config';

export interface Config {
  port: number;
  nodeEnv: string;
  ownerWhatsapp: string;
  whatsapp: {
    accessToken: string;
    phoneNumberId: string;
    verifyToken: string;
  };
  supabase: {
    url: string;
    serviceKey: string;
  };
  gemini: {
    apiKey: string;
  };
  late: {
    apiKey: string;
  };
  picsart: {
    apiKey: string;
  };
}

function optionalEnv(name: string, defaultValue: string = ''): string {
  return process.env[name] || defaultValue;
}

export function loadConfig(): Config {
  return {
    port: parseInt(optionalEnv('PORT', '3000'), 10),
    nodeEnv: optionalEnv('NODE_ENV', 'development'),
    ownerWhatsapp: optionalEnv('OWNER_WHATSAPP'),
    whatsapp: {
      accessToken: optionalEnv('WHATSAPP_ACCESS_TOKEN'),
      phoneNumberId: optionalEnv('WHATSAPP_PHONE_NUMBER_ID'),
      verifyToken: optionalEnv('WHATSAPP_VERIFY_TOKEN', 'zenith-webhook-verify'),
    },
    supabase: {
      url: optionalEnv('SUPABASE_URL'),
      serviceKey: optionalEnv('SUPABASE_SERVICE_KEY'),
    },
    gemini: {
      apiKey: optionalEnv('GEMINI_API_KEY'),
    },
    late: {
      apiKey: optionalEnv('LATE_API_KEY'),
    },
    picsart: {
      apiKey: optionalEnv('PICSART_API_KEY'),
    },
  };
}
