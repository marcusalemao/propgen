/**
 * PropGen — push do PWA.
 *
 * O alerta nasce no banco (função escalar_pendencias). Aqui ele vira
 * notificação no celular de quem assina, via Web Push com VAPID.
 * Se as chaves não estiverem configuradas, nada quebra: o alerta continua
 * aparecendo dentro do app, e este módulo devolve o motivo.
 */
import { buildPushPayload } from "@block65/webcrypto-web-push";

export interface PushEnv {
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

export interface Assinatura {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface Mensagem {
  titulo: string;
  corpo: string;
  url?: string;
  tag?: string;
  urgencia?: string;
  proposta_id?: string;
}

export const pushConfigurado = (env: PushEnv) =>
  Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);

/** Envia uma notificação. Devolve o status do serviço de push. */
export async function enviarPush(env: PushEnv, assinatura: Assinatura, mensagem: Mensagem) {
  if (!pushConfigurado(env)) return { ok: false, status: 0, motivo: "sem chaves VAPID" };

  const payload = await buildPushPayload(
    {
      data: mensagem,
      options: {
        ttl: 3600,
        urgency: mensagem.urgencia === "critica" ? "high" : "normal",
        topic: mensagem.tag || "propgen-pendencia",
      },
    },
    {
      endpoint: assinatura.endpoint,
      expirationTime: null,
      keys: { p256dh: assinatura.p256dh, auth: assinatura.auth },
    },
    {
      subject: env.VAPID_SUBJECT || "mailto:propgen@exemplo.com",
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
    },
  );

  const res = await fetch(assinatura.endpoint, {
    method: payload.method,
    headers: payload.headers,
    body: payload.body,
  });

  return {
    ok: res.ok,
    status: res.status,
    motivo: res.ok ? null : await res.text().catch(() => `HTTP ${res.status}`),
  };
}

/** Monta o texto do aviso a partir da notificação do banco. */
export function mensagemDaNotificacao(n: any): Mensagem {
  return {
    titulo: n.titulo,
    corpo: n.corpo,
    url: `./?origem=app#alertas&proposta=${n.proposta_id}`,
    tag: `propgen-${n.proposta_id}`,
    urgencia: n.urgencia,
    proposta_id: n.proposta_id,
  };
}
