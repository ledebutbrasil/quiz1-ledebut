# Quiz de Cachos da Ledebut

Repositório oficial de [quiz.ledebut.com.br](https://quiz.ledebut.com.br/). A aplicação é estática e roda no Nginx do serviço `quiz_site` na VPS `takeovers`.

## Alterações e publicação

1. Abra um pull request para a `main`. O CI empacota a versão, testa as quatro perguntas e verifica os três links de checkout com parâmetros de campanha, sem abrir pedidos.
2. Após o merge e o CI da `main`, execute **Actions → Publicar quiz → Run workflow**, selecione `staging` e informe o SHA completo da `main`.
3. Para publicar o mesmo pacote, repita a operação com `production`. Aprove o ambiente e confira o SHA no resultado. O workflow verifica os arquivos públicos e arquiva o pacote na release do GitHub.
4. Para reverter, execute **Actions → Reverter quiz** com o ambiente e o SHA de uma versão já instalada. Depois reconcilie a `main` por pull request.

A estrutura de publicação está em `deploy/`. O Nginx mantém o mount do diretório pai e aponta para uma versão completa. O marcador em `/__quiz-release.json` registra o SHA e os hashes públicos. `deploy/bootstrap.sh` é a instalação administrativa inicial na VPS para configurar staging e o acesso restrito. As chaves privadas são secrets dos ambientes do GitHub. Mudanças de infraestrutura são revisadas por pull request.

O preço da oferta e os links ficam em `quiz-sales.js`. O fluxo e o repasse de parâmetros ficam em `quiz-app.js`.
