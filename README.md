# Quiz de Cachos da Ledebut

Repositório oficial de [quiz.ledebut.com.br](https://quiz.ledebut.com.br/). A aplicação é estática e roda no Nginx do serviço `quiz_site` na VPS `takeovers`.

Para abrir uma prévia local, execute `npm ci` e `npm run build` antes de servir a raiz do repositório. Rode o build novamente após editar o JavaScript do quiz.

## Alterações e publicação

1. Abra um pull request para a `main`. O CI empacota a versão, testa as quatro perguntas e verifica os três links de checkout com parâmetros de campanha, sem abrir pedidos.
2. Após o merge e o CI da `main`, execute **Actions → Publicar quiz → Run workflow**, selecione `staging` e informe o SHA completo da `main`.
3. Para publicar o mesmo pacote, repita a operação com `production`. Aprove o ambiente e confira o SHA no resultado. O workflow verifica os arquivos públicos e arquiva o pacote na release do GitHub.
4. Para reverter, execute **Actions → Reverter quiz** com o ambiente e o SHA de uma versão já instalada. Depois reconcilie a `main` por pull request.

A estrutura de publicação está em `deploy/`. O Nginx de produção mantém o bind mount existente. O HTML servido no domínio e o marcador em `/__quiz-release.json` apontam para `_releases/current`, que é trocado de forma atômica pelo workflow. Os assets usam a URL do SHA e continuam disponíveis para sessões que já abriram o quiz. `nginx.conf` e `docker-compose.yml` descrevem o serviço ativo, e `deploy/nginx.conf` atende os testes e staging. `deploy/bootstrap.sh` configura staging e os acessos restritos. As chaves privadas são secrets dos ambientes do GitHub.

O preço da oferta e os links ficam em `quiz-sales.js`. O fluxo e o repasse de parâmetros ficam em `quiz-app.js`.
