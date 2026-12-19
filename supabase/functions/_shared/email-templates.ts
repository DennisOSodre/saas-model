// Templates transacionais em HTML simples (compatível com a maioria dos clientes de e-mail).

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const brl = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

interface Layout {
  title: string;
  paragraphs: string[]; // já escapados
  cta?: { label: string; url: string };
  footnote?: string;
}

function layout({ title, paragraphs, cta, footnote }: Layout): { html: string; text: string } {
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:32px">
      <tr><td>
        <h1 style="margin:0 0 16px;font-size:22px">${esc(title)}</h1>
        ${paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.5">${p}</p>`).join("\n        ")}
        ${
    cta
      ? `<p style="margin:24px 0"><a href="${esc(cta.url)}" style="background:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;display:inline-block;font-weight:bold">${esc(cta.label)}</a></p>
        <p style="margin:0 0 16px;font-size:12px;color:#6b7280;word-break:break-all">Se o botão não funcionar, copie este endereço: ${esc(cta.url)}</p>`
      : ""
  }
        ${footnote ? `<p style="margin:24px 0 0;font-size:12px;color:#6b7280">${esc(footnote)}</p>` : ""}
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const text = [title, ...paragraphs.map(strip), cta ? `${cta.label}: ${cta.url}` : "", footnote ?? ""]
    .filter(Boolean)
    .join("\n\n");
  return { html, text };
}

export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

export function welcomeEmail(p: { name?: string | null; appUrl: string }): Rendered {
  const n = p.name ? esc(p.name) : "";
  return {
    subject: "Bem-vindo(a)!",
    ...layout({
      title: n ? `Bem-vindo(a), ${n}!` : "Bem-vindo(a)!",
      paragraphs: ["Sua conta foi criada com sucesso. Já pode acessar o painel e gerar suas cobranças."],
      cta: { label: "Acessar o painel", url: `${p.appUrl}/dashboard` },
    }),
  };
}

export function signupConfirmationEmail(p: { name?: string | null; confirmUrl: string }): Rendered {
  const n = p.name ? esc(p.name) : "";
  return {
    subject: "Bem-vindo(a)! Confirme seu e-mail",
    ...layout({
      title: n ? `Bem-vindo(a), ${n}!` : "Bem-vindo(a)!",
      paragraphs: ["Falta só um passo: confirme seu e-mail para ativar a conta."],
      cta: { label: "Confirmar e-mail", url: p.confirmUrl },
      footnote: "Se você não criou esta conta, ignore este e-mail.",
    }),
  };
}

export function recoveryEmail(p: { resetUrl: string }): Rendered {
  return {
    subject: "Redefinição de senha",
    ...layout({
      title: "Redefinir sua senha",
      paragraphs: ["Recebemos um pedido para redefinir a senha da sua conta. O link expira em breve."],
      cta: { label: "Criar nova senha", url: p.resetUrl },
      footnote: "Se você não fez este pedido, ignore este e-mail: sua senha continua a mesma.",
    }),
  };
}

export function genericActionEmail(p: { subject: string; title: string; text: string; url: string; label: string }): Rendered {
  return {
    subject: p.subject,
    ...layout({ title: p.title, paragraphs: [esc(p.text)], cta: { label: p.label, url: p.url } }),
  };
}

export function otpEmail(p: { code: string }): Rendered {
  return {
    subject: "Seu código de verificação",
    ...layout({
      title: "Código de verificação",
      paragraphs: [`Use o código abaixo para continuar:`, `<strong style="font-size:24px;letter-spacing:4px">${esc(p.code)}</strong>`],
      footnote: "Se não foi você, ignore este e-mail.",
    }),
  };
}

export function paymentConfirmedEmail(p: { name?: string | null; value: number; method: string; appUrl: string }): Rendered {
  const methods: Record<string, string> = { PIX: "Pix", BOLETO: "Boleto", CREDIT_CARD: "Cartão de crédito" };
  return {
    subject: "Pagamento confirmado",
    ...layout({
      title: "Pagamento confirmado",
      paragraphs: [
        p.name ? `Olá, ${esc(p.name)}!` : "Olá!",
        `Recebemos seu pagamento de <strong>${esc(brl(p.value))}</strong> via ${esc(methods[p.method] ?? p.method)}. Obrigado!`,
      ],
      cta: { label: "Ver pagamentos", url: `${p.appUrl}/payments` },
    }),
  };
}
