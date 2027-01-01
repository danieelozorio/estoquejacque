// Ajuda para quem está chegando: tour de boas-vindas, primeiros passos e guias passo a passo.
// O app.js chama window.criarGuias(ctx) e usa o que ela devolve.
(function () {
  "use strict";

  // Cada guia: k = chave, ic = ícone do app, passos (aceita <b>), dica opcional,
  // ir = botão no fim (ação do app + tela onde ela acontece).
  const GUIAS = [
    { g: "Para começar", k: "produto", ic: "box", t: "Cadastrar um produto", d: "Coloque no app o que você tem em casa",
      passos: ["Em <b>Estoque</b>, toque em <b>+ Produto</b>.", "Digite um pedaço do nome. Se o produto aparecer na lista, toque nele e a marca já vem certa.", "Coloque a <b>quantidade</b>, o <b>preço de custo</b> (quanto você pagou por um) e o <b>preço de venda</b>.", "Se for de outra marca, como Eudora, escolha <b>Outra marca</b> e diga qual é. Ela ganha um botão no Estoque.", "Se quiser, tire uma foto. Depois toque em <b>Salvar produto</b>."],
      dica: "Em \"Avisar quando tiver\" você escolhe com quantas unidades o app avisa que está acabando.", ir: { act: "novo-produto", tab: "estoque", t: "Cadastrar produto" } },
    { g: "Para começar", k: "lista", ic: "list", t: "Cadastrar vários produtos de uma vez", d: "Marque numa lista tudo o que você tem em casa",
      passos: ["Em <b>Estoque</b>, toque em <b>Cadastrar em lista</b>.", "Escolha a marca e toque na <b>linha</b> para abrir os produtos dela. Se preferir, procure pelo nome.", "Toque no <b>+</b> uma vez para cada unidade. Para números grandes, toque no número e digite.", "Se já tiver o produto, o app mostra quantos tem e com quantos vai ficar. O número <b>soma</b>, não troca.", "Toque em <b>Salvar</b>. Depois, se quiser, coloque os preços de custo e de venda."],
      dica: "Pode parar no meio: o que você marcou fica guardado neste aparelho até salvar. Se um produto não estiver na lista, escreva o nome dele na busca.", ir: { act: "lista", tab: "estoque", t: "Cadastrar em lista" } },
    { g: "Para começar", k: "valor", ic: "chart", t: "Ver quanto vale o seu estoque", d: "O valor total do que você tem em casa",
      passos: ["Abra <b>Estoque</b>. O <b>valor total</b> fica no quadro de cima, somando o preço de venda de todas as unidades.", "Embaixo dele, veja <b>quanto você pagou</b> e o <b>lucro previsto</b> se vender tudo.", "Se aparecer o aviso amarelo, toque nele para colocar os preços que faltam."],
      dica: "O valor muda sozinho quando você vende ou coloca mais produtos.", ir: { act: "go", tab: "estoque", t: "Ver meu estoque" } },
    { g: "Para começar", k: "foto", ic: "camera", t: "Preencher por foto", d: "O app lê o pedido, a nota ou a ficha",
      passos: ["No <b>Início</b>, toque em <b>Preencher por foto</b>.", "Escolha o que tem na foto: produtos, ficha de cliente ou gasto.", "Tire a foto com boa luz e o papel reto, ou escolha uma da galeria.", "Confira o que o app leu, corrija o que precisar e salve."],
      dica: "Letra impressa e print de tela funcionam melhor. Letra de mão pode sair com erros.", ir: { act: "ler-foto", tab: "inicio", t: "Preencher por foto" } },
    { g: "Para começar", k: "instalar", ic: "phone", t: "Deixar o app na tela do celular", d: "Para abrir por um ícone, como os outros",
      passos: ["Abra o <b>Menu</b>, no canto de cima do Início.", "Toque em <b>Instalar app</b>.", "Siga os passos que aparecem. Eles mudam conforme o aparelho."],
      ir: { act: "instalar", t: "Ver como instalar" } },

    { g: "Vendas e clientes", k: "venda", ic: "bag", t: "Registrar uma venda", d: "O estoque baixa sozinho",
      passos: ["Toque no botão rosa <b>Vender</b>, no meio do menu de baixo.", "Escolha o produto e a quantidade. O valor vem do preço cadastrado, e você pode mudar.", "Em <b>Para quem?</b>, escolha a cliente. Para não anotar ninguém, deixe em venda avulsa.", "Se escolheu uma cliente, marque como ela vai pagar: <b>Pagou agora</b>, <b>Deve o total</b> ou <b>Em parcelas</b>.", "Confira o resumo e toque em <b>Confirmar venda</b>."],
      dica: "Cliente nova? Escolha \"+ Cliente nova\" ali mesmo e escreva o nome.", ir: { act: "vender", t: "Registrar venda" } },
    { g: "Vendas e clientes", k: "cliente", ic: "people", t: "Cadastrar uma cliente", d: "Com telefone, aniversário e o que ela já deve",
      passos: ["Em <b>Clientes</b>, toque em <b>+ Cliente</b>.", "Escreva o nome. O número de cadastro já vem preenchido.", "Coloque o <b>telefone</b> e o <b>aniversário</b> para o app te lembrar e abrir o WhatsApp pronto.", "Se ela já está te devendo, preencha o <b>Valor em aberto</b>.", "Toque em <b>Salvar cliente</b>."],
      ir: { act: "novo-cliente", tab: "clientes", t: "Cadastrar cliente" } },
    { g: "Vendas e clientes", k: "receber", ic: "cash", t: "Receber um pagamento", d: "O valor todo ou só uma parte",
      passos: ["Em <b>Clientes</b>, toque no nome de quem pagou.", "Toque em <b>Registrar pagamento</b>.", "Coloque quanto ela pagou. Pode ser qualquer valor, mesmo diferente da parcela.", "Escolha o dia em que ela pagou e confirme. O que falta continua anotado."],
      dica: "Errou? Na ficha da cliente, em \"Pagamentos recebidos\", toque em Desfazer.", ir: { act: "go", tab: "clientes", t: "Abrir clientes" } },
    { g: "Vendas e clientes", k: "nivel", ic: "trophy", t: "Níveis das clientes", d: "Bronze, Prata, Ouro e Diamante",
      passos: ["Toda cliente começa no <b>Bronze</b>.", "Em <b>Clientes</b>, o app sugere quem subir ou descer, pelo valor comprado e por pagar em dia.", "Toque em <b>Subir</b> ou <b>Descer</b> para aceitar, ou em <b>deixar como está</b>.", "Para escolher por conta própria, abra a cliente e toque em <b>Mudar</b>."],
      dica: "Os valores de cada nível ficam em \"Ajustar\".", ir: { act: "go", tab: "clientes", t: "Abrir clientes" } },
    { g: "Vendas e clientes", k: "inad", ic: "alert", t: "Cobrar quem está devendo", d: "A lista de inadimplência",
      passos: ["No <b>Início</b>, toque em <b>Inadimplência</b>.", "Toque em <b>Cadastrar inadimplente</b> e procure a cliente, ou digite os dados.", "Coloque o valor e desde quando ela deve, e salve.", "Com o telefone preenchido, <b>Cobrar</b> abre o WhatsApp com a mensagem pronta.", "Quando ela pagar, toque em <b>Recebi</b>."],
      ir: { act: "ver-inad", t: "Abrir inadimplência" } },

    { g: "Dinheiro e prazos", k: "caixa", ic: "wallet", t: "Acompanhar o caixa", d: "Quanto entrou no dia e no mês",
      passos: ["No <b>Início</b>, toque em <b>Caixa de hoje</b>.", "Pagamentos de clientes e vendas à vista já entram sozinhos.", "Para o que entrou por fora, toque em <b>+ Entrada</b>.", "No fim do mês, toque em <b>Fechar o mês</b> para guardar o total."],
      ir: { act: "go", tab: "caixa", t: "Abrir o caixa" } },
    { g: "Dinheiro e prazos", k: "boleto", ic: "boleto", t: "Anotar um boleto", d: "O app avisa antes de vencer",
      passos: ["Em <b>Boletos</b>, toque em <b>+ Boleto</b>.", "Coloque o que é, o valor e o vencimento.", "Se for parcelado, preencha a parcela, como <b>1 de 5</b>. O app pode anotar as próximas também.", "Cole o código de barras se quiser copiar na hora de pagar.", "Quando pagar, toque em <b>Paguei</b>."],
      ir: { act: "novo-boleto", tab: "boletos", t: "Anotar boleto" } },
    { g: "Dinheiro e prazos", k: "ciclo", ic: "cal", t: "Colocar as datas do ciclo", d: "Para não perder o prazo do pedido",
      passos: ["Em <b>Ciclos</b>, toque em <b>+ Ciclo</b>.", "Escolha a marca e escreva o nome, como <b>Ciclo 18</b>.", "Coloque o dia em que começa e o dia em que fecha. Essas datas estão no app ou na revista da marca.", "Salve. O app avisa quando faltarem 5 dias.", "Depois de pedir, marque que já fez o pedido para o aviso parar."],
      ir: { act: "novo-ciclo", tab: "ciclos", t: "Colocar datas" } },
    { g: "Dinheiro e prazos", k: "relatorio", ic: "chart", t: "Ver os relatórios", d: "Lucro, vendas, gastos e o que mais sai",
      passos: ["No <b>Início</b>, toque em <b>Relatórios</b>.", "Escolha o período para ver o lucro e quanto vendeu, gastou e recebeu.", "Troque de aba para comparar as marcas ou um ano com o outro."],
      dica: "Anote também o que você gasta nos pedidos. Assim dá para comparar com o que vendeu.", ir: { act: "go", tab: "relatorios", t: "Abrir relatórios" } },
    { g: "Dinheiro e prazos", k: "lucro", ic: "cash", t: "Saber o meu lucro líquido", d: "O que sobra de verdade para você",
      passos: ["Em cada produto, preencha o <b>preço de custo</b>: quanto você pagou por uma unidade.", "Gastou com frete, sacolas ou gasolina? Em <b>Relatórios</b>, toque em <b>+ Gasto</b> e escolha <b>Outra despesa</b>.", "Em <b>Relatórios</b>, veja o <b>Lucro líquido</b>: o que vendeu, menos o custo do que saiu, menos as despesas.", "Logo abaixo aparece quanto desse lucro você <b>já recebeu</b> e quanto <b>falta receber</b>.", "Se alguma venda ficou sem custo, o app avisa. Toque no aviso para preencher."],
      dica: "O pedido grande da marca não derruba o lucro do mês. O custo só desconta quando o produto é vendido.", ir: { act: "go", tab: "relatorios", t: "Ver meu lucro" } },

    { g: "Seus dados", k: "marcas", ic: "bag", t: "Escolher as marcas que eu vendo", d: "O app mostra só as que você usa",
      passos: ["Abra o <b>Menu</b>, no canto de cima do Início.", "Toque em <b>Marcas que eu vendo</b>.", "Marque uma ou mais marcas e toque em <b>Salvar marcas</b>."],
      dica: "Desmarcar uma marca não apaga nada. Os produtos dela voltam quando você marcar de novo.", ir: { act: "minhas-marcas", t: "Escolher marcas" } },
    { g: "Seus dados", k: "tema", ic: "moon", t: "Mudar a cor do app", d: "Modo escuro e outras cores",
      passos: ["Abra o <b>Menu</b>, no canto de cima do Início.", "Em <b>Aparência</b>, toque em <b>Claro</b> ou <b>Escuro</b>. A tela muda na hora.", "Logo abaixo, toque na <b>cor</b> que você preferir."],
      dica: "A escolha vale só para o aparelho em que você mudou. As cores das marcas e dos avisos continuam as mesmas.", ir: { act: "menu", t: "Abrir o Menu" } },
    { g: "Seus dados", k: "senha", ic: "lock", t: "Mudar ou recuperar a senha", d: "Para trocar ou quando esquecer",
      passos: ["Para trocar, abra o <b>Menu</b> e toque em <b>Mudar minha senha</b>.", "Digite a senha atual e, duas vezes, a senha nova.", "Esqueceu? Na tela de entrar, toque em <b>Esqueci minha senha</b> e escreva o seu e-mail.", "Abra o e-mail que chegar, toque no link e crie a senha nova."],
      dica: "Não achou o e-mail? Olhe na pasta de spam. Se pedir mais de um link, use o último.", ir: { act: "menu", t: "Abrir o Menu" } },
    { g: "Seus dados", k: "dados", ic: "lock", t: "Onde ficam os meus dados", d: "Internet, troca de celular e cópia",
      passos: ["Tudo fica guardado na <b>sua conta</b>. Quem usa outra conta não vê seus dados.", "Sem internet, você continua usando. O app envia tudo quando a conexão voltar.", "Trocou de celular? Entre com o <b>mesmo e-mail e senha</b>.", "Para guardar uma cópia, abra o <b>Menu</b> e toque em <b>Baixar cópia de segurança</b>."],
      dica: "Antes de sair da conta, confira se no Início aparece \"Tudo salvo\"." }
  ];
  // Vídeo narrado de cada tela, aberto pelo "?". v = arquivo em videos/ (NOME.mp4, NOME.jpg e NOME.json com as falas); guias = passo a passo da mesma tela.
  const VIDEOS = [
    { v: "estoque", ic: "box", t: "Estoque", d: "Registrar o que você tem", guias: ["lista", "produto", "foto"] },
    { v: "inicio", ic: "home", t: "Início", d: "O resumo do seu negócio", guias: ["foto", "instalar"] },
    { v: "vender", ic: "bag", t: "Vender", d: "Registrar uma venda", guias: ["venda"] },
    { v: "clientes", ic: "people", t: "Clientes", d: "Cadastrar e receber", guias: ["cliente", "receber", "nivel"] },
    { v: "inad", ic: "alert", t: "Inadimplência", d: "Cobrar quem está atrasado", guias: ["inad"] },
    { v: "boletos", ic: "boleto", t: "Boletos", d: "As contas que você tem para pagar", guias: ["boleto"] },
    { v: "ciclos", ic: "cal", t: "Ciclos", d: "Não perder o prazo do pedido", guias: ["ciclo"] },
    { v: "relatorios", ic: "chart", t: "Relatórios", d: "Lucro, gastos e mais vendidos", guias: ["relatorio", "lucro"] },
    { v: "caixa", ic: "cash", t: "Caixa", d: "O dinheiro que entrou", guias: ["caixa"] }
  ];
  const VV = "?v=1"; // aumente quando regravar os vídeos

  // Paradas do tour. Se o alvo não existir na tela, a parada é pulada.
  const TOUR = [
    { alvo: ".stats", t: "Seu resumo", x: "Quantos produtos você tem, o que está acabando e quanto falta receber. Toque em um número para ver a lista." },
    { alvo: '#tabs [data-tab="estoque"]', t: "Estoque", x: "Aqui ficam os seus produtos. O app avisa quando algum estiver acabando." },
    { alvo: "#tabs .fab", t: "Vender", x: "Vendeu? Toque aqui. O estoque baixa sozinho e, se for fiado, o valor vai para a conta da cliente." },
    { alvo: '#tabs [data-tab="clientes"]', t: "Clientes", x: "Quem comprou, quanto falta pagar e quando vence." },
    { alvo: '#tabs [data-tab="boletos"]', t: "Boletos", x: "As contas que você tem para pagar, com aviso antes de vencer." },
    { alvo: '#tabs [data-tab="ciclos"]', t: "Ciclos", x: "Coloque as datas de cada marca e o app lembra de fazer o pedido antes de fechar." },
    { alvo: ".foto-cta", t: "Menos digitação", x: "Tire uma foto do pedido ou da nota e o app preenche para você conferir." },
    { alvo: ".hero .menu", t: "Precisou de ajuda?", x: "No menu fica o Como usar, com o passo a passo de tudo. O ponto de interrogação de cada tela abre um vídeo curto." },
    { alvo: "#passos .gp-est", t: "Comece pelo seu estoque", x: "As vendas, o lucro e os avisos dependem dele. Marque numa lista o que você tem em casa.", ir: { act: "lista", tab: "estoque" }, bt: "Registrar agora" }
  ];

  window.criarGuias = function (ctx) {
    const { I, esc, openSheet, closeSheet } = ctx;
    const $ = (s, el = document) => el.querySelector(s);
    const ajudaIc = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.4 2.4 0 1 1 3.7 2c-.8.5-1.3 1-1.3 2M12 16.6h.01"/></svg>';
    const casa = '<svg viewBox="0 0 24 24"><path d="m3 11 9-8 9 8M5 9.5V21h14V9.5"/></svg>';
    const play = '<svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z" fill="currentColor"/></svg>';
    const interroga = '<svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4.6 2.5c-1 .7-1.6 1.2-1.6 2.5"/><path d="M12 17.5h.01"/></svg>';

    /* ---------- em que ponto a pessoa está ----------
       "" = ainda não viu; "passos" = viu ou pulou o tour; "fim" = fechou os primeiros passos.
       Fica no aparelho e na conta, para não repetir em outro celular. */
    const ORDEM = ["", "passos", "fim"];
    const chave = () => ctx.chave() + ":guia";
    const lerLocal = () => { try { return localStorage.getItem(chave()) || ""; } catch (e) { return ""; } };
    function estado() {
      const a = lerLocal(), b = ctx.lerConta() || "";
      return ORDEM.indexOf(b) > ORDEM.indexOf(a) ? b : a;
    }
    function marcar(v) {
      if (ORDEM.indexOf(v) <= ORDEM.indexOf(estado())) return;
      try { localStorage.setItem(chave(), v); } catch (e) {}
      ctx.salvarConta(v);
    }

    /* ---------- primeiros passos (card no Início) ---------- */
    const passos = () => {
      const S = ctx.S, tem = (o) => Object.keys(o).length > 0;
      return [
        { k: "produto", act: "novo-produto", ic: I.box, t: "Registre seu estoque", ok: tem(S.produtos) },
        { k: "cliente", act: "novo-cliente", ic: I.people, t: "Cadastre uma cliente", ok: tem(S.clientes) },
        { k: "venda", act: "vender", ic: I.bag, t: "Registre uma venda", ok: Object.values(S.vendas).some(v => !v.tipo) },
        { k: "ciclo", act: "novo-ciclo", ic: I.cal, t: "Coloque as datas de um ciclo", ok: tem(S.ciclos) }
      ];
    };
    function cardPassos() {
      if (estado() !== "passos") return "";
      const l = passos(), n = l.filter(p => p.ok).length, fim = n === l.length, prox = l.findIndex(p => !p.ok);
      let h = '<section class="gp" id="passos"><div class="gp-h"><div><b>' + (fim ? "Você já sabe o principal!" : "Primeiros passos") + "</b><span>" + (fim ? "Os outros guias ficam no Menu, em Como usar." : n + " de " + l.length + " prontos") + '</span></div><button class="gp-x" data-act="guia-fim" aria-label="Fechar primeiros passos">' + I.x + "</button></div>" +
        '<div class="gp-bar"><i style="width:' + Math.round(n / l.length * 100) + '%"></i></div>';
      // Enquanto não há produtos, o estoque vem em destaque: o resto do app depende dele
      if (!l[0].ok) h += '<div class="gp-est"><div class="gp-est-t"><span class="gp-ic">' + I.box + "</span><b>1. Registre seu estoque</b></div><p>As vendas, o lucro e os avisos dependem dele. Comece pelo que você tem em casa.</p>" +
        '<button class="gp-v" data-act="video" data-k="estoque"><span class="gu-play">' + play + '</span><span>Assistir como registrar</span></button>' +
        '<button class="btn btn-primary btn-block" data-act="lista">' + I.list + 'Cadastrar em lista</button><div class="row"><button class="btn btn-ghost btn-sm" data-act="ler-foto">' + I.camera + 'Por foto</button><button class="btn btn-ghost btn-sm" data-act="novo-produto">' + I.plus + "Um por vez</button></div></div>";
      if (!fim) h += '<div class="gp-l">' + l.map((p, i) => i === 0 && !p.ok ? "" : p.ok
        ? '<div class="gp-it ok"><span class="gp-ic">' + I.check + "</span><b>" + p.t + '</b><span class="so-leitor">pronto</span></div>'
        : '<button class="gp-it' + (i === prox ? " agora" : "") + '" data-act="' + p.act + '"><span class="gp-ic">' + p.ic + "</span><b>" + p.t + '</b><span class="att-go">' + I.chev + "</span></button>").join("") + "</div>";
      return h + '<button class="btn btn-line btn-block btn-sm" data-act="guias">Ver todos os guias</button></section>';
    }

    /* ---------- guias ---------- */
    const linha = (g) => '<button class="gu-it" data-act="guia" data-k="' + g.k + '"><span class="gu-ic">' + I[g.ic] + '</span><span class="gu-tx"><b>' + g.t + "</b><span>" + g.d + '</span></span><span class="att-go">' + I.chev + "</span></button>";
    function abrirLista() {
      const grupos = [...new Set(GUIAS.map(g => g.g))];
      openSheet("Como usar",
        '<label class="search">' + I.search + '<input type="search" id="gu-busca" placeholder="O que você quer fazer?" autocomplete="off" aria-label="Procurar guia"></label>' +
        '<div id="gu-lista"></div><button class="btn btn-ghost btn-block" data-act="tour">Ver o tour do app de novo</button>',
        sh => {
          const norm = ctx.norm, campo = $("#gu-busca", sh);
          const desenhar = () => {
            const q = norm(campo.value).split(/\s+/).filter(Boolean);
            const l = GUIAS.filter(g => { const tudo = norm(g.t + " " + g.d + " " + g.passos.join(" ").replace(/<[^>]+>/g, "")); return q.every(w => tudo.includes(w)); });
            const vs = VIDEOS.filter(v => { const tudo = norm("video " + v.t + " " + v.d); return q.every(w => tudo.includes(w)); });
            $("#gu-lista", sh).innerHTML = (vs.length ? '<h3 class="gu-h">Vídeos curtos</h3><div class="gu-l">' + vs.map(linhaVideo).join("") + "</div>" : "") + (l.length
              ? grupos.map(n => { const x = l.filter(g => g.g === n); return x.length ? '<h3 class="gu-h">' + n + '</h3><div class="gu-l">' + x.map(linha).join("") + "</div>" : ""; }).join("")
              : vs.length ? "" : '<div class="empty"><b>Nenhum guia com essas palavras</b><p>Tente uma palavra só, como "venda" ou "boleto".</p></div>');
          };
          campo.oninput = desenhar; desenhar();
        });
    }
    function abrirGuia(k) {
      const g = GUIAS.find(x => x.k === k); if (!g) return abrirLista();
      openSheet(g.t,
        '<div class="steps">' + g.passos.map((t, i) => '<div class="step"><span class="n">' + (i + 1) + "</span><p>" + t + "</p></div>").join("") + "</div>" +
        (g.dica ? '<p class="gu-dica"><b>Dica:</b> ' + esc(g.dica) + "</p>" : "") +
        (g.ir ? '<button class="btn btn-primary btn-block" id="gu-ir">' + g.ir.t + "</button>" : "") +
        '<button class="btn btn-line btn-block" data-act="guias">' + I.back + "Todos os guias</button>",
        sh => { const b = $("#gu-ir", sh); if (b) b.onclick = () => ctx.ir(g.ir); });
    }
    /* ---------- vídeos ---------- */
    const linhaVideo = (v) => '<button class="gu-it" data-act="video" data-k="' + v.v + '"><span class="gu-ic">' + (I[v.ic] || casa) + '</span><span class="gu-tx"><b>' + v.t + "</b><span>" + v.d + '</span></span><span class="gu-play">' + play + "</span></button>";
    let camadaVideo = null, focoVideo = null;
    // Fica numa camada própria, para não apagar o que a pessoa já digitou na folha de baixo
    function abrirVideo(k) {
      const x = VIDEOS.find(v => v.v === k); if (!x) return abrirLista();
      fecharVideo(); focoVideo = document.activeElement;
      const emFolha = !!raiz || !!$("#sheetWrap .field"), base = "videos/" + x.v, guias = emFolha ? [] : GUIAS.filter(g => x.guias.includes(g.k));
      camadaVideo = document.createElement("div"); camadaVideo.id = "videoRoot";
      camadaVideo.innerHTML = '<div class="sheet-wrap"><div class="sheet" role="dialog" aria-modal="true" aria-label="Como usar: ' + x.t + '" tabindex="-1"><div class="handle"></div><div class="sh-h"><h2>Como usar: ' + x.t + '</h2><button class="x" aria-label="Fechar">' + I.x + "</button></div>" +
        '<div class="vd"><video src="' + base + ".mp4" + VV + '" poster="' + base + ".jpg" + VV + '" controls playsinline preload="metadata" controlslist="nodownload noplaybackrate" disablepictureinpicture></video></div>' +
        '<p class="vd-fala" hidden></p><p class="vd-erro" hidden>O vídeo não abriu. Ele precisa de internet. Enquanto isso, veja o passo a passo.</p>' +
        (guias.length ? '<div><h3 class="gu-h">Passo a passo escrito</h3><div class="gu-l">' + guias.map(linha).join("") + "</div></div>" : "") + "</div></div>";
      document.body.appendChild(camadaVideo); $("#shell").inert = true; $("#sheetRoot").inert = true; if (raiz) raiz.inert = true; document.body.style.overflow = "hidden";
      const vd = $("video", camadaVideo), fala = $(".vd-fala", camadaVideo), erro = $(".vd-erro", camadaVideo);
      let falas = [];
      fetch(base + ".json" + VV).then(r => r.ok ? r.json() : []).then(l => { falas = l; legenda(); }).catch(() => {});
      const legenda = () => {
        if (!falas.length) return;
        const f = falas.filter(l => l[0] <= vd.currentTime + .15).pop() || falas[0];
        if (fala.textContent !== f[2]) fala.textContent = f[2]; fala.hidden = false;
      };
      vd.ontimeupdate = legenda;
      vd.onerror = () => { if (!vd.isConnected) return; erro.hidden = false; $(".vd", camadaVideo).hidden = true; fala.hidden = true; };
      camadaVideo.onclick = e => { if (e.target.classList.contains("sheet-wrap") || e.target.closest(".x, [data-act]")) fecharVideo(); };
      $(".sheet", camadaVideo).focus({ preventScroll: true });
      const p = vd.play(); if (p) p.catch(() => {}); // se o aparelho não deixar começar sozinho, fica o botão de tocar
    }
    function fecharVideo() {
      if (!camadaVideo) return;
      $("video", camadaVideo).pause(); camadaVideo.remove(); camadaVideo = null;
      $("#shell").inert = !!raiz; $("#sheetRoot").inert = false; if (raiz) raiz.inert = false; if (!raiz && !$("#sheetWrap")) document.body.style.overflow = "";
      if (focoVideo && focoVideo.isConnected) focoVideo.focus({ preventScroll: true });
    }
    // Antes do app.js, para o Esc fechar só o vídeo e não a folha de baixo
    document.addEventListener("keydown", e => { if (e.key === "Escape" && camadaVideo) { e.stopImmediatePropagation(); fecharVideo(); } }, true);

    const botaoAjuda = (k, claro) => '<button class="gu-q' + (claro ? " claro" : "") + '" data-act="video" data-k="' + k + '" aria-label="Ver o vídeo desta tela">' + interroga + "</button>";
    // Põe o "?" na tela que acabou de ser desenhada
    function ajudaNaTela(app, tab) {
      if (!VIDEOS.some(v => v.v === tab)) return;
      const menu = tab === "inicio" && $(".hero .menu", app), h1 = $(".page-h h1", app);
      if (menu) menu.insertAdjacentHTML("beforebegin", botaoAjuda(tab, true));
      else if (h1) { h1.classList.add("gu-tit"); h1.insertAdjacentHTML("afterend", botaoAjuda(tab)); }
    }
    const ajudaNaFolha = (sh, k) => $(".sh-h h2", sh).insertAdjacentHTML("afterend", botaoAjuda(k));

    /* ---------- boas-vindas e tour ---------- */
    let raiz = null, quadro = 0, voltarFoco = null;
    function abrirCamada(html, rotulo) {
      fecharCamada();
      voltarFoco = document.activeElement;
      raiz = document.createElement("div"); raiz.id = "tourRoot";
      raiz.innerHTML = html; const d = $("[data-dialogo]", raiz);
      d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", rotulo); d.tabIndex = -1;
      document.body.appendChild(raiz); $("#shell").inert = true; document.body.style.overflow = "hidden"; d.focus({ preventScroll: true });
    }
    function fecharCamada() {
      if (!raiz) return;
      cancelAnimationFrame(quadro); raiz.remove(); raiz = null;
      $("#shell").inert = false; document.body.style.overflow = "";
      if (voltarFoco && voltarFoco.isConnected) voltarFoco.focus({ preventScroll: true });
    }
    function sairDoTour() { fecharCamada(); marcar("passos"); ctx.render(); }

    function boasVindas() {
      const nome = ctx.nome();
      abrirCamada('<div class="bv"><div class="bv-c" data-dialogo><div class="bv-logo">' + I.box + "</div><h2>Que bom ter você aqui" + (nome ? ", " + esc(nome) : "") + "!</h2>" +
        "<p>Este app cuida do seu estoque, das suas vendas e de quem está te devendo. Comece pelo vídeo, que tem menos de 30 segundos.</p>" +
        '<button class="bv-v" data-act="video" data-k="inicio"><img src="videos/inicio.jpg' + VV + '" alt="" width="540" height="960"><span class="btn btn-primary">' + play + 'Assistir</span></button>' +
        '<button class="btn btn-ghost btn-block" id="bv-sim">Conhecer as telas</button><button class="btn btn-line btn-block" id="bv-nao">Agora não</button></div></div>', "Boas-vindas");
      $("#bv-sim").onclick = tour; $("#bv-nao").onclick = sairDoTour;
    }

    function tour() {
      closeSheet(); marcar("passos"); ctx.irPara("inicio"); // marca antes, para o card dos primeiros passos já estar na tela
      const paradas = TOUR.filter(p => $(p.alvo)); let n = 0;
      abrirCamada('<div class="tr-fundo"></div><div class="tr-luz"></div><div class="tr-b" data-dialogo><div class="tr-n"></div><b class="tr-t"></b><p class="tr-x" aria-live="polite"></p><div class="tr-a"><button class="tr-pular">Pular</button><span></span><button class="btn btn-ghost btn-sm tr-ant">Voltar</button><button class="btn btn-primary btn-sm tr-prox"></button></div></div>', "Tour do app");
      const luz = $(".tr-luz"), balao = $(".tr-b"), prox = $(".tr-prox"), ant = $(".tr-ant");
      function mostrar() {
        const p = paradas[n];
        $(".tr-n").innerHTML = paradas.map((_, i) => "<i" + (i === n ? ' class="on"' : "") + "></i>").join("");
        $(".tr-t").textContent = p.t; $(".tr-x").textContent = p.x;
        ant.hidden = n === 0; prox.textContent = p.bt || (n === paradas.length - 1 ? "Começar a usar" : "Próximo");
        $(".tr-pular").hidden = n === paradas.length - 1 && !p.ir; $(".tr-pular").textContent = p.ir ? "Depois" : "Pular";
        const el = $(p.alvo);
        if (!el.closest("#tabs")) window.scrollTo(0, scrollY + el.getBoundingClientRect().top - Math.min(150, innerHeight * .15)); // sobra espaço embaixo para o balão
      }
      // Acompanha o alvo a cada quadro: a tela pode ser redesenhada ou girar no meio do tour.
      let ultimo = "";
      function seguir() {
        if (!raiz) return;
        quadro = requestAnimationFrame(seguir);
        const el = $(paradas[n].alvo); if (!el) return;
        const r = el.getBoundingClientRect(), L = innerWidth, A = innerHeight, bh = balao.offsetHeight, bw = balao.offsetWidth, m = 8;
        const agora = [n, r.left, r.top, r.width, r.height, L, A, bh, bw].join(); if (agora === ultimo) return; ultimo = agora;
        // O botão Vender sobe acima da barra, então a luz precisa incluir o desenho dele
        const s = el.classList.contains("fab") ? $("svg", el).getBoundingClientRect() : r;
        const topo = Math.min(r.top, s.top) - m, base = r.bottom + m, esq = Math.max(4, Math.min(r.left, s.left) - m), dir = Math.min(L - 4, Math.max(r.right, s.right) + m);
        luz.style.cssText = "left:" + esq + "px;top:" + topo + "px;width:" + (dir - esq) + "px;height:" + (base - topo) + "px";
        let x = Math.max(12, Math.min(L - bw - 12, (esq + dir) / 2 - bw / 2)), y;
        if (base + 14 + bh < A - 8) y = base + 14;
        else if (topo - 14 - bh > 8) y = topo - 14 - bh;
        else { // celular deitado: tenta ao lado; se não couber, fica embaixo por cima de parte do alvo
          y = Math.max(8, A - bh - 8);
          if (esq - 14 - bw > 8) x = esq - 14 - bw; else if (dir + 14 + bw < L - 8) x = dir + 14;
        }
        balao.style.left = x + "px"; balao.style.top = y + "px";
      }
      prox.onclick = () => { if (n === paradas.length - 1) { const ir = paradas[n].ir; sairDoTour(); if (ir) return ctx.ir(ir); const c = $("#passos"); if (c) c.scrollIntoView({ block: "center", behavior: "smooth" }); } else { n++; mostrar(); } };
      ant.onclick = () => { n--; mostrar(); };
      $(".tr-pular").onclick = sairDoTour;
      mostrar(); seguir();
    }
    document.addEventListener("keydown", e => { if (e.key === "Escape" && raiz) sairDoTour(); });

    // Só aparece sozinho para conta nova e vazia. Quem já usa o app não é interrompido.
    function aoEntrar() {
      if (raiz || estado()) return;
      if (Object.values(ctx.S).some(c => Object.keys(c).length)) return;
      if ($("#sheetWrap")) return;
      ctx.irPara("inicio"); boasVindas();
    }

    function acao(a, b) {
      if (a === "guias") abrirLista();
      else if (a === "guia") abrirGuia(b.dataset.k);
      else if (a === "video") abrirVideo(b.dataset.k);
      else if (a === "tour") tour();
      else if (a === "guia-fim") { marcar("fim"); ctx.render(); ctx.toast("Os guias ficam no Menu, em Como usar"); }
      else return false;
      return true;
    }
    return { cardPassos, ajudaNaTela, ajudaNaFolha, aoEntrar, acao, fechar: fecharCamada, icone: ajudaIc };
  };
})();
