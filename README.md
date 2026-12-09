# DayVet-Gestão

Sistema web (SPA) para gestão operacional e clínica de pet shops e clínicas veterinárias, com controle de acesso por perfil (**RBAC**), agenda por categoria de atendimento, cadastro de tutores e pets, prontuário clínico, relatórios analíticos e modo demonstração offline para portfólio.

## Demo online (GitHub Pages)

- **Portal de apresentação:** https://ralph-zlt.github.io/Agendau_2/
- **Aplicação interativa (Modo Demo):** https://ralph-zlt.github.io/Agendau_2/dayvet/

> No GitHub Pages, o sistema inicia automaticamente em **Modo Demonstração (`localStorage`)**, com dados dinâmicos gerados em relação ao dia atual e botão **"Resetar dados demo"** na barra superior. Para conectar ao backend Supabase real, utilize `?modo=real` na URL ou configure `modoDados: "real"` em `dayvet/config.js`.

## Perfis de teste disponíveis (RBAC)

Na tela de login, basta clicar em qualquer um dos três cartões de **Acesso rápido por perfil (1 clique)** para entrar diretamente no ambiente demo (ou utilizar os identificadores abaixo com a senha `Veterin@ria`, ou atalho numérico `1`, `2`, `3`):

| Perfil | Nome | Usuário | CPF | Escopo RBAC |
|---|---|---|---|---|
| **Admin** | Raphael Dias | `raphael_dias` | `111.111.111-11` | Acesso completo: dashboard financeiro, agenda, tutores/pets, módulo clínico, relatórios e gestão de usuários |
| **Veterinário** | Dra. Laís (`CRMV-SP 00000`) | `lais_vet` | `222.222.222-22` | Agenda do dia, consultas e vacinas, receitas, vacinação, tipos de vacina e anexos clínicos (sem módulo financeiro) |
| **Recepção · Funcionário** | Douglas | `douglas_funcionario` | `333.333.333-33` | Cadastro/edição/arquivamento de tutores, cadastro de pets, catálogo de raças e agenda somente leitura (sem módulo clínico) |

## Funcionalidades do modo demonstração

- **Persistência local (`localStorage`)**: criações, edições, arquivamentos, conclusões de consultas e alterações de configuração permanecem salvos no navegador entre recarregamentos.
- **Seed dinâmico em PT-BR**: agendamentos para hoje, amanhã, semana atual, últimos 7 dias e mês anterior para manter gráficos, KPIs e histórico sempre populados.
- **Reset instantâneo**: botão **"Resetar dados demo"** restaura o estado inicial no `localStorage`.
- **Simulação local completa**: anexos clínicos e criação de novos usuários funcionam localmente com feedback visual na interface, sem exigir Supabase ativo ou Edge Functions.
- **Temas claro e escuro**: **Light Mode** clínico como tema padrão (`#F6F9F9` / `#0F766E`) e opção secundária de **Dark Mode** em slate sóbrio (`#0F172A` / `#1E293B`).

## Stack e arquitetura

- **Frontend:** HTML5, CSS3 (design tokens por variáveis CSS), JavaScript vanilla, Tailwind CSS (CDN), Lucide Icons e Chart.js.
- **Backend opcional / Produção:** Supabase (Auth, Postgres com RLS, Storage privado e Edge Function `admin-criar-usuario`).
- **Estrutura principal:**
  - `dayvet/index.html` — Estrutura SPA (tela de login split-screen, app shell com sidebar, abas e modais).
  - `dayvet/styles.css` — Design system clínico (light mode padrão + dark mode slate, badges por categoria/status).
  - `dayvet/config.js` — Configuração pública (`modoDados`, chaves públicas do Supabase).
  - `dayvet/regras.js` — Regras de negócio puras sem DOM (arquivamento/exclusão de tutor, normalização de login, assinatura com CRMV).
  - `dayvet/persistencia.js` — Adaptadores Supabase + motor completo do modo demonstração em `localStorage`.
  - `dayvet/script.js` — Controlador da aplicação, RBAC, gráficos Chart.js e fluxos de UI.
  - `site/index.html` — Landing page publicada na raiz do GitHub Pages.
  - `supabase/` — Migrations SQL (`0001..0006`), Edge Function e testes SQL de RLS.
  - `tests/` — Testes estáticos, unitários e de regressão em Node.js.

## Como rodar localmente

Por ser uma SPA estática sem etapa obrigatória de build, basta servir a raiz do repositório com qualquer servidor HTTP local:

```bash
git clone https://github.com/Ralph-zlt/Agendau_2.git
cd Agendau_2
python3 -m http.server 8080
```

Depois acesse `http://localhost:8080/dayvet/` (ou `http://localhost:8080/` para ver o portal).

## Testes automatizados

Requer Node.js v18+ (testado em v22):

```bash
node tests/estatico.mjs          # Sintaxe JS, IDs no HTML, handlers e modais
node tests/unit/regras.mjs       # Regras de negócio puras (dayvet/regras.js)
node tests/unit/persistencia.mjs # Adaptadores Supabase + modo demo localStorage
node tests/regressao/run.mjs     # Suíte de regressão (requer Playwright para 09 e 10)
```
