# Offset

Use o perfil de projeto `offset_maintainer` quando a pessoa pedir seu uso. Confira o pedido atual antes de alterar a equipe, links ou o grupo. O código da aplicação está em `public/`, `worker/` e `scripts/`. Leia o [guia de manutenção](README.md) antes de começar.

- Preserve as seções Home, Games, About, Team e Community, seus fragmentos de URL e o tema escuro padrão. Mantenha rótulos em inglês, foco visível e navegação por teclado.
- Evite colocar informações pessoais adicionais em código, históricos de teste ou respostas públicas. Receba apenas os campos necessários para a interface. Insira dados externos no DOM por APIs de texto.
- Confira as origens fixas do Roblox, o controle de acesso e a lista de arquivos empacotados em cada mudança de servidor. Nunca acrescente tokens, chaves ou arquivos do ambiente ao pacote.
- Rode `npm run check` e `npm audit`. Confira visualmente as mudanças com `npm run dev`. Documente limitações, testes e o que ficaria pendente para publicação.
