import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { AuthCard } from "@/components/auth/AuthCard";
import { FullPageSpinner } from "@/components/auth/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

const schema = z
  .object({ password: z.string().min(8, "Mínimo de 8 caracteres"), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não coincidem" });
type Values = z.infer<typeof schema>;

/** O link do e-mail cria uma sessão de recuperação; só então a senha pode ser trocada. */
export default function ResetPassword() {
  const { user, loading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });

  const onSubmit = async (v: Values) => {
    try {
      await updatePassword(v.password);
      toast({ title: "Senha atualizada" });
      navigate("/dashboard", { replace: true });
    } catch (e) {
      toast({ variant: "destructive", title: "Erro", description: (e as Error).message });
    }
  };

  if (loading) return <FullPageSpinner />;

  if (!user) {
    return (
      <AuthCard title="Link inválido ou expirado">
        <p className="text-sm text-muted-foreground">
          Solicite um novo link em{" "}
          <Link to="/forgot-password" className="text-primary hover:underline">
            recuperar senha
          </Link>
          .
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Nova senha" description="Escolha uma nova senha para sua conta.">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {(
            [
              ["password", "Nova senha"],
              ["confirm", "Confirmar senha"],
            ] as const
          ).map(([name, label]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{label}</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Salvando…" : "Salvar senha"}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}
