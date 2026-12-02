# Offset Studio website

Site em inglês, responsivo e monocromático. O ficheiro index.html é autocontido, com os logótipos fornecidos incorporados. Abre-o no browser para visualizar o design, sem precisar de instalar nada. A versão local não apresenta estatísticas reais nem avatares da equipa porque necessita das APIs no servidor.

## Publicar gratuitamente na Vercel
1. Extrai o ZIP e coloca a pasta num repositório GitHub (ou usa a CLI da Vercel).
2. Em https://vercel.com/new importa o repositório; seleciona framework **Other**, sem build command e sem output directory personalizado.
3. Faz Deploy. A função `/api/stats` deve ser disponibilizada automaticamente pela Vercel.
4. Testa a rota `/api/stats` no domínio publicado. Se o Roblox bloquear ou limitar pedidos da Vercel, o site mostrará um estado de indisponibilidade, sem fabricar contagens.

Para desenvolvimento local com Node.js 20+ e npm: `npx vercel dev`.

## Dados
- Grupo Roblox: 244968556 (CashCow Collective), fornecido como grupo oficial da Offset.
- API: lista todos os jogos públicos do grupo, consulta visitas/jogadores e thumbnails, soma as visitas e jogadores e obtém o número de membros do grupo. Atualização no browser de 60 em 60 segundos enquanto a página está visível. Cache no servidor/CDN.
- As estatísticas abrangem os jogos públicos retornados pelo grupo, não jogos privados ou de outros grupos.
- Vyrn, RIK e Zit usam avatares oficiais do Roblox, resolvidos por username pela rota `/api/team` (lovevyrn, rikdevv, ZitDex). IdkDen mantém as iniciais. Quando o Roblox não disponibiliza a imagem ou o site é aberto diretamente por ficheiro, é mostrado um ícone neutro. Testa `/api/team` após a publicação. Os cargos “Co” foram interpretados como “Co-owner”. Para mudar nomes/cargos/links, procura as constantes `team`, `social` e `CONFIG` no HTML.
- As imagens e contagens reais dependem da disponibilidade da API pública Roblox. Não foi possível confirmar a ligação à API no ambiente de criação. Não são incluídos números fictícios nem jogos inventados.

### Offline avatar cache (V5)
On Windows, extract the ZIP and run `ATUALIZAR-AVATARES.bat` (Python 3 required). This fetches the three Roblox profile headshots and embeds them directly in `index.html`. The same HTML can then be opened locally or deployed to Vercel. Run again to refresh the saved images. If the Roblox API is unreachable, the updater reports an error and does not invent an avatar. The hosted version still attempts `/api/team`, with the saved images as fallback.
