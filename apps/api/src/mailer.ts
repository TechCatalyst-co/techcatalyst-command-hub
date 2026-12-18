import { Resend } from "resend";
import type { Logger } from "pino";

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface Mailer {
  send(email: Email): Promise<void>;
}

export function resendMailer(apiKey: string, from: string, logger: Logger): Mailer {
  const resend = new Resend(apiKey);
  return {
    async send(email) {
      const { error } = await resend.emails.send({ from, ...email });
      if (error) {
        logger.error({ err: error, to: email.to, subject: email.subject }, "email send failed");
        throw new Error("Email delivery failed");
      }
    },
  };
}

/** Development/test mailer: logs instead of sending and keeps an outbox. */
export function memoryMailer(logger?: Logger): Mailer & { outbox: Email[] } {
  const outbox: Email[] = [];
  return {
    outbox,
    async send(email) {
      outbox.push(email);
      logger?.info({ to: email.to, subject: email.subject, text: email.text }, "email (not sent)");
    },
  };
}
