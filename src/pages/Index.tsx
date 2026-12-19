import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export default function Index() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container flex h-16 items-center justify-between">
        <span className="text-lg font-bold">SaaS Model</span>
        <div className="flex gap-2">
          {user ? (
            <Button asChild>
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link to="/login">Entrar</Link>
              </Button>
              <Button asChild>
                <Link to="/signup">Criar conta</Link>
              </Button>
            </>
          )}
        </div>
      </header>
      <main className="container flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          Seu SaaS pronto para receber pagamentos
        </h1>
        <p className="max-w-xl text-muted-foreground">
          Autenticação com Supabase, cobranças Pix, boleto e cartão com Asaas e e-mails transacionais com Resend.
        </p>
        <Button size="lg" asChild>
          <Link to={user ? "/dashboard" : "/signup"}>Começar agora</Link>
        </Button>
      </main>
    </div>
  );
}
