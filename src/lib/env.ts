import { z } from "zod";

const schema = z.object({
  VITE_SUPABASE_URL: z.string().url("VITE_SUPABASE_URL inválida"),
  VITE_SUPABASE_ANON_KEY: z.string().min(20, "VITE_SUPABASE_ANON_KEY ausente"),
});

const parsed = schema.safeParse(import.meta.env);

if (!parsed.success) {
  // Falha cedo e com mensagem clara se faltar configuração.
  throw new Error(
    "Variáveis de ambiente inválidas:\n" +
      parsed.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n"),
  );
}

export const env = parsed.data;
