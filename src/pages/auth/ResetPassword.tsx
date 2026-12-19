import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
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
  .object({ password: z.string().min(8, "validation.passwordMin"), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "validation.passwordMismatch" });
type Values = z.infer<typeof schema>;

/** O link do e-mail cria uma sessão de recuperação; só então a senha pode ser trocada. */
export default function ResetPassword() {
  const { t } = useTranslation();
  const { user, loading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });

  const onSubmit = async (v: Values) => {
    try {
      await updatePassword(v.password);
      toast({ title: t("auth.reset.success") });
      navigate("/dashboard", { replace: true });
    } catch (e) {
      toast({ variant: "destructive", title: t("common.error"), description: (e as Error).message });
    }
  };

  if (loading) return <FullPageSpinner />;

  if (!user) {
    return (
      <AuthCard title={t("auth.reset.invalidTitle")}>
        <p className="text-sm text-muted-foreground">{t("auth.reset.invalidBody")}</p>
        <Link to="/forgot-password" className="text-sm text-primary hover:underline">
          {t("auth.reset.requestNew")}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("auth.reset.title")} description={t("auth.reset.description")}>
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {(
            [
              ["password", "auth.reset.newPassword"],
              ["confirm", "auth.confirmPassword"],
            ] as const
          ).map(([name, label]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t(label)}</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? t("auth.reset.submitting") : t("auth.reset.submit")}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}
