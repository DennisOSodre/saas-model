---
name: react-frontend
description: Use ao criar ou alterar telas, formulários, rotas, autenticação ou componentes no frontend (React 19, Vite, TypeScript, Tailwind 3, shadcn/ui, React Router, TanStack Query).
---

# Frontend React

## Estrutura e padrões

- Alias `@/` aponta para `src/`. Páginas em `src/pages` (auth em `pages/auth`), rotas declaradas só em `src/App.tsx`.
- **Rotas:** privadas ficam dentro de `<ProtectedRoute />` + `<AppLayout />`; login/cadastro/esqueci-senha dentro de `<PublicOnlyRoute />`. `/reset-password` é **aberta de propósito**: o link do e-mail cria a sessão de recuperação.
- **Auth:** use sempre `useAuth()` (`user`, `loading`, `signIn`, `signUp`, `signOut`, `requestPasswordReset`, `updatePassword`). Não chame `supabase.auth` direto nas páginas. Respeite `loading` antes de decidir redirecionar.
- **Dados:** consultas e mutações via TanStack Query em `src/hooks/` (ex.: `usePayments`). Chame Edge Functions com `supabase.functions.invoke` e extraia a mensagem de erro do corpo da resposta (veja `useCreatePayment`).
- **Env:** `src/lib/env.ts` valida `VITE_*` com Zod e falha cedo. Nova variável pública → adicione ali, em `.env.example` e no `Dockerfile` (`ARG`/`ENV`). Lembre: variáveis `VITE_*` são embutidas no build e **são públicas**.

## Formulários (React Hook Form + Zod 4)

- `zodResolver(schema)` e componentes `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage` de `@/components/ui/form`.
- **Zod 4:** use `z.number({ error: "mensagem" })`; `invalid_type_error` não existe mais. **Não use `z.coerce.number()`** (quebra a inferência do formulário). Para campo numérico: `onChange={(e) => field.onChange(e.target.valueAsNumber)}` e `value={Number.isNaN(field.value) ? "" : field.value}`.
- Erros do servidor: `toast({ variant: "destructive", title, description })` de `@/hooks/use-toast`. Mensagens em português.

## UI

- Componentes shadcn/ui escritos no repositório em `src/components/ui` (config em `components.json`). Prefira reutilizar; ao adicionar um, siga o mesmo padrão (`forwardRef`, `cn`, `cva`).
- Tailwind **v3** com variáveis CSS de tema em `src/index.css` (claro/escuro). Use tokens (`bg-background`, `text-muted-foreground`, `border-input`), não cores soltas.
- Formatação de moeda/data/CPF-CNPJ: `src/lib/format.ts`.

## Cuidados com TypeScript 6

- Não use `baseUrl` no `tsconfig`; o `paths` do alias funciona sem ele.
- `noUnusedLocals`/`noUnusedParameters` estão ligados.

## Antes de concluir

`npm run typecheck && npm run lint && npm run build`. Para mudanças visuais, rode `npm run dev` (porta 8080) e confira no navegador.
