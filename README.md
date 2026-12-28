# Meu Estoque

App de celular para controlar o estoque de produtos Natura, O Boticário e Avon, as clientes com parcelas e os ciclos de pedido.

- Site estático (HTML, CSS e JavaScript), publicado no GitHub Pages.
- Modo claro e escuro (Menu, em Aparência). As cores do escuro ficam em `escuro.css`. Usou uma cor fixa nova? Veja como ela fica no escuro.
- Cor do app (rosa, roxo, azul, verde ou grafite) em `cores.css`. Botão, destaque ou fundo novo deve usar as variáveis `--cor`, `--rose` e `--fundo-*`.
- Login e dados no Supabase. A tabela e as regras de acesso estão em `supabase.sql`.
- O endereço do Supabase e a chave pública ficam em `config.js`.
- Ajuda para quem chega (boas-vindas, primeiros passos e guias) em `guias.js` e `guias.css`. Mudou uma tela? Ajuste o guia dela.
- Vídeos narrados de cada tela em `videos/`, abertos pelo "?" (lista `VIDEOS` em `guias.js`). Não entram no cache do `sw.js`. Regravou? Aumente o `VV`.
- Funciona sem internet: as mudanças ficam no celular e são enviadas quando a conexão volta.
