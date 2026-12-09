// Email sending service interface communicating with the SMTP backend

export interface SendEmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendEmailResult {
  success: boolean;
  delivered?: boolean;
  simulated?: boolean;
  message?: string;
  error?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  try {
    const res = await fetch("/api/send-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(options),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        success: false,
        error: err.error || `HTTP error ${res.status}`,
      };
    }

    const data: SendEmailResult = await res.json();
    return data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn("[EmailService] Failed to send email via API endpoint:", message);
    return {
      success: false,
      error: message,
    };
  }
}
