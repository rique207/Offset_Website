# Símbolo 3D da Offset

O modelo [offset.glb](../public/brand/offset.glb) é um arquivo glTF 2.0 binário com dois objetos independentes, dois materiais de plástico acetinado. Foi construído com base no [símbolo original](../public/brand/offset-logo.png) da Offset. Não há uma imagem de fundo gerada na capa.

## Geometria

Os contornos externos e internos estão em [scripts/model.mjs](../scripts/model.mjs). Cada ponto contém as coordenadas X e Y na imagem original de 890 por 625 e a medida da curva do canto. O script calcula as faces, o vão central, as laterais e as bordas arredondadas. Após editar o gerador, execute npm run model e npm run check.

## Movimento e acessibilidade

Em telas grandes com ponteiro preciso e recursos suficientes, [site.js](../public/site.js) aguarda a capa aparecer e o navegador ficar livre para carregar o [renderizador](../public/emblem.js). O WebGL 2 calcula projeção, profundidade e iluminação. O cursor controla a inclinação com amortecimento. A animação respeita a preferência de movimento reduzido do sistema e para quando o modelo não está visível.

A capa usa duas imagens fixas do modelo, [rest-dark.webp](../public/brand/rest-dark.webp) e [rest-light.webp](../public/brand/rest-light.webp), uma por tema. No celular, em aparelhos com recursos limitados e com movimento reduzido, o site usa apenas a imagem do tema ativo. Ela também fica visível se o WebGL falhar. Ao mudar o modelo ou a iluminação, atualize as imagens usando o quadro inicial em cada tema, com o fundo transparente e a proporção de 1130 por 930.

## Fotos da equipe

Oito retratos foram fornecidos para a página e convertidos em WebP sem os metadados dos originais. Husky corresponde a husky-dev.png e Sweetyz a Sweetzy.jpg. A marca e o painel institucional vêm do [site da Offset](https://offsetroblox.com/). A fonte Inter inclui a [licença OFL](../public/fonts/OFL.txt).
