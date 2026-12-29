# Símbolo 3D da Offset

O modelo [offset.glb](../public/brand/offset.glb) é um arquivo glTF 2.0 binário com dois objetos independentes, 6.974 triângulos e dois materiais metálicos. Foi construído com base no [símbolo original](../public/brand/offset-logo.png) da Offset. Não há uma imagem de fundo gerada na capa.

## Geometria

Os contornos externos e internos estão em [scripts/model.mjs](../scripts/model.mjs). Cada ponto contém as coordenadas X e Y na imagem original de 890 por 625 e a medida da curva do canto. O script calcula as faces, o vão central, as laterais chanfradas e o friso rebaixado. Após editar o gerador, execute npm run model e npm run check.

## Movimento e acessibilidade

O [renderizador](../public/emblem.js) carrega o próprio GLB e usa WebGL 2 para calcular projeção, profundidade e reflexos a cada quadro. O cursor controla a inclinação com amortecimento. Há uma entrada curta, flutuação leve, reflexo móvel e uma órbita discreta. O controle no canto da peça permite pausar e retomar o movimento. A animação começa pausada com a preferência de movimento reduzido e para quando o modelo não está visível.

Sem WebGL, o navegador projeta os contornos incluídos no mesmo arquivo em Canvas 2D, com iluminação simplificada. Se o arquivo não carregar, a página conserva a marca plana original. Em telas de toque o movimento autônomo evita interferir no gesto de rolagem.

## Fotos da equipe

Oito retratos foram fornecidos para a página e convertidos em WebP sem os metadados dos originais. Husky corresponde a husky-dev.png e Sweetyz a Sweetzy.jpg. A marca e o painel institucional vêm do [site da Offset](https://offsetroblox.com/). A fonte Inter inclui a [licença OFL](../public/fonts/OFL.txt).
