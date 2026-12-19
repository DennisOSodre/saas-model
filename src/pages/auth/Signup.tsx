import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

const schema = z
  .object({
    fullName: z.string().trim().min(2, "Informe seu nome"),
    email: z.string().email("E-mail inválido"),
    password: z.string().min(8, "Mínimo de 8 caracteres"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não coincidem" });
type Values = z.infer<typeof schema>;

export default function Signup() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [sent, setSent] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", password: "", confirm: "" },
  });

  const onSubmit = async (v: Values) => {
    try {
      const { needsConfirmation } = await signUp(v.email, v.password, v.fullName);
      if (needsConfirmation) setSent(true);
      else navigate("/dashboard", { replace: true });
    } catch (e) {
      toast({ variant: "destructive", title: "Não foi possível cadastrar", description: (e as Error).message });
    }
  };

  if (sent) {
    return (
      <AuthCard title="Confirme seu e-mail" description="Enviamos um link de confirmação para o seu e-mail.">
        <p className="text-sm text-muted-foreground">
          Clique no link recebido para ativar a conta. Depois,{" "}
          <Link to="/login" className="text-primary hover:underline">
            faça login
          </Link>
          .
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Criar conta"
      description="Comece em poucos segundos"
      footer={
        <>
          Já tem conta?{" "}
          <Link to="/login" className="text-primary hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {(
            [
              ["fullName", "Nome completo", "text", "name"],
              ["email", "E-mail", "email", "email"],
              ["password", "Senha", "password", "new-password"],
              ["confirm", "Confirmar senha", "password", "new-password"],
            ] as const
          ).map(([name, label, type, ac]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{label}</FormLabel>
                  <FormControl>
                    <Input type={type} autoComplete={ac} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Criando…" : "Criar conta"}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}
