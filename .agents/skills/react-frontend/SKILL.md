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

## Idiomas (i18n)

O app é multilíngue: **pt** (padrão), **en**, **es**, **fr**, **de**, **it** e **zh**, com `i18next` + `react-i18next`.

- Traduções em `src/i18n/locales/<código>.ts`. `pt.ts` é a base e define o tipo `Translation`; os outros arquivos são tipados com ele, então **faltar uma chave em qualquer idioma quebra o `typecheck`**.
- **Nenhum texto visível fixo no código.** Use `const { t } = useTranslation()` e `t("area.chave")`. Texto novo → adicione a chave nos **7** arquivos.
- **Validação (Zod):** a mensagem do schema é a **chave** (ex.: `z.string().email("validation.invalidEmail")`); o `FormMessage` traduz na exibição. Assim a mensagem muda de idioma sem recriar o schema.
- Formulários usam `noValidate`: sem isso o navegador mostra a própria bolha de validação, no idioma do navegador, em vez da mensagem traduzida.
- Datas e moeda: `formatCurrency`/`formatDate` (`src/lib/format.ts`) usam o idioma atual; o valor continua em **BRL**.
- O seletor é `<LanguageSwitcher />` (cabeçalho do app, home e telas de auth). A escolha fica em `localStorage` (`lang`); sem escolha, vale o idioma do navegador, e se não for suportado, português.
- Novo idioma: crie `locales/<código>.ts`, registre em `LANGUAGES` e em `resources` (`src/i18n/index.ts`) e traduza também o README (`README.<código>.md` + barra de idiomas).
- **Fora do escopo do app:** os e-mails (Edge Functions) e as mensagens de erro vindas do Supabase/Asaas continuam no idioma original do servidor.

## Cuidados com TypeScript 6

- Não use `baseUrl` no `tsconfig`; o `paths` do alias funciona sem ele.
- `noUnusedLocals`/`noUnusedParameters` estão ligados.

## Antes de concluir

`npm run typecheck && npm run lint && npm run build`. Para mudanças visuais, rode `npm run dev` (porta 8080) e confira no navegador.
