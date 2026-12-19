import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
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
    fullName: z.string().trim().min(2, "validation.nameRequired"),
    email: z.string().email("validation.invalidEmail"),
    password: z.string().min(8, "validation.passwordMin"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "validation.passwordMismatch" });
type Values = z.infer<typeof schema>;

export default function Signup() {
  const { t } = useTranslation();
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
      toast({ variant: "destructive", title: t("auth.signup.errorTitle"), description: (e as Error).message });
    }
  };

  if (sent) {
    return (
      <AuthCard title={t("auth.signup.confirmTitle")} description={t("auth.signup.confirmDescription")}>
        <p className="text-sm text-muted-foreground">{t("auth.signup.confirmBody")}</p>
        <Link to="/login" className="text-sm text-primary hover:underline">
          {t("auth.signup.goToLogin")}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("auth.signup.title")}
      description={t("auth.signup.description")}
      footer={
        <>
          {t("auth.signup.haveAccount")}{" "}
          <Link to="/login" className="text-primary hover:underline">
            {t("auth.signup.loginLink")}
          </Link>
        </>
      }
    >
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {(
            [
              ["fullName", "auth.signup.fullName", "text", "name"],
              ["email", "auth.email", "email", "email"],
              ["password", "auth.password", "password", "new-password"],
              ["confirm", "auth.confirmPassword", "password", "new-password"],
            ] as const
          ).map(([name, label, type, ac]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t(label)}</FormLabel>
                  <FormControl>
                    <Input type={type} autoComplete={ac} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? t("auth.signup.submitting") : t("auth.signup.submit")}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}
