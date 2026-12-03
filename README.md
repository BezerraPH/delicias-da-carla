# Delícias da Carla Confeitaria (`@deliciasdacarla82`)

Aplicação web completa para encomenda de bolos e tortas artesanais, desenvolvida com **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** e **Supabase**.

## Funcionalidades

### Loja / Montagem de Pedido (`/`)
- Fluxo guiado em 5 etapas (Wizard) com resumo de preço em tempo real:
  1. **Produto e Peso:** seleção de produto ativo e peso rápido (`1 kg` a `3 kg`) ou campo livre a partir de `1 kg`.
  2. **Massa:** opções ativas carregadas do Supabase.
  3. **Sabor / Recheio:** agrupados por subcategoria (*Tradicional*, *Especial*, *Premium*) com cálculo automático (`peso_kg * preco`).
  4. **Cobertura e Adicionais:** exibição da cobertura padrão inclusa e seleção múltipla de adicionais (`fixo`, `incluso`, `por_kg` ou `sob_consulta` com tag `"Taxa a combinar"`).
  5. **Finalização e WhatsApp:** registro automático na tabela `pedidos`, montagem dinâmica da mensagem a partir de `configuracoes` (`whatsapp_numero` e `mensagem_padrao`) e abertura direta no WhatsApp.

### Painel Administrativo (`/admin`)
- Autenticação via `supabase.auth.signInWithPassword` e logout seguro.
- **Vendas e Movimentação:** cards de faturamento, total de pedidos, ticket médio e pendentes; filtro por status e busca; visualização detalhada; alteração rápida de status e edição do `valor_final`.
- **Gerenciar Cardápio:** CRUD completo em `opcoes_catalogo` com filtro por categoria, ativação/desativação rápida e ordenação.
- **Mensagem Padrão e WhatsApp:** edição de `whatsapp_numero` e `mensagem_padrao` com botões clicáveis de placeholders e pré-visualização ao vivo.

## Configuração Local

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env.local` e preencha as credenciais do seu projeto Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
4. Acesse [http://localhost:3000](http://localhost:3000) (loja) e [http://localhost:3000/admin](http://localhost:3000/admin) (painel).

## Deploy na Vercel

1. Suba o repositório para o GitHub (o `.gitignore` já protege `.env.local` mantendo `.env.example`).
2. Importe o repositório na Vercel.
3. Adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` em **Settings > Environment Variables**.
4. Faça o deploy.
