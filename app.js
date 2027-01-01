(function () {
  "use strict";

  /* ================= helpers ================= */
  const CFG = window.ESTOQUE_CONFIG || {};
  const APP = CFG.app || "Meu Estoque";
  // Nome de quem está usando. Fica na conta (user_metadata.nome); vazio até a pessoa preencher.
  let NOME = "";
  const lerNome = (u) => { NOME = String((u && u.user_metadata && u.user_metadata.nome) || "").trim(); lerMarcas(u); };
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const brl = (n) => (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const brlShort = (n) => { n = Number(n) || 0; return n >= 10000 ? "R$ " + (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : n >= 1000 ? "R$ " + Math.round(n).toLocaleString("pt-BR") : brl(n); };
  const parseMoney = (s) => {
    s = String(s || "").replace(/[^\d,.-]/g, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = parseFloat(s); return isFinite(n) ? Math.round(n * 100) / 100 : 0;
  };
  const sinal = (n) => (n < 0 ? "− " : "") + brl(Math.abs(n));
  // Custo em branco é diferente de custo zero (brinde): sem custo = null.
  const temCusto = (n) => n !== null && n !== undefined && n !== "" && isFinite(n);
  const lerCusto = (s) => /\d/.test(s) ? Math.max(0, parseMoney(s)) : null;
  const custoInput = (n) => temCusto(n) ? Number(n).toFixed(2).replace(".", ",") : "";
  const moneyInput = (n) => n ? (Math.round(n * 100) / 100).toFixed(2).replace(".", ",") : "";
  const pad = (n) => String(n).padStart(2, "0");
  const isoDate = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const today = () => isoDate(new Date());
  const toDate = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const daysUntil = (iso) => Math.round((toDate(iso) - toDate(today())) / 86400000);
  const addDays = (iso, k) => { const d = toDate(iso); d.setDate(d.getDate() + k); return isoDate(d); };
  const addMonths = (iso, k) => {
    const d = toDate(iso); const day = d.getDate();
    const r = new Date(d.getFullYear(), d.getMonth() + k, 1);
    const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
    r.setDate(Math.min(day, last)); return isoDate(r);
  };
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const fmtDate = (iso) => { if (!iso) return ""; const d = toDate(iso); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); };
  const fmtNice = (iso) => { const d = toDate(iso); return d.getDate() + " " + MESES[d.getMonth()]; };
  const quando = (n) => n === 0 ? "hoje" : n === 1 ? "amanhã" : n === -1 ? "ontem" : n > 0 ? "em " + n + " dias" : "há " + (-n) + " dias";
  const MARCAS = { natura: "Natura", boticario: "O Boticário", avon: "Avon", outra: "Outra marca" };
  // Marcas com ciclo, catálogo e relatório próprios, na ordem em que aparecem.
  const PRINCIPAIS = ["natura", "boticario", "avon"];
  const CURTA = { natura: "Natura", boticario: "Boticário", avon: "Avon", outra: "Outras marcas" };
  const DA = { natura: "da Natura", boticario: "do Boticário", avon: "da Avon" };
  const COR = { natura: "var(--natura)", boticario: "var(--boti)", avon: "var(--avon)" };
  // Marcas que a pessoa escolheu usar. Ficam na conta (user_metadata.marcas).
  // Conta antiga, sem escolha gravada, continua com Natura e Boticário.
  const MARCAS_ANTES = ["natura", "boticario"];
  let MINHAS = MARCAS_ANTES.slice(), escolheuMarcas = false;
  const limparMarcas = (l) => PRINCIPAIS.filter(m => Array.isArray(l) && l.includes(m));
  function lerMarcas(u) {
    const l = limparMarcas(u ? u.user_metadata && u.user_metadata.marcas : readJSON("estoque-jacque:demo:marcas", null));
    escolheuMarcas = l.length > 0; MINHAS = l.length ? l : MARCAS_ANTES.slice();
  }
  const usoMarca = (m) => marcaKey(m) === "outra" || MINHAS.includes(m);
  const juntar = (l) => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l[l.length - 1] : l[0] || "";
  const marcaKey = (m) => MARCAS[m] ? m : "outra";
  const chipMarca = (m, nome) => '<span class="chip ' + marcaKey(m) + '">' + esc((marcaKey(m) === "outra" && nome) || MARCAS[marcaKey(m)]) + "</span>";
  // Produto de "Outra marca" pode dizer qual é em marcaNome. Sem isso, vale a marca escrita no nome do produto.
  const OUTRAS = ["Eudora", "Hinode"];
  const nomeOutra = (p) => marcaKey(p.marca) !== "outra" ? "" : String(p.marcaNome || "").trim() || OUTRAS.find(n => (" " + norm(p.nome).replace(/[^a-z0-9]+/g, " ") + " ").includes(" " + norm(n) + " ")) || "";
  const chaveOutra = (nome) => "outra:" + norm(nome);
  // Uma vez cada, mesmo que a pessoa tenha escrito "eudora" e "Eudora"
  function outrasUsadas(ps) {
    const por = {}; ps.forEach(p => { const n = nomeOutra(p); if (n && !por[chaveOutra(n)]) por[chaveOutra(n)] = n; });
    return Object.values(por).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const AV_COLORS = [["#f0568f", "#b3124f"], ["#a774d6", "#6a2f97"], ["#3cb37a", "#14704a"], ["#f39a4d", "#c0560f"], ["#4b9be0", "#1d5f99"], ["#e3699c", "#9b2a63"], ["#22b3b0", "#0f7a78"]];
  const avatar = (nome) => {
    const parts = String(nome || "?").trim().split(/\s+/);
    const ini = (parts[0][0] || "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "");
    let h = 0; for (const ch of String(nome)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return '<span class="avatar" style="background:linear-gradient(140deg,' + AV_COLORS[h % AV_COLORS.length][0] + "," + AV_COLORS[h % AV_COLORS.length][1] + ')">' + esc(ini.toUpperCase()) + "</span>";
  };
  const avatarC = (c, grande) => c && c.foto ? '<img class="avatar foto' + (grande ? " grande" : "") + '" alt="" src="' + esc(c.foto) + '">' : avatar(c ? c.nome : "?");
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };

  const I = {
    box: '<svg viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    cash: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
    boleto: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 9v6M10 9v6M13 9v6M17 9v6"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M11 6h10M11 12h10M11 18h10"/><path d="m3 6 1.5 1.5L7.5 4.5M3 12l1.5 1.5 3-3M3 18l1.5 1.5 3-3"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    pencil: '<svg viewBox="0 0 24 24"><path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M6 7h12l1 14H5z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    logout: '<svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
    cake: '<svg viewBox="0 0 24 24"><path d="M4 21h16M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7"/><path d="M5 16c1.2 1 2.3 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0"/><path d="M12 12V8M12 5.5c.8-.8.8-1.7 0-2.5-.8.8-.8 1.7 0 2.5z"/></svg>',
    whats: '<svg viewBox="0 0 24 24"><path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-2z"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M16 5h3v2a3 3 0 0 1-3 3M8 5H5v2a3 3 0 0 0 3 3M12 13v4M8 21h8M9 17h6"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2.5"/></svg>',
    sheet: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 9v12"/></svg>',
    pix: '<svg viewBox="0 0 24 24"><path d="M12 2.5 21.5 12 12 21.5 2.5 12z"/><path d="m7.5 9.5 2.6 2.5-2.6 2.5M16.5 9.5 13.9 12l2.6 2.5"/></svg>',
    card: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><path d="M16 14h.01"/></svg>'
  };

  /* ================= data layer ================= */
  const COLS = ["produtos", "clientes", "ciclos", "vendas"];
  const S = { produtos: {}, clientes: {}, ciclos: {}, vendas: {} };
  // Links do e-mail voltam com os dados depois do "#". Lê antes do Supabase, que limpa o endereço.
  const RECUP = "estoque-jacque:recuperando", voltaEmail = new URLSearchParams(location.hash.slice(1));
  const linkVencido = !!voltaEmail.get("error_code") || !!voltaEmail.get("error");
  try { if (voltaEmail.get("type") === "recovery" && voltaEmail.get("access_token")) sessionStorage.setItem(RECUP, "1"); } catch (e) {}
  let recuperando = voltaEmail.get("type") === "recovery" && !!voltaEmail.get("access_token");
  try { recuperando = recuperando || sessionStorage.getItem(RECUP) === "1"; } catch (e) {}
  const sb = (CFG.supabaseUrl && CFG.supabaseKey && window.supabase) ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  let user = null, online = true;
  const cacheKey = () => "estoque-jacque:" + (user ? user.id : "demo");
  const queueKey = () => cacheKey() + ":fila";

  function readJSON(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // Aparência: fica só neste aparelho. O index.html lê a mesma chave antes de desenhar a tela.
  const temaEscuro = () => document.documentElement.classList.contains("escuro");
  function mudarTema(escuro) { document.documentElement.classList.toggle("escuro", escuro); writeJSON("estoque-jacque:tema", escuro ? "escuro" : "claro"); }
  const CORES = [["rosa", "Rosa"], ["roxo", "Roxo"], ["azul", "Azul"], ["verde", "Verde"], ["grafite", "Grafite"]];
  const corApp = () => document.documentElement.dataset.cor || "rosa";
  // Barra do celular acompanha a cor do cabeçalho
  const pintarBarra = () => { const c = getComputedStyle(document.documentElement).getPropertyValue("--fundo-2").trim(); if (c) $('meta[name="theme-color"]').content = c; };
  function mudarCor(k) { if (k === "rosa") delete document.documentElement.dataset.cor; else document.documentElement.dataset.cor = k; writeJSON("estoque-jacque:cor", k); pintarBarra(); }
  function saveCache() { writeJSON(cacheKey(), S); }
  function loadCache() { const c = readJSON(cacheKey(), null); COLS.forEach(k => S[k] = (c && c[k]) || {}); }

  async function fetchAll() {
    if (!sb) return;
    const all = []; let from = 0;
    while (true) {
      const { data, error } = await sb.from("itens").select("id,colecao,dados").range(from, from + 999);
      if (error) throw error;
      all.push(...data); if (data.length < 1000) break; from += 1000;
    }
    const pend = readJSON(queueKey(), []);
    COLS.forEach(k => S[k] = {});
    all.forEach(r => { if (S[r.colecao]) S[r.colecao][r.id] = r.dados; });
    pend.forEach(op => { if (op.t === "put") S[op.col][op.id] = op.data; else delete S[op.col][op.id]; });
    saveCache();
  }

  async function send(op) {
    if (op.t === "put") {
      const { error } = await sb.from("itens").upsert({ id: op.id, colecao: op.col, dados: op.data, atualizado: new Date().toISOString() });
      if (error) throw error;
    } else {
      const { error } = await sb.from("itens").delete().eq("id", op.id);
      if (error) throw error;
    }
  }
  let flushing = false;
  async function flush() {
    if (!sb || !user || flushing) return;
    flushing = true;
    try {
      // Relê a fila a cada envio: enquanto um item vai, outros podem ter entrado.
      for (let q; (q = readJSON(queueKey(), [])).length;) {
        const op = JSON.stringify(q[0]);
        await send(q[0]);
        writeJSON(queueKey(), readJSON(queueKey(), []).filter(x => JSON.stringify(x) !== op));
      }
      setOnline(true);
    } catch (e) { setOnline(false); }
    flushing = false;
  }
  function enqueue(op) {
    const q = readJSON(queueKey(), []).filter(x => !(x.col === op.col && x.id === op.id));
    q.push(op); writeJSON(queueKey(), q); flush();
  }
  function put(col, id, data) { S[col][id] = data; saveCache(); render(); if (sb) enqueue({ t: "put", col, id, data }); }
  // Vários itens de uma vez: grava e redesenha uma vez só (cadastro em lista e preços).
  function putMany(col, itens) {
    if (!itens.length) return;
    itens.forEach(([id, data]) => S[col][id] = data); saveCache(); render();
    if (!sb) return;
    const ids = new Set(itens.map(x => x[0]));
    writeJSON(queueKey(), readJSON(queueKey(), []).filter(x => !(x.col === col && ids.has(x.id))).concat(itens.map(([id, data]) => ({ t: "put", col, id, data })))); flush();
  }
  function del(col, id) { delete S[col][id]; saveCache(); render(); if (sb) enqueue({ t: "del", col, id }); }
  function setOnline(v) { if (online !== v) { online = v; render(); } }
  window.addEventListener("online", flush);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && user) { flush().then(() => fetchAll().then(render).catch(() => {})); } });

  /* ================= derived ================= */
  const list = (col, sortFn) => Object.entries(S[col]).map(([id, v]) => Object.assign({ id }, v)).sort(sortFn);
  // produtos() e ciclos() trazem só as marcas escolhidas; as outras continuam guardadas.
  const todosProdutos = () => list("produtos", (a, b) => norm(a.nome).localeCompare(norm(b.nome)));
  const produtos = () => todosProdutos().filter(p => usoMarca(p.marca));
  const clientes = () => list("clientes", (a, b) => norm(a.nome).localeCompare(norm(b.nome)));
  const ciclos = () => list("ciclos", (a, b) => String(a.fim).localeCompare(String(b.fim))).filter(c => usoMarca(c.marca));
  const minimo = (p) => p.minimo == null ? 1 : Number(p.minimo);
  const isLow = (p) => (Number(p.qtd) || 0) <= minimo(p);
  function abertas(c) {
    const out = [];
    (c.compras || []).forEach(cp => (cp.parcelas || []).forEach((pa, i) => { if (!pa.pago) out.push({ cliente: c, compra: cp, parcela: pa, idx: i }); }));
    return out.sort((a, b) => String(a.parcela.vence).localeCompare(String(b.parcela.vence)));
  }
  const proxCodigo = () => Object.values(S.clientes).reduce((m, c) => Math.max(m, parseInt(c.codigo, 10) || 0), 0) + 1;
  const codTag = (c) => c.codigo ? '<span class="cod num">Nº ' + esc(c.codigo) + "</span>" : "";
  const MESES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function diasAniv(mmdd) {
    if (!/^\d{2}-\d{2}$/.test(mmdd || "")) return null;
    const [m, d] = mmdd.split("-").map(Number), hoje = toDate(today());
    const em = (y) => { const last = new Date(y, m, 0).getDate(); return new Date(y, m - 1, Math.min(d, last)); };
    let n = em(hoje.getFullYear()); if (n < hoje) n = em(hoje.getFullYear() + 1);
    return Math.round((n - hoje) / 86400000);
  }
  const fmtAniv = (mmdd) => { const [m, d] = mmdd.split("-").map(Number); return d + " de " + MESES_LONGO[m - 1]; };
  const aniversariantes = (dias) => clientes().map(c => ({ c, d: diasAniv(c.aniversario) })).filter(x => x.d !== null && x.d <= dias).sort((a, b) => a.d - b.d);
  function linkParabens(c) {
    const dig = String(c.telefone || "").replace(/\D/g, ""); if (dig.length < 10) return "";
    const num = dig.length <= 11 ? "55" + dig : dig;
    return "https://wa.me/" + num + "?text=" + encodeURIComponent("Feliz aniversário, " + String(c.nome).split(" ")[0] + "! Muitas felicidades. Um beijo" + (NOME ? ", " + NOME : "") + ".");
  }
  function garantirCodigos() {
    const sem = clientes().filter(c => !c.codigo).sort((a, b) => a.id.localeCompare(b.id));
    sem.forEach(c => { const v = Object.assign({}, S.clientes[c.id], { codigo: String(proxCodigo()) }); delete v.id; put("clientes", c.id, v); });
  }
  const devido = (c) => abertas(c).reduce((s, x) => s + (Number(x.parcela.valor) || 0), 0);
  function cicloAtual(m) {
    const t = today(); const l = ciclos().filter(c => c.marca === m);
    return l.find(c => c.inicio <= t && c.fim >= t) || l.find(c => c.inicio > t) || null;
  }
  // Boletos que ela paga: ficam na coleção vendas com tipo "boleto"
  const boletos = () => Object.entries(S.vendas).filter(([, v]) => v.tipo === "boleto").map(([id, v]) => Object.assign({ id }, v)).sort((a, b) => String(a.vence).localeCompare(String(b.vence)));
  const parcTxt = (b) => b.total > 1 ? (b.parcela || 1) + "/" + b.total : "";
  function avisos() {
    const a = [];
    ciclos().forEach(c => { const d = daysUntil(c.fim); if (d >= 0 && d <= 5 && !c.pedidoFeito) a.push({ k: "ciclo", sev: d <= 1 ? 0 : 1, d, c }); });
    clientes().forEach(c => abertas(c).forEach(x => { const d = daysUntil(x.parcela.vence); if (d <= 5) a.push({ k: "parc", sev: d < 0 ? 0 : 1, d, x }); }));
    boletos().forEach(b => { if (b.pago) return; const d = daysUntil(b.vence); if (d <= 3) a.push({ k: "boleto", sev: d <= 0 ? 0 : 1, d, b }); });
    produtos().forEach(p => { if (isLow(p)) a.push({ k: "prod", sev: (Number(p.qtd) || 0) <= 0 ? 0 : 2, d: 0, p }); });
    return a.sort((x, y) => x.sev - y.sev || x.d - y.d);
  }

  /* ================= UI state ================= */
  let tab = readJSON("estoque-jacque:tab", "inicio");
  let filtro = "todas", busca = "";
  let calOff = 0, calDia = 0, bolFiltro = "abertos";

  document.getElementById("tabs").addEventListener("click", e => {
    const b = e.target.closest("button[data-tab]"); if (!b) return;
    tab = b.dataset.tab; busca = ""; writeJSON("estoque-jacque:tab", tab); render(); window.scrollTo(0, 0);
  });

  function render() {
    if (!user && sb) return;
    const av = avisos();
    document.querySelectorAll("#tabs button[data-tab]").forEach(b => {
      b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false");
      const old = b.querySelector(".badge"); if (old) old.remove();
      const nAv = av.length + aniversariantes(0).length;
      if (b.dataset.tab === "inicio" && nAv) { const d = document.createElement("span"); d.className = "badge"; d.textContent = nAv > 9 ? "9+" : nAv; b.appendChild(d); }
    });
    const ae = document.activeElement; const fid = ae && ae.id; const caret = ae && ae.selectionStart;
    const app = $("#app"); if (app.dataset.tab !== tab) { app.dataset.tab = tab; app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); clearTimeout(render._t); render._t = setTimeout(() => app.classList.remove("enter"), 700); }
    $("#app").innerHTML = tab === "estoque" ? vEstoque() : tab === "clientes" ? vClientes() : tab === "ciclos" ? vCiclos() : tab === "boletos" ? vBoletos() : tab === "relatorios" ? vRelatorios() : tab === "caixa" ? vCaixa() : vInicio(av);
    ajuda.ajudaNaTela(app, tab === "clientes" && cliAba === "inad" ? "inad" : tab);
    if (fid) { const el = document.getElementById(fid); if (el && el.closest("#app")) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) {} } }
  }

  const syncTag = () => !sb ? '<span class="sync off"><i></i>Modo de teste: salvo só neste aparelho</span>'
    : online ? '<span class="sync"><i></i>Tudo salvo</span>' : '<span class="sync off"><i></i>Sem internet. Salvo no celular, envio depois</span>';

  /* ================= views ================= */
  function calendarioAniv() {
    const agora = new Date(), base = new Date(agora.getFullYear(), agora.getMonth() + calOff, 1);
    const ano = base.getFullYear(), mes = base.getMonth(), mm = pad(mes + 1);
    const nDias = new Date(ano, mes + 1, 0).getDate(), ini = base.getDay();
    const doMes = clientes().filter(c => c.aniversario && c.aniversario.slice(0, 2) === mm);
    const porDia = {}; doMes.forEach(c => { const d = +c.aniversario.slice(3, 5); (porDia[d] = porDia[d] || []).push(c); });
    const hojeD = calOff === 0 ? agora.getDate() : 0;
    let g = '<section class="cal"><div class="cal-h"><button class="cal-nav" data-act="cal-mes" data-k="-1" aria-label="Mês anterior">' + I.back + '</button><div class="cal-t"><span class="cal-ic">' + I.cake + "</span><b>Aniversários de " + MESES_LONGO[mes] + (ano !== agora.getFullYear() ? " de " + ano : "") + "</b>" +
      '</div><button class="cal-nav nx" data-act="cal-mes" data-k="1" aria-label="Próximo mês">' + I.back + "</button></div>";
    g += '<div class="cal-g">' + ["D", "S", "T", "Q", "Q", "S", "S"].map(x => '<span class="cal-wd">' + x + "</span>").join("");
    for (let i = 0; i < ini; i++) g += "<span></span>";
    for (let d = 1; d <= nDias; d++) {
      const cs = porDia[d] || [];
      const cls = "cal-d" + (cs.length ? " tem" : "") + (d === hojeD ? " hoje" : "") + (d === calDia ? " sel" : "");
      g += cs.length ? '<button class="' + cls + '" data-act="cal-dia" data-d="' + d + '" aria-label="Dia ' + d + ": " + esc(cs.map(c => c.nome).join(", ")) + '"><span class="n">' + d + '</span><span class="pip">' + (cs.length > 1 ? cs.length : I.cake) + "</span></button>"
        : '<span class="' + cls + '"><span class="n">' + d + "</span></span>";
    }
    g += "</div>";
    const lista = (calDia && porDia[calDia] ? porDia[calDia] : doMes.slice().sort((a, b) => a.aniversario.localeCompare(b.aniversario)));
    if (!doMes.length) g += '<p class="cal-vazio">Nenhuma cliente faz aniversário neste mês. Coloque a data no cadastro de cada cliente.</p>';
    else g += '<div class="cal-l">' + lista.map(c => { const d = +c.aniversario.slice(3, 5), w = linkParabens(c), ehHoje = d === hojeD;
      return '<div class="cal-it' + (ehHoje ? " hoje" : "") + '"><span class="cal-dt num">' + d + '</span><button class="bday-who" data-act="ver-cliente" data-id="' + esc(c.id) + '">' + avatarC(c) + "<span><b>" + esc(c.nome) + "</b><span>" + (ehHoje ? "Hoje!" : d + " de " + MESES_LONGO[mes]) + "</span></span></button>" +
        (w ? '<a class="bday-wa" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="Mandar parabéns no WhatsApp">' + I.whats + "</a>" : "") + "</div>"; }).join("") +
      (calDia ? '<button class="btn btn-line btn-sm" data-act="cal-dia" data-d="0">Ver o mês todo</button>' : "") + "</div>";
    return g + "</section>";
  }
  function vInicio(av) {
    const ps = produtos(), cs = clientes();
    const unidades = ps.reduce((s, p) => s + (Number(p.qtd) || 0), 0);
    const aReceber = cs.reduce((s, c) => s + devido(c), 0);
    const baixos = ps.filter(isLow).length;
    let h = '<header class="hero"><div class="hero-in"><div class="top"><div><div class="hello">' + (NOME ? greeting() + "," : esc(APP)) + "</div><h1>" + (NOME ? esc(NOME) : greeting() + "!") + '</h1></div><button class="menu" data-act="menu" aria-label="Menu">' + I.menu + "</button></div>" + syncTag() + "</div></header>";
    h += '<div class="wrap lift">';
    h += '<div class="stats">' +
      '<button class="stat" data-act="go" data-tab="estoque"><span class="lbl">Estoque</span><span class="val num">' + unidades + '</span><span class="sub">' + ps.length + (ps.length === 1 ? " produto" : " produtos") + "</span></button>" +
      '<button class="stat' + (baixos ? " warn" : "") + '" data-act="go" data-tab="estoque" data-low="1"><span class="lbl">Acabando</span><span class="val num">' + baixos + '</span><span class="sub">' + (baixos === 1 ? "produto" : "produtos") + "</span></button>" +
      '<button class="stat" data-act="go" data-tab="clientes"><span class="lbl">A receber</span><span class="val num val-money">' + brlShort(aReceber) + '</span><span class="sub">' + (n => n + (n === 1 ? " cliente" : " clientes"))(cs.filter(c => devido(c) > 0).length) + "</span></button></div>";

    h += ajuda.cardPassos();
    h += '<div class="quick">' +
      '<button class="q q1" data-act="vender"><span class="i">' + I.bag + "</span>Registrar venda</button>" +
      '<button class="q q2" data-act="go" data-tab="clientes"><span class="i">' + I.cash + "</span>Receber parcela</button>" +
      '<button class="q q3" data-act="novo-produto"><span class="i">' + I.plus + "</span>Novo produto</button>" +
      '<button class="q q4" data-act="go" data-tab="relatorios"><span class="i">' + I.chart + "</span>Relatórios</button>" +
      '<button class="q q5" data-act="nova-entrada"><span class="i">' + I.wallet + "</span>Anotar entrada</button>" +
      '<button class="q q6" data-act="ver-inad"><span class="i">' + I.alert + (n => n ? '<span class="q-n num">' + n + "</span>" : "")(inadAbertos().length) + "</span>Inadimplência</button></div>";
    { const mk = mesKey(today()), R = resumoMes(mk);
      h += '<button class="cx-strip" data-act="go" data-tab="caixa"><span class="cx-strip-ic">' + I.wallet + '</span><span class="cx-strip-t"><span>Caixa de hoje</span><b class="num">' + brl(R.porDia[today()] || 0) + '</b></span><span class="cx-strip-t r"><span>No mês' + (fechamento(mk) ? " · fechado" : "") + '</span><b class="num">' + brl(R.total) + '</b></span><span class="att-go">' + I.chev + "</span></button>"; }
    h += '<button class="foto-cta" data-act="ler-foto"><span class="i">' + I.camera + '</span><span class="tx"><b>Preencher por foto</b><span>Tire foto do pedido, da nota ou da ficha e o app preenche</span></span><span class="att-go">' + I.chev + "</span></button>";

    if (user && !NOME) h += '<div class="install"><div class="tx"><b>Como você se chama?</b><span>Seu nome aparece aqui no início e nas mensagens para as clientes.</span></div><button class="btn btn-primary" data-act="meu-nome">Colocar</button></div>';
    else if (user && !escolheuMarcas) h += '<div class="install"><div class="tx"><b>Quais marcas você vende?</b><span>Agora o app também tem a Avon. Escolha as que você usa.</span></div><button class="btn btn-primary" data-act="minhas-marcas">Escolher</button></div>';

    const aniv = aniversariantes(7);
    if (aniv.length) {
      const hoje = aniv.filter(x => x.d === 0);
      h += '<section class="bday' + (hoje.length ? " today" : "") + '"><div class="bday-h"><span class="bday-ic">' + I.cake + '</span><div><b>' + (hoje.length ? (hoje.length === 1 ? "Hoje é aniversário da " + esc(hoje[0].c.nome.split(" ")[0]) + "!" : "Hoje tem " + hoje.length + " aniversariantes!") : "Aniversários da semana") + '</b><span>' + (hoje.length ? "Que tal mandar os parabéns?" : "Próximos 7 dias") + "</span></div></div>";
      h += '<div class="bday-list">' + aniv.map(x => { const w = linkParabens(x.c);
        return '<div class="bday-it"><button class="bday-who" data-act="ver-cliente" data-id="' + esc(x.c.id) + '">' + avatarC(x.c) + '<span><b>' + esc(x.c.nome) + "</b><span>" + (x.d === 0 ? "Hoje" : x.d === 1 ? "Amanhã" : "Em " + x.d + " dias") + " · " + fmtAniv(x.c.aniversario) + "</span></span></button>" +
          (w ? '<a class="bday-wa" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="Mandar parabéns no WhatsApp">' + I.whats + "</a>" : "") + "</div>"; }).join("") + "</div></section>";
    }
    h += calendarioAniv();
    h += '<div class="sec-h"><h2>Precisa de atenção</h2>' + (av.length ? '<span class="count">' + av.length + "</span>" : "") + "</div>";
    h += '<div class="att">';
    if (!av.length) h += '<div class="all-good"><span class="att-ico green">' + I.checkCircle + '</span><div class="att-txt"><b>Tudo em dia!</b><span>Nada acabando, nenhuma parcela ou boleto vencendo e nenhum ciclo fechando.</span></div></div>';
    av.slice(0, 12).forEach(a => {
      if (a.k === "ciclo") h += '<button class="att-item" data-act="go" data-tab="ciclos"><span class="att-ico ' + (a.sev ? "amber" : "red") + '">' + I.clock + '</span><span class="att-txt"><b>Ciclo ' + esc(MARCAS[a.c.marca] || "") + " fecha " + quando(a.d) + "</b><span>Faça o pedido até " + fmtNice(a.c.fim) + " para manter o desconto</span></span><span class=\"att-go\">" + I.chev + "</span></button>";
      if (a.k === "parc") h += '<button class="att-item" data-act="ver-cliente" data-id="' + esc(a.x.cliente.id) + '"><span class="att-ico ' + (a.sev ? "amber" : "red") + '">' + I.cash + '</span><span class="att-txt"><b>' + esc(a.x.cliente.nome) + " · " + brl(a.x.parcela.valor) + "</b><span>" + (a.d < 0 ? "Atrasada, venceu " : "Vence ") + quando(a.d) + " (" + fmtNice(a.x.parcela.vence) + ")</span></span><span class=\"att-go\">" + I.chev + "</span></button>";
      if (a.k === "boleto") h += '<button class="att-item" data-act="ver-boleto" data-id="' + esc(a.b.id) + '"><span class="att-ico ' + (a.sev ? "amber" : "red") + '">' + I.boleto + '</span><span class="att-txt"><b>Boleto ' + esc(a.b.descricao || "") + (parcTxt(a.b) ? " " + parcTxt(a.b) : "") + " · " + brl(a.b.valor) + "</b><span>" + (a.d < 0 ? "Atrasado, venceu " + quando(a.d) : "Vence " + quando(a.d)) + " (" + fmtNice(a.b.vence) + ")</span></span><span class=\"att-go\">" + I.chev + "</span></button>";
      if (a.k === "prod") { const q = Number(a.p.qtd) || 0; h += '<button class="att-item" data-act="editar-produto" data-id="' + esc(a.p.id) + '"><span class="att-ico ' + (q <= 0 ? "red" : "amber") + '">' + I.alert + '</span><span class="att-txt"><b>' + esc(a.p.nome) + "</b><span>" + (q <= 0 ? "Acabou" : q === 1 ? "Só resta 1 unidade" : "Restam " + q + " unidades") + " · " + esc(MARCAS[marcaKey(a.p.marca)]) + "</span></span><span class=\"att-go\">" + I.chev + "</span></button>"; }
    });
    h += "</div>";

    h += '<div class="sec-h"><h2>Ciclos</h2></div><div class="cyc-row">' + MINHAS.map(m => cycMini(m, cicloAtual(m))).join("") + "</div>";
    h += "</div>";
    return h;
  }
  function cycMini(m, c) {
    const color = COR[m];
    if (!c) return '<button class="cyc-mini" data-act="novo-ciclo" data-marca="' + m + '"><div class="ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" stroke="var(--line)" stroke-width="4"/></svg><div class="t" style="color:var(--ink-3)">' + I.plus.replace("<svg", '<svg style="width:20px;height:20px"') + '</div></div><div class="tx"><b>' + esc(MARCAS[m]) + "</b><span>Toque para pôr as datas</span></div></button>";
    const started = daysUntil(c.inicio) <= 0;
    const tot = Math.max(1, daysUntil(c.fim) - daysUntil(c.inicio) + 1);
    const left = started ? Math.max(0, daysUntil(c.fim)) : daysUntil(c.inicio);
    const frac = started ? Math.min(1, (tot - left) / tot) : 0;
    const C = 2 * Math.PI * 15;
    return '<button class="cyc-mini" data-act="go" data-tab="ciclos"><div class="ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" stroke="var(--line)" stroke-width="4"/><circle cx="18" cy="18" r="15" stroke="' + color + '" stroke-width="4" stroke-dasharray="' + (C * frac).toFixed(1) + " " + C.toFixed(1) + '"/></svg><div class="t num">' + left + "<small>" + (left === 1 ? "dia" : "dias") + '</small></div></div><div class="tx"><b>' + esc(MARCAS[m]) + "</b><span>" + (started ? "Fecha " + fmtNice(c.fim) : "Começa " + fmtNice(c.inicio)) + "</span>" + (c.pedidoFeito ? '<span style="color:var(--green)">Pedido feito</span>' : "") + "</div></button>";
  }

  /* Quanto vale o que está em casa agora. Produto sem o preço de venda fica fora do total, e sem custo
     fica fora do investido. O lucro previsto só conta quem tem os dois. */
  function valorEstoque(ps) {
    const com = ps.filter(p => Number(p.qtd) > 0), vende = com.filter(p => p.preco > 0), custa = com.filter(p => temCusto(p.custo));
    const soma = (l, f) => l.reduce((s, p) => s + f(p) * Number(p.qtd), 0) / 100;
    const ambos = vende.filter(p => temCusto(p.custo));
    return { com, vende, custa, ambos, unidades: com.reduce((s, p) => s + Number(p.qtd), 0),
      venda: soma(vende, p => cent(p.preco)), custo: soma(custa, p => cent(p.custo)), lucro: soma(ambos, p => cent(p.preco) - cent(p.custo)),
      marcas: Object.keys(MARCAS).map(k => [k, com.filter(p => marcaKey(p.marca) === k)]).filter(x => x[1].length)
        .map(([k, l]) => { const v = l.filter(p => p.preco > 0); return [k, v.length ? soma(v, p => cent(p.preco)) : null]; }) };
  }
  function cardValor(ps) {
    const V = valorEstoque(ps); if (!V.com.length) return "";
    const nv = V.com.length - V.vende.length, nc = V.com.length - V.custa.length, falta = '<b class="ve-x">Falta preço</b>';
    let h = '<section class="ve"><div class="ve-top"><div class="lbl">Valor total do estoque</div>' + (V.vende.length ? '<div class="v num">' + brl(V.venda) + "</div>" : '<div class="v ve-sem">Falta o preço de venda</div>') +
      '<div class="ve-s">A preço de venda · ' + V.unidades + (V.unidades === 1 ? " unidade" : " unidades") + "</div></div>";
    h += '<div class="ve-2"><div><span>Você pagou</span>' + (V.custa.length ? '<b class="num">' + brl(V.custo) + "</b>" : falta) + "<small>preço de custo</small></div>" +
      "<div><span>Lucro previsto</span>" + (V.ambos.length ? '<b class="num">' + sinal(V.lucro) + "</b>" : falta) + "<small>" + (nv || nc ? "só dos que têm custo e venda" : "se vender tudo") + "</small></div></div>";
    if (V.marcas.length > 1) h += '<div class="ve-m">' + V.marcas.map(([k, v]) => '<div><i class="' + k + '"></i><span>' + CURTA[k] + "</span>" + (v === null ? falta : '<b class="num">' + brl(v) + "</b>") + "</div>").join("") + "</div>";
    if (nv || nc) h += '<button class="ve-f" data-act="precos">' + I.alert + "<span><b>" + [nv ? nv + " sem preço de venda" : "", nc ? nc + " sem preço de custo" : ""].filter(Boolean).join(" e ") + "</b><span>" + (nv + nc === 1 ? "Ficou" : "Ficaram") + " fora da conta. Toque para preencher.</span></span>" + I.chev + "</button>";
    return h + "</section>";
  }

  function vEstoque() {
    const all = produtos();
    let h = '<div class="wrap page-top"><div class="page-h"><h1>Estoque</h1><button class="btn btn-dark" data-act="novo-produto">' + I.plus + "Produto</button></div>";
    const pend = Object.keys(lerRascunho()).length;
    const cta = '<button class="foto-cta ls-cta" data-act="lista"><span class="i">' + I.list + '</span><span class="tx"><b>Cadastrar em lista</b><span>' + (pend ? "Você marcou " + pend + (pend === 1 ? " produto" : " produtos") + " e ainda não salvou" : "Marque tudo o que você tem em casa de uma vez") + '</span></span><span class="att-go">' + I.chev + "</span></button>";
    if (!all.length) return h + cta + empty(I.box, "Nenhum produto ainda", "Cadastre seus produtos " + juntar(MINHAS.map(m => DA[m])) + " com a quantidade que você tem. O app avisa quando sobrar só 1.", "novo-produto", "Cadastrar um produto") + "</div>";
    // Os que têm unidades já aparecem no aviso do quadro de valor; aqui só quando todos os que faltam estão zerados
    const semP = all.some(p => Number(p.qtd) > 0 && faltaPreco(p)) ? 0 : all.filter(faltaPreco).length;
    const deOutra = all.filter(p => marcaKey(p.marca) === "outra"), semNome = deOutra.filter(p => !nomeOutra(p)).length;
    // "Outras marcas" mostra todas juntas; cada marca com nome ganha também um botão só dela
    const filtros = [["todas", "Todos · " + all.length], ...MINHAS.map(m => [m, CURTA[m]]), ...outrasUsadas(deOutra).map(n => [chaveOutra(n), n]), ...(deOutra.length ? [["outra", CURTA.outra]] : []), ["acabando", "Acabando · " + all.filter(isLow).length]];
    if (!filtros.some(([k]) => k === filtro)) filtro = "todas";
    const noFiltro = (p) => filtro === "todas" || (filtro === "acabando" ? isLow(p) : marcaKey(p.marca) === filtro || (nomeOutra(p) && chaveOutra(nomeOutra(p)) === filtro));
    const l = all.filter(p => noFiltro(p) && (!busca || norm(p.nome + " " + nomeOutra(p)).includes(norm(busca))));
    h += cardValor(all) + cta;
    h += '<label class="search">' + I.search + '<input type="search" id="busca" placeholder="Procurar produto" value="' + esc(busca) + '" autocomplete="off" aria-label="Procurar produto"></label>';
    h += '<div class="pills quebra" role="group">' + filtros.map(([k, t]) =>
      '<button class="pill" data-act="filtro" data-k="' + esc(k) + '" aria-pressed="' + (filtro === k) + '">' + esc(t) + "</button>").join("") + "</div>";
    if (filtro === "outra" && semNome) h += '<button class="foto-cta" data-act="qual-marca"><span class="i">' + I.bag + '</span><span class="tx"><b>Dizer qual é a marca</b><span>' + semNome + (semNome === 1 ? " produto ainda está" : " produtos ainda estão") + ' só como "Outra marca"</span></span><span class="att-go">' + I.chev + "</span></button>";
    if (semP) h += '<div class="ls-semp"><span>' + semP + (semP === 1 ? " produto" : " produtos") + ' sem preço</span><button class="lnk" data-act="precos">Preencher preços</button></div>';
    if (!l.length) h += '<div class="empty"><p>Nenhum produto encontrado.</p></div>';
    h += '<div class="list">' + l.map(prodCard).join("") + "</div></div>";
    return h;
  }
  function prodCard(p) {
    const q = Number(p.qtd) || 0, low = isLow(p);
    return '<article class="prod ' + marcaKey(p.marca) + (low ? " low" : "") + '"><div class="top">' + (p.foto ? '<img class="thumb" alt="" src="' + esc(p.foto) + '">' : '<span class="thumb ph ' + marcaKey(p.marca) + '">' + I.box + "</span>") + '<div style="min-width:0;flex:1"><div class="name">' + esc(p.nome) + '</div><div class="meta">' + chipMarca(p.marca, nomeOutra(p)) +
      (q <= 0 ? '<span class="chip red">Acabou</span>' : low ? '<span class="chip red">Acabando</span>' : "") + (p.preco ? '<span class="price num">' + brl(p.preco) + "</span>" : "") + "</div></div>" +
      '<div class="qty"><div class="n num">' + q + '</div><div class="u">' + (q === 1 ? "unid." : "unid.") + "</div></div></div>" +
      '<div class="acts"><div class="stepper"><button data-act="menos" data-id="' + esc(p.id) + '" aria-label="Tirar 1">' + I.minus + '</button><span class="gap"></span><button data-act="mais" data-id="' + esc(p.id) + '" aria-label="Colocar mais 1">' + I.plus + "</button></div>" +
      '<button class="btn btn-primary" data-act="vender" data-id="' + esc(p.id) + '"' + (q <= 0 ? " disabled" : "") + ">" + I.bag + "Vender</button>" +
      '<button class="btn btn-ghost btn-icon" data-act="editar-produto" data-id="' + esc(p.id) + '" aria-label="Editar">' + I.pencil + "</button></div></article>";
  }
  function empty(icon, title, text, act, label) {
    return '<div class="empty"><div class="ill">' + icon + "</div><b>" + esc(title) + "</b><p>" + esc(text) + '</p><button class="btn btn-primary btn-block" data-act="' + act + '">' + I.plus + esc(label) + "</button></div>";
  }

  function anivChip(c) {
    const d = diasAniv(c.aniversario); if (d === null) return "";
    return '<span class="chip ' + (d === 0 ? "bday-chip-today" : d <= 7 ? "bday-chip" : "gray") + '">' + I.cake.replace("<svg", '<svg style="width:14px;height:14px"') + (d === 0 ? "Hoje!" : c.aniversario.split("-").reverse().join("/")) + "</span>";
  }
  function vClientes() {
    const all = clientes();
    const nInad = inadAbertos().length;
    let h = '<div class="wrap page-top"><div class="page-h"><h1>Clientes</h1>' + (cliAba === "inad" ? "" : '<button class="btn btn-dark" data-act="novo-cliente">' + I.plus + "Cliente</button>") + "</div>";
    h += '<div class="seg" role="group">' + [["todas", "Clientes"], ["inad", "Inadimplência" + (nInad ? " · " + nInad : "")]].map(([k, t]) => '<button data-act="cli-aba" data-k="' + k + '" aria-pressed="' + (cliAba === k) + '">' + t + "</button>").join("") + "</div>";
    if (cliAba === "inad") return h + vInad() + "</div>";
    if (!all.length) return h + empty(I.people, "Nenhuma cliente ainda", "Quando você vender parcelado, a cliente aparece aqui com as parcelas que faltam.", "novo-cliente", "Cadastrar cliente") + "</div>";
    const tot = all.reduce((s, c) => s + devido(c), 0);
    h += '<div class="total-card"><div><div class="lbl">Total a receber</div><div class="v num">' + brl(tot) + '</div></div><div style="text-align:right"><div class="lbl">Com parcela aberta</div><div class="v num" style="font-size:1.3rem">' + all.filter(c => devido(c) > 0).length + "</div></div></div>";
    h += '<label class="search">' + I.search + '<input type="search" id="buscaCli" placeholder="Procurar por nome, Nº ou telefone" value="' + esc(busca) + '" autocomplete="off" aria-label="Procurar cliente"></label>';
    const cf = cfgNiveis();
    h += cardNiveis(all, cf);
    const l = all.filter(c => (!busca || norm(c.nome + " " + (c.codigo || "") + " " + (c.telefone || "")).includes(norm(busca))) && (!nivelFiltro || nivel(c, cf).id === nivelFiltro));
    if (nivelFiltro) h += '<div class="nv-filtro-on">Mostrando só ' + chipNivel({ id: nivelFiltro, nome: NIVEIS.find(n => n[0] === nivelFiltro)[1] }) + '<button class="lnk" data-act="nv-filtro" data-k="">mostrar todas</button></div>';
    if (!l.length) h += '<div class="empty"><p>Nenhuma cliente aqui.</p></div>';
    const numCod = (c) => { const n = parseInt(String(c.codigo || "").replace(/\D/g, ""), 10); return isNaN(n) ? Infinity : n; };
    l.sort((a, b) => numCod(a) - numCod(b) || String(a.codigo || "").localeCompare(String(b.codigo || "")) || a.nome.localeCompare(b.nome, "pt-BR"));
    h += '<div class="list">' + l.map(c => {
      const ab = abertas(c), prox = ab[0]; let tag;
      if (prox) { const d = daysUntil(prox.parcela.vence); tag = '<span class="chip ' + (d < 0 ? "red" : d <= 5 ? "amber" : "gray") + '">' + (d < 0 ? "Atrasada" : "Próxima " + fmtNice(prox.parcela.vence)) + "</span>"; }
      else tag = '<span class="chip green">Em dia</span>';
      const nv = nivel(c, cf), ind = inadDoCliente(c.id);
      return '<button class="cli" data-act="ver-cliente" data-id="' + esc(c.id) + '"><span class="av-wrap">' + avatarC(c) + selo(nv.id, "av-selo") + '</span><span class="tx"><b>' + codTag(c) + esc(c.nome) + "</b>" + (c.telefone ? '<span class="tel">' + esc(c.telefone) + "</span>" : "") + "<span class=\"tags\">" + chipNivel(nv) + (ind ? '<span class="chip red">Inadimplente</span>' : tag) + anivChip(c) + '</span></span><span class="rt"><b class="num">' + brl(devido(c)) + "</b><span>" + (ab.length ? ab.length + (ab.length === 1 ? " parcela" : " parcelas") : "nada aberto") + "</span></span></button>";
    }).join("") + "</div></div>";
    return h;
  }

  function vBoletos() {
    const all = boletos(), t = today();
    let h = '<div class="wrap page-top"><div class="page-h"><h1>Boletos</h1><button class="btn btn-dark" data-act="novo-boleto">' + I.plus + "Boleto</button></div>";
    if (!all.length) return h + empty(I.boleto, "Nenhum boleto ainda", "Anote os boletos que você tem para pagar, com vencimento, valor e parcela. O app avisa antes de vencer.", "novo-boleto", "Anotar boleto") + "</div>";
    const abertos = all.filter(b => !b.pago), pagos = all.filter(b => b.pago).sort((a, b) => String(b.pagoEm).localeCompare(String(a.pagoEm)));
    const fimMes = isoDate(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0));
    const doMes = abertos.filter(b => b.vence <= fimMes), atrasados = abertos.filter(b => b.vence < t);
    h += '<div class="total-card"><div><div class="lbl">A pagar até o fim do mês</div><div class="v num">' + brl(doMes.reduce((s, b) => s + (Number(b.valor) || 0), 0)) + '</div></div><div style="text-align:right"><div class="lbl">' + (atrasados.length ? "Atrasados" : "Em aberto") + '</div><div class="v num" style="font-size:1.3rem">' + (atrasados.length || abertos.length) + "</div></div></div>";
    h += '<div class="pills" role="group">' + [["abertos", "A pagar · " + abertos.length], ["pagos", "Pagos · " + pagos.length]].map(([k, tt]) => '<button class="pill" data-act="bol-filtro" data-k="' + k + '" aria-pressed="' + (bolFiltro === k) + '">' + tt + "</button>").join("") + "</div>";
    const l = bolFiltro === "pagos" ? pagos : abertos;
    if (!l.length) h += '<div class="empty"><p>' + (bolFiltro === "pagos" ? "Nenhum boleto pago ainda." : "Nenhum boleto para pagar. Tudo em dia!") + "</p></div>";
    h += '<div class="list">' + l.map(b => {
      const d = daysUntil(b.vence), dt = toDate(b.vence);
      const chip = b.pago ? '<span class="chip green">Pago ' + fmtNice(b.pagoEm) + "</span>" : '<span class="chip ' + (d < 0 ? "red" : d <= 3 ? "amber" : "gray") + '">' + (d < 0 ? "Atrasado" : d === 0 ? "Vence hoje" : "Vence " + quando(d)) + "</span>";
      return '<div class="bol' + (b.pago ? " pago" : d < 0 ? " atr" : d <= 3 ? " perto" : "") + '"><button class="bol-main" data-act="ver-boleto" data-id="' + esc(b.id) + '"><span class="bol-dt"><b class="num">' + dt.getDate() + "</b><span>" + MESES[dt.getMonth()] + '</span></span><span class="bol-tx"><b>' + esc(b.descricao || "Boleto") + "</b><span class=\"tags\">" + (parcTxt(b) ? '<span class="chip plum num">Parcela ' + parcTxt(b) + "</span>" : "") + chip + '</span></span><span class="bol-v num">' + brl(b.valor) + "</span></button>" +
        (b.pago ? "" : '<div class="row bol-acts">' + (b.codigo ? '<button class="btn btn-ghost" data-act="copiar-boleto" data-id="' + esc(b.id) + '">' + I.copy + "Copiar código</button>" : "") + '<button class="btn btn-green" data-act="pagar-boleto" data-id="' + esc(b.id) + '">' + I.check + "Paguei</button></div>") + "</div>";
    }).join("") + "</div></div>";
    return h;
  }
  function fBoleto(id) {
    const b = id ? S.vendas[id] : null;
    const ult = !b ? boletos().slice(-1)[0] : null;
    openSheet(b ? "Editar boleto" : "Novo boleto",
      '<label class="field">O que é<input type="text" id="fb-desc" value="' + esc(b ? b.descricao : "") + '" placeholder="Ex: Pedido do ciclo 17"></label>' +
      '<div class="row"><label class="field">Valor<input type="text" inputmode="decimal" id="fb-valor" value="' + (b ? moneyInput(b.valor) : "") + '" placeholder="R$ 0,00"></label><label class="field">Vencimento<input type="date" id="fb-venc" value="' + (b ? b.vence : addDays(today(), 7)) + '"></label></div>' +
      '<div class="field">Parcela<span class="hint">Ex: 1 de 5, 3 de 5. Se for um boleto só, deixe 1 de 1.</span><div class="row parc-nr"><input type="number" inputmode="numeric" min="1" id="fb-p" value="' + (b ? b.parcela || 1 : 1) + '" aria-label="Número da parcela"><span>de</span><input type="number" inputmode="numeric" min="1" id="fb-t" value="' + (b ? b.total || 1 : 1) + '" aria-label="Total de parcelas"></div></div>' +
      (!b ? '<label class="check" id="fb-serie-w" hidden><input type="checkbox" id="fb-serie" checked><span id="fb-serie-t"></span></label>' : "") +
      '<label class="field">Código de barras<span class="hint">Opcional. Cole a linha digitável para copiar na hora de pagar.</span><input type="text" inputmode="numeric" id="fb-cod" value="' + esc(b ? b.codigo || "" : "") + '" placeholder="00190.00009 01234.567890 ..."></label>' +
      '<p class="err" id="fb-err" hidden></p><button class="btn btn-primary btn-block" id="fb-ok">' + I.check + "Salvar boleto</button>" +
      (b && b.pago ? '<button class="btn btn-ghost btn-block" id="fb-despagar">Não paguei ainda (desmarcar)</button>' : "") +
      (b ? '<div id="fb-del"><button class="btn btn-line btn-block">' + I.trash + "Apagar boleto</button></div>" : ""),
      sh => {
        const num = (sel) => Math.max(1, parseInt($(sel, sh).value, 10) || 1);
        const upd = () => { const w = $("#fb-serie-w", sh); if (!w) return; const p = num("#fb-p"), tt = num("#fb-t"), falta = tt - p;
          w.hidden = falta < 1; $("#fb-serie-t", sh).textContent = "Anotar também as próximas " + (falta === 1 ? "parcela" : falta + " parcelas") + " (" + (p + 1) + "/" + tt + (falta > 1 ? " a " + tt + "/" + tt : "") + "), com o mesmo valor, vencendo uma por mês"; };
        $("#fb-p", sh).oninput = upd; $("#fb-t", sh).oninput = upd; upd();
        if (!b) $("#fb-desc", sh).focus();
        $("#fb-ok", sh).onclick = () => {
          const valor = parseMoney($("#fb-valor", sh).value), venc = $("#fb-venc", sh).value, p = num("#fb-p"), tt = Math.max(num("#fb-t"), p);
          if (!valor) return showErr(sh, "#fb-err", "Coloque o valor do boleto.");
          if (!venc) return showErr(sh, "#fb-err", "Coloque a data de vencimento.");
          const base = { tipo: "boleto", descricao: $("#fb-desc", sh).value.trim() || "Boleto", valor, vence: venc, parcela: p, total: tt, codigo: $("#fb-cod", sh).value.trim() };
          if (b) { put("vendas", id, Object.assign({}, b, base)); closeSheet(); toast("Boleto salvo"); return; }
          const grupo = uid();
          put("vendas", uid(), Object.assign({ grupo, pago: false, pagoEm: "", criadoEm: today() }, base));
          let n = 1;
          if ($("#fb-serie", sh) && $("#fb-serie", sh).checked && tt > p) for (let k = p + 1; k <= tt; k++, n++) put("vendas", uid(), Object.assign({ grupo, pago: false, pagoEm: "", criadoEm: today() }, base, { parcela: k, vence: addMonths(venc, k - p), codigo: "" }));
          bolFiltro = "abertos"; closeSheet(); toast(n > 1 ? n + " boletos anotados" : "Boleto anotado");
          if (tab !== "boletos") { tab = "boletos"; writeJSON("estoque-jacque:tab", tab); render(); }
        };
        if (b && b.pago) $("#fb-despagar", sh).onclick = () => { put("vendas", id, Object.assign({}, b, { pago: false, pagoEm: "" })); closeSheet(); toast("Boleto voltou para A pagar"); };
        if (b) $("#fb-del button", sh).onclick = () => askConfirm($("#fb-del", sh), "Apagar este boleto?", "Apagar", () => { del("vendas", id); closeSheet(); toast("Boleto apagado"); });
      });
  }
  function fPagarBoleto(id) {
    const b = S.vendas[id]; if (!b) return;
    openSheet("Paguei o boleto",
      '<p style="color:var(--ink-2)">' + esc(b.descricao || "Boleto") + (parcTxt(b) ? " · parcela " + parcTxt(b) : "") + ' · <b class="num">' + brl(b.valor) + "</b></p>" + dataHTML("pb-data", "Dia em que você pagou") +
      '<button class="btn btn-green btn-block" id="pb-ok">' + I.check + "Confirmar</button>",
      sh => { dataMount(sh, "pb-data"); $("#pb-ok", sh).onclick = () => { put("vendas", id, Object.assign({}, b, { pago: true, pagoEm: $("#pb-data", sh).value || today() })); closeSheet(); toast("Boleto pago!"); }; });
  }
  function vCiclos() {
    let h = '<div class="wrap page-top"><div class="page-h"><h1>Ciclos</h1><button class="btn btn-dark" data-act="novo-ciclo">' + I.plus + "Ciclo</button></div>";
    h += '<p style="color:var(--ink-2)">Coloque as datas de cada ciclo. O app avisa 5 dias antes de fechar, até você marcar que já fez o pedido.</p>';
    const all = ciclos(), t = today();
    MINHAS.forEach(m => {
      const fut = all.filter(c => c.marca === m && c.fim >= t);
      const old = all.filter(c => c.marca === m && c.fim < t).slice(-1);
      h += '<div class="brand-h"><span class="dot" style="background:' + COR[m] + '"></span><h2>' + esc(MARCAS[m]) + "</h2></div>";
      h += '<button class="btn btn-ghost btn-block" data-act="novo-ciclo" data-marca="' + m + '">' + I.plus + "Adicionar ciclo " + DA[m] + "</button>";
      fut.forEach(c => h += cycCard(c));
      old.forEach(c => h += cycCard(c, true));
    });
    return h + "</div>";
  }
  function cycCard(c, old) {
    const dF = daysUntil(c.fim), dI = daysUntil(c.inicio);
    const tot = Math.max(1, dF - dI + 1), passed = Math.min(tot, Math.max(0, -dI + 1));
    const started = dI <= 0;
    const big = old ? "—" : started ? Math.max(0, dF) : dI;
    const lbl = old ? "encerrado" : started ? (dF === 1 ? "dia para fechar" : "dias para fechar") : (dI === 1 ? "dia para começar" : "dias para começar");
    let chip = old ? '<span class="chip gray">Encerrado</span>' : !started ? '<span class="chip gray">Ainda não começou</span>' : c.pedidoFeito ? '<span class="chip green">Pedido feito</span>' : '<span class="chip ' + (dF <= 1 ? "red" : dF <= 5 ? "amber" : "gray") + '">Fecha ' + quando(dF) + "</span>";
    return '<article class="cyc' + (old ? " old" : "") + '"><div class="hd"><div class="big num">' + big + "<small>" + lbl + '</small></div><div class="info"><b>' + esc(c.nome || "Ciclo") + "</b><span>" + fmtNice(c.inicio) + " até " + fmtNice(c.fim) + "</span>" + chip + "</div></div>" +
      (!old && started ? '<div class="track" role="img" aria-label="' + Math.round(passed / tot * 100) + '% do ciclo já passou"><i style="width:' + Math.round(passed / tot * 100) + '%"></i></div>' : "") +
      (!old ? '<label class="toggle">Já fiz o pedido deste ciclo<input type="checkbox" data-act="toggle-pedido" data-id="' + esc(c.id) + '"' + (c.pedidoFeito ? " checked" : "") + "></label>" : "") +
      '<button class="btn btn-line" data-act="editar-ciclo" data-id="' + esc(c.id) + '">' + I.pencil + "Editar datas</button></article>";
  }

  /* ================= relatórios ================= */
  let periodo = "mes", relAba = "geral", relMeses = 6, anoMarca = "todas";
  // Marca de uma venda: a que ficou gravada, a do produto, ou a do catálogo pelo nome
  const catMarca = {};
  (window.CATALOGO || []).forEach(x => { catMarca[norm(x.nome)] = x.marca; });
  const marcaVenda = (v) => marcaKey(v.marca || (S.produtos[v.produtoId] || {}).marca || catMarca[norm(v.produtoNome || "")] || "");
  let vendasTodas = false;
  function porMarca(nMeses) {
    const t = toDate(today()), out = [];
    for (let i = 0; i < nMeses; i++) {
      const d = new Date(t.getFullYear(), t.getMonth() - i, 1), f = [isoDate(d), isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
      const m = { d }; [...PRINCIPAIS, "outra"].forEach(k => { m[k] = { v: 0, q: 0, prod: {} }; });
      vendasReais().filter(v => dentro(v.data, f)).forEach(v => {
        const mv = marcaVenda(v), x = m[usoMarca(mv) ? mv : "outra"], nm = v.produtoNome || "Produto", q = Number(v.qtd) || 0;
        x.v += Number(v.valor) || 0; x.q += q;
        x.prod[nm] = x.prod[nm] || { nome: nm, q: 0, v: 0 }; x.prod[nm].q += q; x.prod[nm].v += Number(v.valor) || 0;
      });
      [...PRINCIPAIS, "outra"].forEach(k => { m[k].top = Object.values(m[k].prod).sort((a, b) => b.q - a.q || b.v - a.v)[0] || null; });
      out.push(m);
    }
    return out;
  }
  function graficoMarcas(ms) {
    const meses = ms.slice().reverse(), n = meses.length;
    const max = Math.max(1, ...meses.map(m => Math.max(...MINHAS.map(k => m[k].v))));
    const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
    const W = 340, H = 190, L = 44, B = 26, T = 10, cw = (W - L - 6) / n, nb = MINHAS.length, bw = Math.min(16, cw / (nb + 1));
    const y = v => T + (H - T - B) * (1 - v / nice);
    const fmtK = v => v >= 1000 ? (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : Math.round(v).toLocaleString("pt-BR");
    let svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Vendas ' + juntar(MINHAS.map(m => DA[m])) + ' mês a mês">';
    [0, .5, 1].forEach(k => { const v = nice * k, yy = y(v).toFixed(1); svg += '<line x1="' + L + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" class="grid"/><text x="' + (L - 6) + '" y="' + (+yy + 4) + '" class="ax" text-anchor="end">' + fmtK(v) + "</text>"; });
    svg += '<rect x="' + (L + cw * (n - 1) + 2).toFixed(1) + '" y="' + T + '" width="' + (cw - 4).toFixed(1) + '" height="' + (H - T - B + 4) + '" rx="10" class="now-bg"/>';
    meses.forEach((m, i) => {
      const cx = L + cw * i + cw / 2, hb = (v) => Math.max(v > 0 ? 2 : 0, (H - T - B) * v / nice);
      MINHAS.forEach((k, j) => { const x = cx - (nb * bw + (nb - 1) * 2) / 2 + j * (bw + 2), v = m[k].v;
        svg += '<rect x="' + x.toFixed(1) + '" y="' + (H - B - hb(v)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hb(v).toFixed(1) + '" rx="3" class="b-' + k + '"><title>' + CURTA[k] + " " + brl(v) + "</title></rect>"; });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" class="ax' + (i === n - 1 ? " now" : "") + '" text-anchor="middle">' + (n > 6 ? MESES[m.d.getMonth()].charAt(0).toUpperCase() : MESES[m.d.getMonth()]) + "</text>";
    });
    return svg + "</svg>";
  }
  // ===== Ano a ano: dados lançados à mão (ano anterior) + vendas do app =====
  const histEntry = (ano) => Object.entries(S.vendas).find(([, v]) => v.tipo === "historico" && +v.ano === +ano) || null;
  const histDoc = (ano) => { const e = histEntry(ano); return e ? e[1] : null; };
  function vendasMes(ano, mes, marca) { // mes 0..11; usa o valor lançado à mão se houver, senão as vendas do app
    const h = histDoc(ano), mm = pad(mes + 1), hm = h && h.meses && h.meses[mm];
    const ks = marca === "todas" ? PRINCIPAIS : [marca];
    if (hm && ks.some(k => hm[k] !== undefined && hm[k] !== null && hm[k] !== "")) return { v: ks.reduce((s, k) => s + (Number(hm[k]) || 0), 0), manual: true };
    const f = [ano + "-" + mm + "-01", isoDate(new Date(ano, mes + 1, 0))];
    return { v: vendasReais().filter(v => dentro(v.data, f) && (marca === "todas" ? true : marcaVenda(v) === marca)).reduce((s, v) => s + (Number(v.valor) || 0), 0), manual: false };
  }
  function vRelAnos() {
    const hoje = new Date(), A = hoje.getFullYear(), P = A - 1, mAtual = hoje.getMonth();
    const ant = [], atu = [];
    for (let m = 0; m < 12; m++) { ant.push(vendasMes(P, m, anoMarca)); atu.push(vendasMes(A, m, anoMarca)); }
    // projeção: quanto este ano está acima/abaixo do ano passado nos meses já fechados (ou até agora)
    // só meses fechados em que os dois anos têm venda (mês sem dado no app não conta como zero)
    let baseA = 0, baseP = 0, nBase = 0; for (let m = 0; m < mAtual; m++) if (atu[m].v > 0 && ant[m].v > 0) { baseA += atu[m].v; baseP += ant[m].v; nBase++; }
    const fator = baseP > 0 && baseA > 0 ? baseA / baseP : 1;
    const proj = ant.map((x, m) => m > mAtual ? x.v * fator : null);
    // compara só os meses deste ano que têm venda anotada, com os mesmos meses do ano passado
    const comDado = atu.map((x, m) => m <= mAtual && x.v > 0);
    const somaAntAte = ant.reduce((s, x, m) => s + (comDado[m] ? x.v : 0), 0), somaAtuAte = atu.reduce((s, x, m) => s + (comDado[m] ? x.v : 0), 0);
    const mesesTxt = (() => { const ms = comDado.map((c, m) => c ? m : -1).filter(m => m >= 0); return ms.length ? (ms.length === 1 ? MESES[ms[0]] : MESES[ms[0]] + " a " + MESES[ms[ms.length - 1]]) : "nenhum mês"; })();
    const projAno = atu.slice(0, mAtual + 1).reduce((s, x) => s + x.v, 0) + proj.reduce((s, x) => s + (x || 0), 0);
    const totAnt = ant.reduce((s, x) => s + x.v, 0);
    const pct = (a, b) => b > 0 ? Math.round((a / b - 1) * 100) : null;
    const pctTxt = (n) => n === null ? "" : (n >= 0 ? "+" : "−") + Math.abs(n) + "%";
    let h = '<div class="pills" role="group">' + [["todas", "Tudo"], ...MINHAS.map(m => [m, CURTA[m]])].map(([k, t]) => '<button class="pill" data-act="ano-marca" data-k="' + k + '" aria-pressed="' + (anoMarca === k) + '">' + t + "</button>").join("") + "</div>";
    const temAnt = totAnt > 0;
    if (!temAnt) h += '<div class="alt"><b>Coloque as vendas de ' + P + '</b><p>Lance quanto você vendeu em cada mês do ano passado. O app compara com ' + A + " e faz a projeção dos próximos meses.</p></div>";
    h += '<button class="btn ' + (temAnt ? "btn-ghost" : "btn-primary") + ' btn-block" data-act="hist-ano" data-k="' + P + '">' + I.pencil + (temAnt ? "Editar as vendas de " + P : "Lançar as vendas de " + P) + "</button>";
    const p1 = pct(somaAtuAte, somaAntAte);
    h += '<div class="kpis"><div class="kpi v"><span class="lbl">' + A + " até agora</span><span class=\"val num\">" + brl(somaAtuAte) + '</span><span class="sub">' + mesesTxt + "</span></div>" +
      '<div class="kpi g"><span class="lbl">' + P + ' nos mesmos meses</span><span class="val num">' + brl(somaAntAte) + '</span><span class="sub">' + (p1 === null ? "sem dados" : pctTxt(p1) + " este ano") + "</span></div>" +
      '<div class="kpi r"><span class="lbl">' + P + ' inteiro</span><span class="val num">' + brl(totAnt) + "</span></div>" +
      '<div class="kpi pos"><span class="lbl">Projeção ' + A + '</span><span class="val num">' + (temAnt ? brl(projAno) : "—") + '</span><span class="sub">' + (temAnt ? "se continuar no mesmo ritmo" : "precisa do ano passado") + "</span></div></div>";
    // gráfico
    const max = Math.max(1, ...ant.map(x => x.v), ...atu.map(x => x.v), ...proj.map(x => x || 0));
    const nice = (() => { const q = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / q) * q; })();
    const W = 340, H = 190, L = 44, B = 26, T = 10, cw = (W - L - 6) / 12, bw = Math.min(9, cw / 2.6);
    const y = v => T + (H - T - B) * (1 - v / nice), hb = v => Math.max(v > 0 ? 2 : 0, (H - T - B) * v / nice);
    const fmtK = v => v >= 1000 ? (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : Math.round(v).toLocaleString("pt-BR");
    let svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Vendas de ' + P + " e " + A + ' mês a mês">';
    [0, .5, 1].forEach(k => { const v = nice * k, yy = y(v).toFixed(1); svg += '<line x1="' + L + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" class="grid"/><text x="' + (L - 6) + '" y="' + (+yy + 4) + '" class="ax" text-anchor="end">' + fmtK(v) + "</text>"; });
    for (let m = 0; m < 12; m++) {
      const cx = L + cw * m + cw / 2;
      svg += '<rect x="' + (cx - bw - .5).toFixed(1) + '" y="' + (H - B - hb(ant[m].v)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hb(ant[m].v).toFixed(1) + '" rx="2" class="b-ant"><title>' + P + " " + brl(ant[m].v) + "</title></rect>";
      if (m <= mAtual) svg += '<rect x="' + (cx + .5).toFixed(1) + '" y="' + (H - B - hb(atu[m].v)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hb(atu[m].v).toFixed(1) + '" rx="2" class="b-atu"><title>' + A + " " + brl(atu[m].v) + "</title></rect>";
      else if (proj[m]) svg += '<rect x="' + (cx + 1).toFixed(1) + '" y="' + (H - B - hb(proj[m]) + .5).toFixed(1) + '" width="' + (bw - 1).toFixed(1) + '" height="' + Math.max(0, hb(proj[m]) - 1).toFixed(1) + '" rx="2" class="b-proj"><title>Projeção ' + brl(proj[m]) + "</title></rect>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" class="ax' + (m === mAtual ? " now" : "") + '" text-anchor="middle">' + MESES[m].charAt(0).toUpperCase() + "</text>";
    }
    svg += "</svg>";
    h += '<div class="card-r"><div class="r-h"><b>' + P + " × " + A + '</b><span class="legend"><i class="lg-ant"></i>' + P + ' <i class="lg-atu"></i>' + A + ' <i class="lg-proj"></i>Projeção</span></div><div class="chart-wrap">' + svg + "</div></div>";
    // tabela
    h += '<div class="card-r"><div class="r-h"><b>Mês a mês</b><span>' + (anoMarca === "todas" ? "Todas as marcas" : MARCAS[anoMarca]) + "</span></div>";
    h += '<div class="yy"><div class="yy-r yy-h"><span>Mês</span><span>' + P + "</span><span>" + A + "</span><span></span></div>";
    for (let m = 0; m < 12; m++) {
      const fut = m > mAtual, d = fut || !atu[m].v || m === mAtual ? null : pct(atu[m].v, ant[m].v);
      h += '<div class="yy-r' + (m === mAtual ? " now" : "") + (fut ? " fut" : "") + '"><span>' + MESES[m] + '</span><span class="num">' + (ant[m].v ? brl(ant[m].v) : "—") + '</span><span class="num">' + (fut ? (proj[m] ? "≈ " + brl(proj[m]) : "—") : (atu[m].v ? brl(atu[m].v) : "—")) + '</span><span class="yy-p ' + (d === null ? "" : d >= 0 ? "up" : "down") + '">' + (fut ? (proj[m] ? "proj." : "") : pctTxt(d)) + "</span></div>";
    }
    h += '</div><p class="r-note">' + (temAnt ? (nBase ? "A projeção usa o ano passado ajustado pelo ritmo de " + A + " (" + (fator >= 1 ? "+" : "−") + Math.abs(Math.round((fator - 1) * 100)) + "% nos " + nBase + (nBase === 1 ? " mês" : " meses") + " com dados nos dois anos)." : "Ainda não tem mês fechado com dados nos dois anos, então a projeção repete o ano passado.") + " É uma estimativa, não uma promessa." : "Lance as vendas do ano passado para ver a projeção.") + "</p></div>";
    return h;
  }
  function fHistorico(ano) {
    const h = histDoc(ano) || { tipo: "historico", ano, meses: {} };
    const val = (mm, k) => { const x = h.meses[mm]; return x && x[k] !== undefined && x[k] !== "" ? moneyInput(x[k]) : ""; };
    // Marca que não está em uso, mas já tem valor neste ano, também aparece para não se perder.
    const ks = PRINCIPAIS.filter(k => MINHAS.includes(k) || Object.values(h.meses).some(x => x && x[k]));
    let rows = "";
    for (let m = 0; m < 12; m++) { const mm = pad(m + 1), nm = MESES_LONGO[m];
      rows += '<div class="hi-r"><span class="hi-m">' + nm.charAt(0).toUpperCase() + nm.slice(1) + '</span>' + ks.map(k => '<input type="text" inputmode="decimal" data-mm="' + mm + '" data-k="' + k + '" value="' + val(mm, k) + '" placeholder="R$ 0" aria-label="' + CURTA[k] + " em " + nm + '">').join("") + '</div>'; }
    openSheet("Vendas de " + ano,
      '<p style="color:var(--ink-2)">Coloque quanto você vendeu em cada mês. Pode deixar em branco o que não souber. Esses valores são usados só para comparar e projetar.</p>' +
      '<div class="hi hi-' + ks.length + '"><div class="hi-r hi-h"><span></span>' + ks.map(k => '<span class="chip ' + k + '">' + CURTA[k] + "</span>").join("") + "</div>" + rows + '</div><div class="summary" id="hi-sum"></div>' +
      '<button class="btn btn-primary btn-block" id="hi-ok">' + I.check + "Salvar " + ano + "</button>",
      sh => {
        const ins = sh.querySelectorAll(".hi input");
        const upd = () => { const t = {}; ks.forEach(k => { t[k] = 0; }); ins.forEach(i => { t[i.dataset.k] += parseMoney(i.value); });
          $("#hi-sum", sh).innerHTML = [...ks.map(k => [CURTA[k] + " no ano", t[k]]), ["Total", ks.reduce((s, k) => s + t[k], 0)]].map(([a, v]) => '<div class="ln"><span>' + a + "</span><b>" + brl(v) + "</b></div>").join(""); };
        ins.forEach(i => i.oninput = upd); upd();
        $("#hi-ok", sh).onclick = () => {
          const meses = {};
          ins.forEach(i => { if (i.value.trim() === "") return; (meses[i.dataset.mm] = meses[i.dataset.mm] || {})[i.dataset.k] = parseMoney(i.value); });
          const e = histEntry(ano); put("vendas", e ? e[0] : uid(), { tipo: "historico", ano, meses });
          closeSheet(); toast("Vendas de " + ano + " salvas");
        };
      });
  }
  function vRelMarcas() {
    const ms = porMarca(relMeses);
    const tot = k => ms.reduce((s, m) => s + m[k].v, 0);
    let h = '<div class="pills" role="group">' + [[6, "Últimos 6 meses"], [12, "Últimos 12 meses"]].map(([k, t]) => '<button class="pill" data-act="rel-meses" data-k="' + k + '" aria-pressed="' + (relMeses === k) + '">' + t + "</button>").join("") + "</div>";
    h += '<div class="kpis kpis-2 n' + MINHAS.length + '">' + MINHAS.map(k => '<div class="kpi ' + k + '"><span class="lbl">' + MARCAS[k] + '</span><span class="val num">' + brl(tot(k)) + '</span><span class="sub">em ' + relMeses + " meses</span></div>").join("") + "</div>";
    h += '<div class="card-r"><div class="r-h"><b>Vendas por marca</b><span class="legend">' + MINHAS.map(k => '<i class="lg-' + k + '"></i>' + CURTA[k]).join(" ") + '</span></div><div class="chart-wrap">' + graficoMarcas(ms) + "</div></div>";
    h += '<div class="sec-h"><h2>Mês a mês</h2></div>';
    const linha = (k, m) => { const x = m[k]; return '<div class="mm-ln ' + k + '"><div class="mm-top"><span class="chip ' + k + '">' + (k === "outra" ? CURTA.outra : MARCAS[k]) + '</span><b class="num">' + brl(x.v) + '</b></div><div class="mm-sub">' +
      (x.top ? '<span class="mm-top-p">' + I.trophy + "<span>Mais vendido: <b>" + esc(x.top.nome) + "</b> · " + x.top.q + " unid.</span></span>" : "<span>Nenhuma venda</span>") + (x.q ? '<span class="mm-q num">' + x.q + " unid. no mês</span>" : "") + "</div></div>"; };
    ms.forEach((m, i) => {
      const nome = MESES_LONGO[m.d.getMonth()], tit = nome.charAt(0).toUpperCase() + nome.slice(1) + (m.d.getFullYear() !== new Date().getFullYear() ? " de " + m.d.getFullYear() : "") + (i === 0 ? " (este mês)" : "");
      h += '<div class="card-r mm"><div class="r-h"><b>' + tit + '</b><span class="num">' + brl([...MINHAS, "outra"].reduce((s, k) => s + m[k].v, 0)) + "</span></div>" + MINHAS.map(k => linha(k, m)).join("") + (m.outra.q ? linha("outra", m) : "") + "</div>";
    });
    return h;
  }
  const vendasReais = () => list("vendas", (a, b) => String(b.data).localeCompare(String(a.data))).filter(v => !v.tipo);
  const gastos = () => list("vendas", (a, b) => String(b.data).localeCompare(String(a.data))).filter(v => v.tipo === "gasto");
  function faixa(p) {
    const t = toDate(today()), y = t.getFullYear(), m = t.getMonth();
    if (p === "mes") return [isoDate(new Date(y, m, 1)), isoDate(new Date(y, m + 1, 0)), "Este mês"];
    if (p === "passado") return [isoDate(new Date(y, m - 1, 1)), isoDate(new Date(y, m, 0)), "Mês passado"];
    if (p === "ano") return [y + "-01-01", y + "-12-31", "Este ano"];
    return ["0000-00-00", "9999-99-99", "Desde o começo"];
  }
  const dentro = (d, f) => d && d >= f[0] && d <= f[1];
  const ehSaldoAnterior = (cp) => cp.descricao === "Valor em aberto anterior";
  /* ---------- lucro ----------
     Cada venda guarda o custo do dia (custoUn), para o passado não mudar quando o custo do produto mudar.
     Pedido e boleto não descontam do lucro: o custo do produto já desconta quando ele é vendido. */
  const ehDespesa = (g) => g.categoria === "despesa";
  const custoVenda = (v) => temCusto(v.custoUn) ? Math.round(cent(v.custoUn) * (Number(v.qtd) || 0)) : null;
  // Compra da ficha da cliente que nasceu desta venda. Vendas antigas não têm compraId: acha pela data, valor e nome.
  function compraDaVenda(v) {
    const c = S.clientes[v.clienteId]; if (!c) return null;
    const cps = c.compras || [];
    if (v.compraId) return cps.find(x => x.id === v.compraId) || null;
    const desc = (v.qtd > 1 ? v.qtd + "x " : "") + v.produtoNome;
    return cps.find(x => x.data === v.data && cent(x.valor) === cent(v.valor) && x.descricao === desc) || null;
  }
  // Quanto da venda já foi pago, de 0 a 1. null = a compra foi apagada da ficha e não dá para saber.
  function partePaga(v) {
    if (!v.clienteId) return 1;
    const cp = compraDaVenda(v); if (!cp) return null;
    const ps = cp.parcelas || [], tot = ps.reduce((s, x) => s + cent(x.valor), 0);
    return tot ? ps.reduce((s, x) => s + (x.pago ? cent(x.valor) : 0), 0) / tot : 1;
  }
  function lucroVenda(v) {
    const custo = custoVenda(v); if (custo === null) return null;
    const lucro = cent(v.valor) - custo, parte = partePaga(v), rec = parte === null ? 0 : Math.round(lucro * parte);
    return { custo: custo / 100, lucro: lucro / 100, parte, recebido: rec / 100, falta: parte === null ? 0 : (lucro - rec) / 100, semFicha: parte === null ? lucro / 100 : 0 };
  }
  function lucroPeriodo(f) {
    const vend = vendasReais().filter(v => dentro(v.data, f)), com = [], sem = [];
    vend.forEach(v => { const l = lucroVenda(v); if (l) com.push(Object.assign({ v }, l)); else sem.push(v); });
    const desp = somaC(gastos().filter(g => ehDespesa(g) && dentro(g.data, f)));
    const vendido = somaC(com, x => x.v.valor), custo = somaC(com, x => x.custo);
    return { com, sem, desp, vendido, custo, liquido: (cent(vendido) - cent(custo) - cent(desp)) / 100,
      recebido: (cent(somaC(com, x => x.recebido)) - cent(desp)) / 100, falta: somaC(com, x => x.falta), semFicha: somaC(com, x => x.semFicha) };
  }
  // O que ainda está sem custo: produtos do estoque e vendas já feitas, juntos por produto.
  function semCusto() {
    const m = {};
    produtos().forEach(p => { if (!temCusto(p.custo)) m[p.id] = { nome: p.nome, pid: p.id, vendas: [], atual: null }; });
    vendasReais().forEach(v => {
      if (temCusto(v.custoUn)) return;
      const p = S.produtos[v.produtoId], k = p ? v.produtoId : "n:" + norm(v.produtoNome);
      m[k] = m[k] || { nome: p ? p.nome : v.produtoNome || "Produto", pid: p ? v.produtoId : "", vendas: [], atual: p && temCusto(p.custo) ? p.custo : null };
      m[k].vendas.push(v.id);
    });
    return Object.values(m).sort((a, b) => b.vendas.length - a.vendas.length || norm(a.nome).localeCompare(norm(b.nome)));
  }
  function cardLucro(f) {
    const L = lucroPeriodo(f), faltam = semCusto(), nada = !L.com.length && !L.desp;
    const ln = (a, b, cls) => '<div class="lu-ln' + (cls ? " " + cls : "") + '"><span>' + a + '</span><b class="num">' + b + "</b></div>";
    let h = '<section class="lucro"><div class="lu-top"><span class="lbl">Lucro líquido</span><span>' + esc(f[2]) + "</span></div>";
    if (nada) h += '<div class="lu-v num">—</div><p class="lu-x">' + (L.sem.length ? "Falta dizer quanto você pagou pelos produtos vendidos." : "Nenhuma venda nesse período.") + "</p>";
    else {
      h += '<div class="lu-v num' + (L.liquido < 0 ? " neg" : "") + '">' + sinal(L.liquido) + "</div>";
      h += '<div class="lu-cta">' + ln(L.sem.length ? "Vendas com custo" : "Vendi", brl(L.vendido)) + ln("Custo do que saiu", "− " + brl(L.custo)) + ln("Outras despesas", (L.desp ? "− " : "") + brl(L.desp)) + "</div>";
      h += '<div class="lu-2"><div><span>Já recebi</span><b class="num">' + sinal(L.recebido) + "</b></div><div><span>Falta receber</span><b class=\"num\">" + sinal(L.falta) + "</b></div></div>";
      if (L.semFicha) h += '<p class="lu-x">' + sinal(L.semFicha) + " é de vendas que foram apagadas da ficha da cliente, então o app não sabe se já foram pagas.</p>";
    }
    h += "</section>";
    if (faltam.length) h += '<button class="lu-falta" data-act="custos">' + I.alert + "<span><b>" + (L.sem.length ? (L.sem.length === 1 ? "1 venda ficou" : L.sem.length + " vendas ficaram") + " fora do lucro" : faltam.length + (faltam.length === 1 ? " produto está" : " produtos estão") + " sem custo") + "</b><span>" + (L.sem.length ? "São " + brl(somaC(L.sem)) + " em vendas sem preço de custo. Toque para preencher." : "Preencha para o lucro das próximas vendas sair certo.") + "</span></span>" + I.chev + "</button>";
    return h;
  }
  function cardVendas(f, vend) {
    let h = '<div class="card-r"><div class="r-h"><b>Lucro de cada venda</b><span>' + esc(f[2]) + "</span></div>";
    if (!vend.length) return h + '<p class="r-empty">Nenhuma venda nesse período.</p></div>';
    h += "<div>" + vend.slice(0, vendasTodas ? vend.length : 6).map(v => {
      const l = lucroVenda(v);
      return '<button class="gs" data-act="ver-venda" data-id="' + esc(v.id) + '"><span class="gs-t"><b>' + esc((v.qtd > 1 ? v.qtd + "x " : "") + (v.produtoNome || "Produto")) + "</b><span>" + fmtDate(v.data) + (v.clienteNome ? " · " + esc(v.clienteNome) : "") + "</span><span>Vendi por " + brl(v.valor) + (l ? " · custou " + brl(l.custo) : "") + "</span></span>" +
        (l ? '<b class="num lu-n ' + (l.lucro < 0 ? "neg" : "pos") + '">' + sinal(l.lucro) + "</b>" : '<span class="chip amber">Sem custo</span>') + "</button>"; }).join("") + "</div>";
    if (vend.length > 6) h += '<button class="btn btn-line btn-block btn-sm" data-act="vendas-todas">' + (vendasTodas ? "Mostrar menos" : "Ver as " + vend.length + " vendas") + "</button>";
    return h + "</div>";
  }
  function fVendaLucro(id) {
    const v = S.vendas[id]; if (!v) return;
    openSheet((v.qtd > 1 ? v.qtd + "x " : "") + (v.produtoNome || "Produto"),
      '<p style="color:var(--ink-2)">' + fmtDate(v.data) + " · " + esc(v.clienteNome || "Venda avulsa") + "</p>" +
      '<label class="field">Quanto você pagou por cada um<span class="hint">Muda só esta venda.</span><input type="text" inputmode="decimal" id="vl-custo" value="' + custoInput(v.custoUn) + '" placeholder="R$ 0,00"></label>' +
      '<div class="summary" id="vl-sum"></div><button class="btn btn-primary btn-block" id="vl-ok">' + I.check + "Salvar custo</button>",
      sh => {
        const inp = $("#vl-custo", sh);
        const upd = () => {
          const l = lucroVenda(Object.assign({}, v, { custoUn: lerCusto(inp.value) }));
          const lines = [["Vendi por", brl(v.valor)]];
          if (l) { lines.push(["Custou", "− " + brl(l.custo)], ["Lucro desta venda", sinal(l.lucro)]);
            if (l.parte === null) lines.push(["Pagamento", "compra apagada da ficha"]); else if (l.parte < 1) lines.push(["Lucro já recebido", sinal(l.recebido)], ["Falta receber", sinal(l.falta)]); }
          else lines.push(["Lucro desta venda", "falta o custo"]);
          $("#vl-sum", sh).innerHTML = lines.map(([a, b]) => '<div class="ln"><span>' + a + '</span><b class="num">' + b + "</b></div>").join("");
        };
        inp.oninput = upd; upd();
        $("#vl-ok", sh).onclick = () => { put("vendas", id, Object.assign({}, S.vendas[id], { custoUn: lerCusto(inp.value) })); closeSheet(); toast("Custo salvo"); };
      });
  }
  function fCustos() {
    const l = semCusto(); if (!l.length) return closeSheet();
    openSheet("Preço de custo",
      '<p style="color:var(--ink-2)">Coloque quanto você pagou por <b>uma unidade</b> de cada produto. O que não lembrar, deixe em branco e volte depois.</p>' +
      '<div class="cu">' + l.map((x, i) => '<label class="cu-r"><span class="gs-t"><b>' + esc(x.nome) + "</b><span>" + (x.vendas.length ? x.vendas.length + (x.vendas.length === 1 ? " venda" : " vendas") + " sem custo" : "No estoque") + (x.atual !== null ? " · já veio com o custo de hoje" : "") + '</span></span><input type="text" inputmode="decimal" data-i="' + i + '" value="' + custoInput(x.atual) + '" placeholder="R$ 0,00"></label>').join("") + "</div>" +
      '<button class="btn btn-primary btn-block" id="cu-ok">' + I.check + "Salvar custos</button>",
      sh => {
        $("#cu-ok", sh).onclick = () => {
          let n = 0;
          sh.querySelectorAll(".cu input").forEach(inp => {
            const c = lerCusto(inp.value), x = l[+inp.dataset.i]; if (c === null) return;
            if (x.pid && S.produtos[x.pid] && x.atual === null) put("produtos", x.pid, Object.assign({}, S.produtos[x.pid], { custo: c }));
            x.vendas.forEach(id => { if (S.vendas[id]) put("vendas", id, Object.assign({}, S.vendas[id], { custoUn: c })); });
            n++;
          });
          if (!n) return toast("Preencha pelo menos um custo");
          closeSheet(); toast(n === 1 ? "Custo salvo" : n + " custos salvos");
        };
      });
  }
  function numeros(f) {
    const vend = vendasReais().filter(v => dentro(v.data, f));
    const vendido = vend.reduce((s, v) => s + (Number(v.valor) || 0), 0);
    const gasto = gastos().filter(g => dentro(g.data, f)).reduce((s, g) => s + (Number(g.valor) || 0), 0);
    let recebido = vend.filter(v => !v.clienteId).reduce((s, v) => s + (Number(v.valor) || 0), 0);
    clientes().forEach(c => (c.compras || []).forEach(cp => (cp.parcelas || []).forEach(pa => { if (pa.pago && dentro(pa.pagoEm, f)) recebido += Number(pa.valor) || 0; })));
    return { vendido, gasto, recebido, nVendas: vend.length, vend };
  }
  function grafico() {
    const t = toDate(today()), meses = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); const f = [isoDate(d), isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; const n = numeros(f); meses.push({ lbl: MESES[d.getMonth()], g: n.gasto, v: n.vendido }); }
    const max = Math.max(1, ...meses.map(m => Math.max(m.g, m.v)));
    const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
    const W = 340, H = 190, L = 44, B = 26, T = 10, cw = (W - L - 6) / 6, bw = Math.min(16, cw / 3);
    const y = v => T + (H - T - B) * (1 - v / nice);
    const fmtK = v => v >= 1000 ? (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : Math.round(v).toLocaleString("pt-BR");
    let svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gasto e vendido nos últimos 6 meses"><defs><linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7a35c"/><stop offset="1" stop-color="#e06d1f"/></linearGradient><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef5a93"/><stop offset="1" stop-color="#b8155a"/></linearGradient></defs>';
    [0, .5, 1].forEach(k => { const v = nice * k, yy = y(v).toFixed(1); svg += '<line x1="' + L + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" class="grid"/><text x="' + (L - 6) + '" y="' + (+yy + 4) + '" class="ax" text-anchor="end">' + fmtK(v) + "</text>"; });
    svg += '<rect x="' + (L + cw * 5 + 2).toFixed(1) + '" y="' + T + '" width="' + (cw - 4).toFixed(1) + '" height="' + (H - T - B + 4) + '" rx="10" class="now-bg"/>';
    meses.forEach((m, i) => {
      const cx = L + cw * i + cw / 2;
      const hb = (v) => Math.max(v > 0 ? 2 : 0, (H - T - B) * v / nice);
      svg += '<rect x="' + (cx - bw - 1.5).toFixed(1) + '" y="' + (H - B - hb(m.g)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hb(m.g).toFixed(1) + '" rx="3" class="b-g"><title>Gastei ' + brl(m.g) + "</title></rect>";
      svg += '<rect x="' + (cx + 1.5).toFixed(1) + '" y="' + (H - B - hb(m.v)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hb(m.v).toFixed(1) + '" rx="3" class="b-v"><title>Vendi ' + brl(m.v) + "</title></rect>";
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" class="ax' + (i === 5 ? " now" : "") + '" text-anchor="middle">' + m.lbl + "</text>";
    });
    return svg + "</svg>";
  }
  function vRelatorios() {
    const f = faixa(periodo), n = numeros(f);
    let h = '<div class="wrap page-top"><div class="page-h"><button class="btn btn-ghost btn-icon" data-act="go" data-tab="inicio" aria-label="Voltar">' + I.back + '</button><h1 style="flex:1">Relatórios</h1><button class="btn btn-dark" data-act="novo-gasto">' + I.plus + "Gasto</button></div>";
    h += '<div class="seg rel-seg" role="group">' + [["geral", "Resumo"], ["marcas", "Por marca"], ["anos", "Ano a ano"]].map(([k, t]) => '<button data-act="rel-aba" data-k="' + k + '" aria-pressed="' + (relAba === k) + '">' + t + "</button>").join("") + "</div>";
    if (relAba === "marcas") return h + vRelMarcas() + "</div>";
    if (relAba === "anos") return h + vRelAnos() + "</div>";
    h += '<div class="pills" role="group">' + [["mes", "Este mês"], ["passado", "Mês passado"], ["ano", "Este ano"], ["tudo", "Tudo"]].map(([k, t]) => '<button class="pill" data-act="periodo" data-k="' + k + '" aria-pressed="' + (periodo === k) + '">' + t + "</button>").join("") + "</div>";
    h += cardLucro(f);
    h += '<div class="kpis kpis-2 n3">' +
      '<div class="kpi g"><span class="lbl">Gastei</span><span class="val num">' + brl(n.gasto) + '</span><span class="sub">pedidos e despesas</span></div>' +
      '<div class="kpi v"><span class="lbl">Vendi</span><span class="val num">' + brl(n.vendido) + '</span><span class="sub">' + n.nVendas + (n.nVendas === 1 ? " venda" : " vendas") + "</span></div>" +
      '<div class="kpi r"><span class="lbl">Dinheiro que entrou</span><span class="val num">' + brl(n.recebido) + '</span><span class="sub">à vista e parcelas recebidas</span></div></div>';
    h += cardVendas(f, n.vend);
    h += '<div class="card-r"><div class="r-h"><b>Últimos 6 meses</b><span class="legend"><i class="lg-g"></i>Gastei <i class="lg-v"></i>Vendi</span></div><div class="chart-wrap">' + grafico() + "</div></div>";
    // ranking produtos
    const rp = {}; n.vend.forEach(v => { const k = v.produtoNome || "Produto"; rp[k] = rp[k] || { nome: k, q: 0, v: 0 }; rp[k].q += Number(v.qtd) || 0; rp[k].v += Number(v.valor) || 0; });
    const topP = Object.values(rp).sort((a, b) => b.q - a.q || b.v - a.v).slice(0, 5);
    h += '<div class="card-r"><div class="r-h"><b>' + I.trophy + "Produtos mais vendidos</b><span>" + esc(f[2]) + "</span></div>";
    if (!topP.length) h += '<p class="r-empty">Nenhuma venda nesse período.</p>';
    const maxQ = Math.max(1, ...topP.map(x => x.q));
    topP.forEach((x, i) => h += '<div class="rk"><span class="pos p' + (i + 1) + '">' + (i + 1) + '</span><div class="rk-b"><div class="rk-t"><b>' + esc(x.nome) + '</b><span class="num">' + x.q + (x.q === 1 ? " unid." : " unid.") + '</span></div><div class="rk-bar"><i style="width:' + Math.round(x.q / maxQ * 100) + '%"></i></div><span class="rk-s num">' + brl(x.v) + "</span></div></div>");
    h += "</div>";
    // ranking clientes
    const rc = clientes().map(c => { const cps = (c.compras || []).filter(cp => !ehSaldoAnterior(cp) && dentro(cp.data, f)); return { c, n: cps.length, v: cps.reduce((s, cp) => s + (Number(cp.valor) || 0), 0) }; }).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
    h += '<div class="card-r"><div class="r-h"><b>' + I.trophy + "Clientes que mais compraram</b><span>" + esc(f[2]) + "</span></div>";
    if (!rc.length) h += '<p class="r-empty">Nenhuma compra de cliente nesse período.</p>';
    const maxV = Math.max(1, ...rc.map(x => x.v));
    rc.forEach((x, i) => h += '<button class="rk rk-btn" data-act="ver-cliente" data-id="' + esc(x.c.id) + '"><span class="pos p' + (i + 1) + '">' + (i + 1) + '</span><div class="rk-b"><div class="rk-t"><b>' + codTag(x.c) + esc(x.c.nome) + '</b><span class="num">' + brl(x.v) + '</span></div><div class="rk-bar c"><i style="width:' + Math.round(x.v / maxV * 100) + '%"></i></div><span class="rk-s">' + x.n + (x.n === 1 ? " compra" : " compras") + "</span></div></button>");
    h += "</div>";
    // gastos list
    const gs = gastos().filter(g => dentro(g.data, f));
    h += '<div class="card-r"><div class="r-h"><b>Gastos anotados</b><span>' + esc(f[2]) + "</span></div>";
    if (!gs.length) h += '<p class="r-empty">Nenhum gasto anotado. Toque em <b>+ Gasto</b> para anotar um pedido ou uma despesa, como frete e sacolas. Quando você marca "Já fiz o pedido" num ciclo, o app também pergunta o valor.</p>';
    gs.forEach(g => h += '<button class="gs" data-act="editar-gasto" data-id="' + esc(g.id) + '"><span class="gs-t"><b>' + esc(g.descricao || "Gasto") + "</b><span>" + fmtDate(g.data) + " · " + (ehDespesa(g) ? "Despesa, desconta do lucro" : esc(MARCAS[marcaKey(g.marca)])) + '</span></span><b class="num">' + brl(g.valor) + "</b></button>");
    h += "</div></div>";
    return h;
  }
  function fGasto(g) {
    const ed = !!g.id; let desp = ehDespesa(g);
    openSheet(ed ? "Editar gasto" : "Anotar gasto",
      '<div class="seg" role="group" id="fg-cat"><button type="button" data-c="pedido">Pedido de produtos</button><button type="button" data-c="despesa">Outra despesa</button></div><p style="color:var(--ink-2)" id="fg-exp"></p>' +
      '<label class="field">Valor<input type="text" inputmode="decimal" id="fg-valor" value="' + esc(g.valor ? moneyInput(g.valor) : "") + '" placeholder="R$ 0,00"></label>' +
      '<label class="field" id="fg-marca-w">Marca' + marcaSel("fg-marca", g.marca || MINHAS[0]) + "</label>" +
      '<label class="field">Descrição<input type="text" id="fg-desc" value="' + esc(g.descricao || "") + '"></label>' +
      '<div class="quick-vals" id="fg-sug">' + ["Frete", "Sacolas", "Gasolina", "Brindes"].map(t => '<button type="button" class="btn btn-line btn-sm">' + t + "</button>").join("") + "</div>" +
      '<label class="field">Data<input type="date" id="fg-data" value="' + esc(g.data || today()) + '"></label>' +
      '<p class="err" id="fg-err" hidden></p><button class="btn btn-primary btn-block" id="fg-ok">' + I.check + "Salvar gasto</button>" +
      (ed ? '<div id="fg-del"><button class="btn btn-line btn-block">' + I.trash + "Apagar gasto</button></div>" : '<button class="btn btn-line btn-block" data-act="fechar">Agora não</button>'),
      sh => {
        const draw = () => {
          sh.querySelectorAll("#fg-cat button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.c === "despesa") === desp));
          $("#fg-exp", sh).textContent = desp ? "Frete, sacolas, gasolina e o que mais você gastar para vender. Desconta do lucro." : "Quanto você pagou no pedido da marca. Não desconta do lucro aqui, porque o custo de cada produto já desconta quando ele é vendido.";
          $("#fg-marca-w", sh).hidden = desp; $("#fg-sug", sh).hidden = !desp;
          $("#fg-desc", sh).placeholder = desp ? "Ex: Sacolas de presente" : "Ex: Pedido do ciclo 18";
        };
        sh.querySelectorAll("#fg-cat button").forEach(b => b.onclick = () => { desp = b.dataset.c === "despesa"; draw(); });
        sh.querySelectorAll("#fg-sug button").forEach(b => b.onclick = () => { $("#fg-desc", sh).value = b.textContent; });
        draw(); $("#fg-valor", sh).focus();
        $("#fg-ok", sh).onclick = () => {
          const valor = parseMoney($("#fg-valor", sh).value); if (!valor) return showErr(sh, "#fg-err", "Coloque o valor.");
          put("vendas", g.id || uid(), { tipo: "gasto", categoria: desp ? "despesa" : "pedido", valor, marca: desp ? "" : $("#fg-marca", sh).value, descricao: $("#fg-desc", sh).value.trim() || (desp ? "Despesa" : "Pedido " + MARCAS[$("#fg-marca", sh).value]), data: $("#fg-data", sh).value || today() });
          closeSheet(); toast("Gasto anotado");
        };
        if (ed) $("#fg-del button", sh).onclick = () => askConfirm($("#fg-del", sh), "Apagar este gasto?", "Apagar", () => { del("vendas", g.id); closeSheet(); toast("Gasto apagado"); });
      });
  }

  /* ================= caixa, níveis e inadimplência ================= */
  const ofTipo = (t) => Object.entries(S.vendas).filter(([, v]) => v.tipo === t).map(([id, v]) => Object.assign({ id }, v));
  const somaC = (arr, f) => Math.round(arr.reduce((s, x) => s + Math.round((Number(f ? f(x) : x.valor) || 0) * 100), 0)) / 100;
  const mesKey = (iso) => String(iso || "").slice(0, 7);
  const nomeMes = (mk, curto) => { const [y, m] = mk.split("-").map(Number); return (curto ? MESES[m - 1] : MESES_LONGO[m - 1]) + (curto ? "/" + String(y).slice(2) : " de " + y); };
  const mesAdd = (mk, k) => { const [y, m] = mk.split("-").map(Number); const d = new Date(y, m - 1 + k, 1); return d.getFullYear() + "-" + pad(d.getMonth() + 1); };
  const FORMAS = { dinheiro: "Dinheiro", pix: "Pix", cartao: "Cartão", outro: "Outro" };
  const ORIGENS = { manual: "Anotado à mão", cliente: "Pagamentos de clientes", venda: "Vendas à vista", inad: "Inadimplência recebida" };
  let sugTodas = false, caixaMes = mesKey(today()), caixaDia = "", cliAba = "todas", nivelFiltro = "", inadFiltro = "abertos";
  function linkWhats(tel, msg) {
    const dig = String(tel || "").replace(/\D/g, ""); if (dig.length < 10) return "";
    return "https://wa.me/" + (dig.length <= 11 ? "55" + dig : dig) + "?text=" + encodeURIComponent(msg);
  }

  /* ---------- caixa ---------- */
  function entradas(mk) {
    const out = [], dm = (d) => d && mesKey(d) === mk;
    ofTipo("caixa").forEach(e => { if (dm(e.data)) out.push({ id: e.id, data: e.data, valor: Number(e.valor) || 0, titulo: e.descricao || "Entrada", forma: e.forma || "outro", origem: "manual" }); });
    vendasReais().forEach(v => { if (!v.clienteId && dm(v.data)) out.push({ data: v.data, valor: Number(v.valor) || 0, titulo: (v.qtd > 1 ? v.qtd + "x " : "") + (v.produtoNome || "Produto"), origem: "venda" }); });
    clientes().forEach(c => {
      const dia = {};
      (c.compras || []).forEach(cp => (cp.parcelas || []).forEach(pa => { if (pa.pago && dm(pa.pagoEm)) dia[pa.pagoEm] = (dia[pa.pagoEm] || 0) + Math.round((Number(pa.valor) || 0) * 100); }));
      Object.entries(dia).forEach(([d, v]) => out.push({ data: d, valor: v / 100, titulo: c.nome, origem: "cliente", cliente: c }));
    });
    inadimplentes().forEach(r => (r.pagamentos || []).forEach(p => { if (dm(p.data)) out.push({ data: p.data, valor: Number(p.valor) || 0, titulo: r.nome || "Inadimplente", origem: "inad", inadId: r.id }); }));
    return out.sort((a, b) => b.data.localeCompare(a.data) || b.valor - a.valor);
  }
  const fechamento = (mk) => ofTipo("fechamento").find(f => f.mes === mk) || null;
  const fechamentos = () => ofTipo("fechamento").sort((a, b) => b.mes.localeCompare(a.mes));
  function resumoMes(mk) {
    const es = entradas(mk), porOrigem = {}, porForma = {}, porDia = {};
    es.forEach(e => {
      porOrigem[e.origem] = (porOrigem[e.origem] || 0) + Math.round(e.valor * 100);
      if (e.origem === "manual") porForma[e.forma] = (porForma[e.forma] || 0) + Math.round(e.valor * 100);
      porDia[e.data] = (porDia[e.data] || 0) + Math.round(e.valor * 100);
    });
    const fix = (o) => { Object.keys(o).forEach(k => o[k] = o[k] / 100); return o; };
    const total = somaC(es), dias = Object.keys(porDia).length;
    const melhor = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
    return { es, total, qtd: es.length, dias, porOrigem: fix(porOrigem), porForma: fix(porForma), porDia: fix(porDia), melhor: melhor ? { data: melhor[0], valor: melhor[1] / 100 } : null };
  }
  function iconeEntrada(e) {
    if (e.origem === "cliente") return avatarC(e.cliente);
    const cls = e.origem === "venda" ? "cx-ic venda" : e.origem === "inad" ? "cx-ic inad" : "cx-ic " + e.forma;
    return '<span class="' + cls + '">' + (e.origem === "venda" ? I.bag : e.origem === "inad" ? I.alert : e.forma === "pix" ? I.pix : e.forma === "cartao" ? I.card : I.cash) + "</span>";
  }
  function linhaEntrada(e) {
    const sub = e.origem === "manual" ? FORMAS[e.forma] || "Entrada" : e.origem === "venda" ? "Venda à vista" : e.origem === "cliente" ? "Pagamento de cliente" : "Recebido de inadimplência";
    const act = e.origem === "manual" ? 'data-act="editar-entrada" data-id="' + esc(e.id) + '"' : e.origem === "cliente" ? 'data-act="ver-cliente" data-id="' + esc(e.cliente.id) + '"' : e.origem === "inad" ? 'data-act="editar-inad" data-id="' + esc(e.inadId) + '"' : "";
    return '<' + (act ? "button " + act : "div") + ' class="cx-en">' + iconeEntrada(e) + '<span class="cx-en-t"><b>' + esc(e.titulo) + "</b><span>" + esc(sub) + (e.origem !== "manual" ? ' · <i class="auto">automático</i>' : "") + '</span></span><b class="num cx-en-v">+ ' + brl(e.valor) + "</b></" + (act ? "button" : "div") + ">";
  }
  function vCaixa() {
    const hoje = today(), mAtual = mesKey(hoje);
    if (caixaMes > mAtual) caixaMes = mAtual;
    const R = resumoMes(caixaMes), fch = fechamento(caixaMes), atual = caixaMes === mAtual;
    const [yy, mm] = caixaMes.split("-").map(Number), nDias = new Date(yy, mm, 0).getDate();
    const diasCorridos = atual ? toDate(hoje).getDate() : nDias;
    let h = '<div class="wrap page-top"><div class="page-h"><button class="btn btn-ghost btn-icon" data-act="go" data-tab="inicio" aria-label="Voltar">' + I.back + '</button><h1 style="flex:1">Caixa</h1><button class="btn btn-dark" data-act="nova-entrada">' + I.plus + "Entrada</button></div>";
    h += '<div class="cx-mes"><button class="cal-nav" data-act="cx-mes" data-k="-1" aria-label="Mês anterior">' + I.back + '</button><b>' + nomeMes(caixaMes).replace(/^./, s => s.toUpperCase()) + '</b><button class="cal-nav nx" data-act="cx-mes" data-k="1" aria-label="Próximo mês"' + (atual ? " disabled" : "") + ">" + I.back + "</button></div>";
    h += '<section class="cx-hero' + (fch ? " fechado" : "") + '"><div class="cx-hero-top"><span class="lbl">' + (atual ? "Entrou neste mês" : "Entrou em " + MESES_LONGO[mm - 1]) + "</span>" + (fch ? '<span class="cx-selo">' + I.lock + "Fechado</span>" : "") + '</div><div class="cx-total num">' + brl(R.total) + "</div>" +
      '<div class="cx-mini">' + (atual ? '<div><span>Hoje</span><b class="num">' + brl(R.porDia[hoje] || 0) + "</b></div>" : '<div><span>Dias com entrada</span><b class="num">' + R.dias + "</b></div>") +
      '<div><span>Média por dia</span><b class="num">' + brl(R.total / Math.max(1, diasCorridos)) + '</b></div><div><span>Entradas</span><b class="num">' + R.qtd + "</b></div></div></section>";
    if (fch) {
      const mudou = Math.round(fch.total * 100) !== Math.round(R.total * 100);
      h += '<div class="cx-fch' + (mudou ? " mudou" : "") + '"><span class="cx-fch-ic">' + (mudou ? I.alert : I.checkCircle) + '</span><span class="cx-fch-t"><b>' + (mudou ? "Mudou depois do fechamento" : "Mês fechado em " + fmtDate(fch.fechadoEm)) + "</b><span>" + (mudou ? "Fechado com " + brl(fch.total) + ", agora soma " + brl(R.total) + "." : "Total fechado: " + brl(fch.total)) + "</span></span>" +
        '<button class="btn btn-line btn-sm" data-act="fechar-mes">' + (mudou ? "Fechar de novo" : "Ver") + "</button></div>";
    }
    // planilha
    const dias = Object.keys(R.porDia).sort();
    if (atual && !dias.includes(hoje)) dias.push(hoje);
    let acum = 0;
    h += '<div class="card-r cx-plan"><div class="r-h"><b>' + I.sheet + "Planilha do mês</b><span>toque no dia para ver</span></div>";
    if (!R.qtd) h += '<p class="r-empty">Nada entrou ' + (atual ? "ainda neste mês" : "neste mês") + '. Toque em <b>+ Entrada</b> para anotar um pagamento. Os pagamentos que você registra nas clientes e as vendas à vista entram aqui sozinhos.</p>';
    else {
      h += '<div class="cx-tb"><div class="cx-th"><span>Dia</span><span>Entrou</span><span>Acumulado</span></div>';
      dias.forEach(d => {
        const v = R.porDia[d] || 0; acum = Math.round((acum + v) * 100) / 100;
        const dt = toDate(d), aberto = caixaDia === d, ehHoje = d === hoje;
        h += '<button class="cx-tr' + (aberto ? " open" : "") + (ehHoje ? " hoje" : "") + '" data-act="cx-dia" data-d="' + d + '" aria-expanded="' + aberto + '"><span class="cx-d"><b class="num">' + pad(dt.getDate()) + "</b><span>" + (ehHoje ? "hoje" : ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][dt.getDay()]) + '</span></span><span class="num cx-v">' + (v ? brl(v) : "—") + '</span><span class="num cx-a">' + brl(acum) + '<i style="width:' + (R.total ? Math.round(acum / R.total * 100) : 0) + '%"></i></span></button>';
        if (aberto) { const l = R.es.filter(e => e.data === d); h += '<div class="cx-det">' + (l.length ? l.map(linhaEntrada).join("") : '<p class="r-empty">Nada neste dia ainda.</p>') + '<button class="btn btn-line btn-sm" data-act="nova-entrada" data-d="' + d + '">' + I.plus + "Anotar entrada neste dia</button></div>"; }
      });
      h += '<div class="cx-tf"><span>Total do mês</span><b class="num">' + brl(R.total) + "</b></div></div>";
    }
    h += "</div>";
    if (R.qtd) {
      const o = Object.entries(R.porOrigem).filter(([, v]) => v > 0);
      h += '<div class="card-r"><div class="r-h"><b>De onde veio</b><span>' + esc(MESES_LONGO[mm - 1]) + "</span></div>" + o.map(([k, v]) =>
        '<div class="cx-orig"><span class="cx-dot o-' + k + '"></span><span class="cx-o-t">' + ORIGENS[k] + '</span><b class="num">' + brl(v) + '</b><span class="cx-bar"><i class="o-' + k + '" style="width:' + Math.round(v / R.total * 100) + '%"></i></span></div>').join("") + "</div>";
    }
    h += '<div class="row cx-acts">' + (R.qtd ? '<button class="btn btn-ghost" data-act="cx-csv">' + I.download + "Baixar planilha</button>" : "") + '<button class="btn btn-dark" data-act="fechar-mes">' + I.lock + (fch ? "Fechamento" : "Fechar o mês") + "</button></div>";
    const fs = fechamentos();
    if (fs.length) {
      h += '<div class="card-r"><div class="r-h"><b>' + I.lock + "Meses fechados</b></div>" + fs.map((f, i) => {
        const ant = fs[i + 1] && fs[i + 1].mes === mesAdd(f.mes, -1) ? fs[i + 1] : null;
        const pct = ant && ant.total ? Math.round((f.total - ant.total) / ant.total * 100) : null;
        return '<button class="gs" data-act="cx-ir" data-k="' + f.mes + '"><span class="gs-t"><b>' + esc(nomeMes(f.mes).replace(/^./, s => s.toUpperCase())) + "</b><span>" + f.qtd + (f.qtd === 1 ? " entrada" : " entradas") + " · fechado em " + fmtDate(f.fechadoEm) + '</span></span><span class="cx-fs-v"><b class="num">' + brl(f.total) + "</b>" + (pct !== null ? '<span class="cx-pct ' + (pct >= 0 ? "up" : "down") + '">' + (pct >= 0 ? "▲ " : "▼ ") + Math.abs(pct) + "%</span>" : "") + "</span></button>";
      }).join("") + "</div>";
    }
    return h + "</div>";
  }
  function fEntrada(id, dataIni) {
    const e = id ? S.vendas[id] : null;
    let forma = e ? e.forma || "dinheiro" : "dinheiro";
    openSheet(e ? "Editar entrada" : "Anotar entrada",
      (!e ? '<p class="cx-nota">' + I.checkCircle + "<span>Pagamentos que você registra nas clientes e vendas à vista já entram no caixa sozinhos. Anote aqui o que entrou por fora.</span></p>" : "") +
      '<label class="field">Quanto entrou<input type="text" inputmode="decimal" id="fe-valor" class="big-money" value="' + (e ? moneyInput(e.valor) : "") + '" placeholder="R$ 0,00"></label>' +
      '<span class="field-lbl">Como recebeu</span><div class="seg" role="group" id="fe-forma">' + Object.entries(FORMAS).map(([k, t]) => '<button type="button" data-f="' + k + '" aria-pressed="' + (forma === k) + '">' + t + "</button>").join("") + "</div>" +
      '<label class="field">De quem ou do quê<span class="hint">Ex: Maria, venda de perfume, troco</span><input type="text" id="fe-desc" list="fe-nomes" value="' + esc(e ? e.descricao : "") + '" placeholder="Opcional"><datalist id="fe-nomes">' + clientes().map(c => '<option value="' + esc(c.nome) + '">').join("") + "</datalist></label>" +
      dataHTML("fe-data", "Dia", e ? e.data : dataIni) +
      '<p class="err" id="fe-err" hidden></p><button class="btn btn-green btn-block" id="fe-ok">' + I.check + "Salvar entrada</button>" +
      (e ? '<div id="fe-del"><button class="btn btn-line btn-block">' + I.trash + "Apagar entrada</button></div>" : ""),
      sh => {
        dataMount(sh, "fe-data"); if (!e) $("#fe-valor", sh).focus();
        sh.querySelectorAll("#fe-forma button").forEach(b => b.onclick = () => { forma = b.dataset.f; sh.querySelectorAll("#fe-forma button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
        $("#fe-ok", sh).onclick = () => {
          const valor = parseMoney($("#fe-valor", sh).value); if (!valor) return showErr(sh, "#fe-err", "Coloque quanto entrou.");
          const data = $("#fe-data", sh).value || today();
          put("vendas", id || uid(), { tipo: "caixa", valor, forma, descricao: $("#fe-desc", sh).value.trim(), data, criadoEm: e ? e.criadoEm || today() : today() });
          closeSheet(); caixaMes = mesKey(data); caixaDia = data;
          toast(fechamento(mesKey(data)) ? "Anotado. Esse mês já estava fechado: feche de novo." : "Entrada anotada: " + brl(valor));
          if (tab !== "caixa") { tab = "caixa"; writeJSON("estoque-jacque:tab", tab); render(); window.scrollTo(0, 0); }
        };
        if (e) $("#fe-del button", sh).onclick = () => askConfirm($("#fe-del", sh), "Apagar esta entrada?", "Apagar", () => { del("vendas", id); closeSheet(); toast("Entrada apagada"); });
      });
  }
  function fFecharMes(mk) {
    const R = resumoMes(mk), fch = fechamento(mk), ant = resumoMes(mesAdd(mk, -1));
    const pct = ant.total ? Math.round((R.total - ant.total) / ant.total * 100) : null;
    const ln = (t, v) => '<div class="ln"><span>' + t + '</span><b class="num">' + v + "</b></div>";
    let b = '<div class="cx-hero mini"><span class="lbl">Total de ' + esc(MESES_LONGO[+mk.slice(5) - 1]) + '</span><div class="cx-total num">' + brl(R.total) + "</div>" + (pct !== null ? '<span class="cx-pct ' + (pct >= 0 ? "up" : "down") + '">' + (pct >= 0 ? "▲ " : "▼ ") + Math.abs(pct) + "% em relação a " + MESES_LONGO[+mesAdd(mk, -1).slice(5) - 1] + "</span>" : "") + "</div>";
    b += '<div class="summary">' + Object.entries(R.porOrigem).filter(([, v]) => v).map(([k, v]) => ln(ORIGENS[k], brl(v))).join("") + ln("Entradas", R.qtd) + ln("Dias com entrada", R.dias) + (R.melhor ? ln("Melhor dia", fmtDate(R.melhor.data) + " · " + brl(R.melhor.valor)) : "") + "</div>";
    if (Object.keys(R.porForma).length) b += '<div class="summary"><div class="ln"><span><b style="color:var(--ink)">Anotado à mão, por forma</b></span></div>' + Object.entries(R.porForma).map(([k, v]) => ln(FORMAS[k] || k, brl(v))).join("") + "</div>";
    if (fch) b += '<p class="cx-nota">' + I.lock + "<span>Fechado em " + fmtDate(fch.fechadoEm) + " com " + brl(fch.total) + ".</span></p>";
    b += '<button class="btn btn-dark btn-block" id="ff-ok">' + I.lock + (fch ? "Fechar de novo com " + brl(R.total) : "Fechar " + MESES_LONGO[+mk.slice(5) - 1]) + "</button>";
    b += '<button class="btn btn-ghost btn-block" id="ff-wa">' + I.whats + "Mandar resumo no WhatsApp</button>";
    if (fch) b += '<div id="ff-del"><button class="btn btn-line btn-block">Reabrir o mês</button></div>';
    openSheet("Fechamento de " + MESES_LONGO[+mk.slice(5) - 1], b, sh => {
      $("#ff-ok", sh).onclick = () => {
        const dados = { tipo: "fechamento", mes: mk, total: R.total, qtd: R.qtd, porOrigem: R.porOrigem, porForma: R.porForma, fechadoEm: today() };
        put("vendas", fch ? fch.id : uid(), dados); closeSheet(); toast(nomeMes(mk).replace(/^./, s => s.toUpperCase()) + " fechado: " + brl(R.total));
      };
      $("#ff-wa", sh).onclick = () => {
        const txt = "*Caixa de " + nomeMes(mk) + "*\nTotal: " + brl(R.total) + "\n" + Object.entries(R.porOrigem).filter(([, v]) => v).map(([k, v]) => ORIGENS[k] + ": " + brl(v)).join("\n") + "\nEntradas: " + R.qtd + (pct !== null ? "\nEm relação ao mês anterior: " + (pct >= 0 ? "+" : "") + pct + "%" : "");
        window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank", "noopener");
      };
      if (fch) $("#ff-del button", sh).onclick = () => askConfirm($("#ff-del", sh), "Reabrir " + MESES_LONGO[+mk.slice(5) - 1] + "?", "Reabrir", () => { del("vendas", fch.id); closeSheet(); toast("Mês reaberto"); });
    });
  }
  function baixarCsv(mk) {
    const R = resumoMes(mk), es = R.es.slice().sort((a, b) => a.data.localeCompare(b.data));
    let acum = 0; const q = (s) => '"' + String(s).replace(/"/g, '""') + '"', n = (v) => v.toFixed(2).replace(".", ",");
    const linhas = [["Data", "De quem / do quê", "Origem", "Forma", "Valor", "Acumulado"].join(";")].concat(es.map(e => { acum += e.valor; return [fmtDate(e.data), q(e.titulo), q(ORIGENS[e.origem]), q(e.origem === "manual" ? FORMAS[e.forma] || "" : ""), n(e.valor), n(acum)].join(";"); }));
    linhas.push(["", q("Total do mês"), "", "", n(R.total), ""].join(";"));
    const blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "caixa-" + mk + ".csv"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast("Planilha baixada. Abre no Excel ou no Planilhas.");
  }

  /* ---------- níveis das clientes ---------- */
  const NIVEIS = [["bronze", "Bronze"], ["prata", "Prata"], ["ouro", "Ouro"], ["diamante", "Diamante"]];
  const cfgReg = () => ofTipo("config-niveis")[0] || null;
  const cfgNiveis = () => Object.assign({ base: "12m", prata: 500, ouro: 1500, diamante: 3000, pontual: true, carencia: 3, modo: "manual" }, cfgReg() || {});
  // Pontualidade: parcelas pagas até a data combinada (com alguns dias de tolerância). Compras à vista não contam.
  function pontualidade(c, cf, id) {
    const lim = cf.base === "12m" ? addMonths(today(), -12) : "", tol = Math.max(0, Number(cf.carencia) || 0);
    let pagas = 0, emDia = 0;
    (c.compras || []).forEach(cp => { if (cp.modo === "vista") return; (cp.parcelas || []).forEach(pa => {
      if (!pa.pago || !pa.pagoEm || !pa.vence || (lim && pa.pagoEm < lim)) return;
      pagas++; if (pa.pagoEm <= addDays(pa.vence, tol)) emDia++;
    }); });
    const atr = abertas(c).filter(x => x.parcela.vence < addDays(today(), -tol));
    const diasAtraso = atr.length ? -daysUntil(atr[0].parcela.vence) : 0;
    const naLista = !!(id && inadDoCliente(id));
    const pct = pagas ? Math.round(emDia / pagas * 100) : 0;
    let ajuste = 0, motivo = "";
    if (cf.pontual === false) return { pagas, emDia, pct, ajuste, motivo, desligado: true };
    if (naLista) { ajuste = -2; motivo = "Está na lista de inadimplência: caiu 2 níveis."; }
    else if (diasAtraso > 30) { ajuste = -2; motivo = "Tem parcela atrasada há " + diasAtraso + " dias: caiu 2 níveis."; }
    else if (atr.length) { ajuste = -1; motivo = "Tem parcela atrasada há " + diasAtraso + (diasAtraso === 1 ? " dia" : " dias") + ": caiu 1 nível. Volta quando pagar."; }
    else if (pagas >= 3 && pct < 70) { ajuste = -1; motivo = "Atrasou muitas parcelas: caiu 1 nível."; }
    else if (pagas >= 3 && pct >= 90) { ajuste = 1; motivo = "Paga em dia: ganhou 1 nível."; }
    else motivo = pagas < 3 ? "Com 3 parcelas pagas em dia, ganha 1 nível." : "Pagando 90% em dia, ganha 1 nível.";
    return { pagas, emDia, pct, ajuste, motivo, diasAtraso };
  }
  function compradoCli(c, base) {
    const lim = base === "12m" ? addMonths(today(), -12) : "";
    return somaC((c.compras || []).filter(cp => !ehSaldoAnterior(cp) && (!lim || String(cp.data) >= lim)));
  }
  // Modo "manual": ela escolhe o nível e o app só sugere (pedido do Ozório). Modo "auto": o app decide.
  function nivel(c, cf) {
    cf = cf || cfgNiveis();
    const calc = nivelCalc(cf.modo === "manual" ? Object.assign({}, c, { nivelFixo: "" }) : c, cf);
    if (cf.modo !== "manual") return calc;
    const k = Math.max(0, NIVEIS.findIndex(n => n[0] === c.nivelFixo));
    const sug = calc.k !== k && c.nivelIgnorado !== calc.id ? calc : null;
    return Object.assign({}, calc, { k, id: NIVEIS[k][0], nome: NIVEIS[k][1], manual: true, escolhido: !!c.nivelFixo, fixo: false, prox: null, sug, sobe: sug ? sug.k > k : false });
  }
  function nivelCalc(c, cf) {
    const v = compradoCli(c, cf.base), lim = [0, cf.prata, cf.ouro, cf.diamante];
    const k0 = v >= cf.diamante ? 3 : v >= cf.ouro ? 2 : v >= cf.prata ? 1 : 0;
    const pont = pontualidade(c, cf, c.id);
    let k = Math.max(0, Math.min(3, k0 + pont.ajuste)); const bonus = k - k0;
    const fixo = NIVEIS.findIndex(n => n[0] === c.nivelFixo); if (fixo >= 0) k = fixo;
    return { k, id: NIVEIS[k][0], nome: NIVEIS[k][1], v, fixo: fixo >= 0, pont, bonus: fixo < 0 ? bonus : 0, prox: k < 3 && k0 < 3 && fixo < 0 && pont.ajuste >= 0 ? { nome: NIVEIS[k + 1][1], id: NIVEIS[k + 1][0], falta: lim[k0 + 1] - v, pct: Math.max(0, Math.min(100, Math.round((v - lim[k0]) / Math.max(1, lim[k0 + 1] - lim[k0]) * 100))) } : null };
  }
  const selo = (id, cls) => '<svg class="selo ' + (cls || "") + '" viewBox="0 0 32 32" aria-hidden="true"><use href="#nv-' + id + '"/></svg>';
  const chipNivel = (n) => '<span class="nv nv-' + n.id + '">' + selo(n.id) + n.nome + "</span>";
  function spriteNiveis() {
    const star = (() => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.1 : 5, a = -Math.PI / 2 + i * Math.PI / 5; p.push((16 + r * Math.cos(a)).toFixed(2) + "," + (20 + r * Math.sin(a)).toFixed(2)); } return p.join(" "); })();
    const med = (id, c1, c2, c3, rb1, rb2) => '<linearGradient id="g-' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset=".55" stop-color="' + c2 + '"/><stop offset="1" stop-color="' + c3 + '"/></linearGradient>' +
      '<symbol id="nv-' + id + '" viewBox="0 0 32 32"><path d="M8.5 1.5h6l3.2 9.5h-6z" fill="' + rb1 + '"/><path d="M23.5 1.5h-6l-3.2 9.5h6z" fill="' + rb2 + '"/>' +
      '<circle cx="16" cy="20" r="10.5" fill="url(#g-' + id + ')" stroke="' + c3 + '" stroke-width="1.2"/><circle cx="16" cy="20" r="7.7" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>' +
      '<polygon points="' + star + '" fill="#fff" fill-opacity=".92"/><path d="M9 15.5a8 8 0 0 1 5-4" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round"/></symbol>';
    const svg = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      med("bronze", "#f3b884", "#c77b3c", "#8a4a1c", "#7a5640", "#5c3d2b") + med("prata", "#ffffff", "#c9ced6", "#7d8694", "#4b5d7a", "#34445e") + med("ouro", "#fff1a8", "#f2c230", "#b07d0a", "#c2185b", "#8e1445") +
      '<linearGradient id="g-diamante" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6fbff"/><stop offset=".45" stop-color="#7fd6f5"/><stop offset="1" stop-color="#3b6fe0"/></linearGradient>' +
      '<symbol id="nv-diamante" viewBox="0 0 32 32"><path d="M9 5h14l7 8.5L16 30 2 13.5z" fill="url(#g-diamante)" stroke="#2c58b8" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M2 13.5h28M9 5l4 8.5L16 5l3 8.5L23 5M13 13.5 16 30l3-16.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1" stroke-linejoin="round"/><path d="M9 5l4 8.5H2z" fill="#fff" fill-opacity=".35"/>' +
      '<path d="M27 1.5v4M25 3.5h4" stroke="#7fd6f5" stroke-width="1.4" stroke-linecap="round" fill="none"/></symbol></defs></svg>';
    document.body.insertAdjacentHTML("afterbegin", svg);
  }
  function motivoSug(n) {
    const p = n.pont || {}, partes = [];
    partes.push("comprou " + brl(n.v));
    if (p.ajuste > 0) partes.push("paga em dia");
    else if (p.ajuste < 0) partes.push(p.diasAtraso > 0 ? "atrasada há " + p.diasAtraso + " dias" : "atrasa muitas parcelas");
    return partes.join(" e ");
  }
  function cardSugestoes(all, cf) {
    const l = all.map(c => ({ c, n: nivel(c, cf) })).filter(x => x.n.sug).sort((a, b) => (b.n.sobe - a.n.sobe) || a.c.nome.localeCompare(b.c.nome, "pt-BR"));
    if (!l.length) return "";
    const lim = 5;
    return '<section class="card-r nv-sug"><div class="r-h"><b>' + I.trophy + "Sugestões de nível</b><span>" + l.length + (l.length === 1 ? " cliente" : " clientes") + "</span></div>" +
      l.slice(0, sugTodas ? 999 : lim).map(({ c, n }) => '<div class="nv-sg"><button class="nv-sg-who" data-act="ver-cliente" data-id="' + esc(c.id) + '"><span class="nv-sg-sel">' + selo(n.id, "lg") + '<span class="nv-sg-arr ' + (n.sobe ? "up" : "down") + '">' + (n.sobe ? "▲" : "▼") + "</span>" + selo(n.sug.id, "lg") + '</span><span class="gs-t"><b>' + esc(c.nome) + "</b><span>" + (n.sobe ? "Subir" : "Descer") + " para <b>" + n.sug.nome + "</b>: " + esc(motivoSug(n.sug)) + "</span></span></button>" +
        '<div class="nv-sg-acts"><button class="btn btn-sm ' + (n.sobe ? "btn-green" : "btn-dark") + '" data-act="nv-aceitar" data-id="' + esc(c.id) + '">' + (n.sobe ? "Subir" : "Descer") + '</button><button class="lnk" data-act="nv-ignorar" data-id="' + esc(c.id) + '">deixar como está</button></div></div>').join("") +
      (l.length > lim && !sugTodas ? '<button class="btn btn-line btn-sm" data-act="nv-sug-todas">Ver todas as ' + l.length + "</button>" : "") +
      (l.length > 1 ? '<div id="nv-all"><button class="btn btn-ghost btn-block btn-sm" data-act="nv-aceitar-todas">' + I.check + "Aceitar todas as sugestões</button></div>" : "") + "</section>";
  }
  function aplicarNivel(id, nid) {
    const v = Object.assign({}, S.clientes[id], { nivelFixo: nid }); delete v.nivelIgnorado; put("clientes", id, v);
  }
  function cardNiveis(all, cf) {
    const cont = [0, 0, 0, 0]; all.forEach(c => cont[nivel(c, cf).k]++);
    return cardSugestoes(all, cf) + '<section class="nv-card"><div class="r-h"><b>Níveis das clientes</b><button class="nv-cfg" data-act="cfg-niveis">' + I.pencil + "Ajustar</button></div><div class=\"nv-grid\">" +
      NIVEIS.slice().reverse().map(([id, nome]) => { const k = NIVEIS.findIndex(n => n[0] === id);
        return '<button class="nv-tile nv-' + id + '" data-act="nv-filtro" data-k="' + id + '" aria-pressed="' + (nivelFiltro === id) + '">' + selo(id, "lg") + '<b class="num">' + cont[k] + "</b><span>" + nome + "</span></button>"; }).join("") + "</div></section>";
  }
  function fNiveis() {
    const cf = cfgNiveis(); let base = cf.base, modo = cf.modo;
    const inp = (id, nome, v, txt) => '<label class="nv-inp">' + selo(id, "lg") + '<span><b>' + nome + '</b><small>' + txt + '</small></span><input type="text" inputmode="decimal" id="fn-' + id + '" value="' + moneyInput(v) + '"></label>';
    openSheet("Níveis das clientes",
      '<p style="color:var(--ink-2)">Você escolhe o nível de cada cliente, e o app sugere quem subir ou descer pelo valor que ela compra e se paga em dia. Estas regras valem para as sugestões.</p>' +
      '<span class="field-lbl">Quem escolhe o nível</span><div class="seg" role="group" id="fn-modo"><button type="button" data-m="manual" aria-pressed="' + (modo === "manual") + '">Eu escolho, o app sugere</button><button type="button" data-m="auto" aria-pressed="' + (modo === "auto") + '">O app decide</button></div>' +
      '<span class="field-lbl">Contar as compras</span><div class="seg" role="group" id="fn-base"><button type="button" data-b="12m" aria-pressed="' + (base === "12m") + '">Dos últimos 12 meses</button><button type="button" data-b="tudo" aria-pressed="' + (base === "tudo") + '">Desde sempre</button></div>' +
      '<div class="nv-inps"><div class="nv-inp">' + selo("bronze", "lg") + "<span><b>Bronze</b><small>Toda cliente começa aqui</small></span></div>" + inp("prata", "Prata", cf.prata, "A partir de") + inp("ouro", "Ouro", cf.ouro, "A partir de") + inp("diamante", "Diamante", cf.diamante, "A partir de") + "</div>" +
      '<label class="check"><input type="checkbox" id="fn-pont"' + (cf.pontual !== false ? " checked" : "") + '><span><b>Contar a pontualidade</b><br>Pagou 90% das parcelas em dia (mínimo de 3): sobe 1 nível.<br>Tem parcela atrasada agora, ou atrasou mais de 30% das parcelas: cai 1 nível.<br>Atrasada há mais de 30 dias ou na lista de inadimplência: cai 2 níveis.<br>Quando ela acerta os pagamentos, o nível volta sozinho.</span></label>' +
      '<label class="nv-inp"><span class="nv-auto">' + I.clock + '</span><span><b>Tolerância</b><small>Dias depois do vencimento que ainda contam como em dia</small></span><input type="number" inputmode="numeric" min="0" max="30" id="fn-tol" value="' + (Number(cf.carencia) || 0) + '" style="width:26%"></label>' +
      '<p class="err" id="fn-err" hidden></p><button class="btn btn-primary btn-block" id="fn-ok">' + I.check + "Salvar níveis</button>",
      sh => {
        sh.querySelectorAll("#fn-modo button").forEach(b => b.onclick = () => { modo = b.dataset.m; sh.querySelectorAll("#fn-modo button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
        sh.querySelectorAll("#fn-base button").forEach(b => b.onclick = () => { base = b.dataset.b; sh.querySelectorAll("#fn-base button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
        $("#fn-ok", sh).onclick = () => {
          const p = parseMoney($("#fn-prata", sh).value), o = parseMoney($("#fn-ouro", sh).value), d = parseMoney($("#fn-diamante", sh).value);
          if (!(p > 0 && o > p && d > o)) return showErr(sh, "#fn-err", "Os valores precisam subir: Prata menor que Ouro, e Ouro menor que Diamante.");
          const r = cfgReg(); put("vendas", r ? r.id : uid(), { tipo: "config-niveis", modo, base, prata: p, ouro: o, diamante: d, pontual: $("#fn-pont", sh).checked, carencia: Math.max(0, Math.min(30, parseInt($("#fn-tol", sh).value, 10) || 0)) });
          closeSheet(); toast("Níveis atualizados");
        };
      });
  }
  function fNivelCliente(id) {
    const c = S.clientes[id]; if (!c) return;
    const cf = cfgNiveis(), manual = cf.modo === "manual";
    const calc = nivelCalc(Object.assign({ id }, c, { nivelFixo: "" }), cf), atual = manual ? (c.nivelFixo || "") : (c.nivelFixo || "");
    openSheet("Nível de " + String(c.nome).split(" ")[0],
      '<p style="color:var(--ink-2)">' + (manual ? "Pelo que ela comprou e pela pontualidade, o app sugere <b>" + calc.nome + "</b> (" + esc(motivoSug(calc)) + "). Escolha o nível dela:" : "Pelo que ela comprou e pela pontualidade, o nível dela é <b>" + calc.nome + "</b>. Se quiser, escolha outro nível só para ela.") + "</p>" +
      '<div class="nv-pick' + (manual ? " m" : "") + '">' + (manual ? "" : '<button data-n="" aria-pressed="' + !c.nivelFixo + '"><span class="nv-auto">' + I.chart + "</span><b>Automático</b><small>" + calc.nome + "</small></button>") +
      NIVEIS.map(([k, t]) => '<button data-n="' + k + '" aria-pressed="' + (manual ? (atual || "bronze") === k : atual === k) + '">' + selo(k, "lg") + "<b>" + t + "</b><small>" + (manual ? (calc.id === k ? "Sugerido" : "&nbsp;") : "Fixo") + "</small></button>").join("") + "</div>",
      sh => sh.querySelectorAll(".nv-pick button").forEach(b => b.onclick = () => {
        const v = Object.assign({}, S.clientes[id], { nivelFixo: b.dataset.n }); if (!b.dataset.n) delete v.nivelFixo; delete v.nivelIgnorado;
        put("clientes", id, v); toast(b.dataset.n ? (manual ? "Nível: " : "Nível fixo: ") + NIVEIS.find(n => n[0] === b.dataset.n)[1] : "Nível automático"); verCliente(id);
      }));
  }
  function linhaPont(p, manual) {
    if (!p || p.desligado || !p.pagas && p.ajuste === 0) return "";
    const txt = manual ? (p.ajuste > 0 ? "Paga em dia." : p.diasAtraso > 0 ? "Tem parcela atrasada há " + p.diasAtraso + (p.diasAtraso === 1 ? " dia." : " dias.") : p.ajuste < 0 ? (p.motivo.indexOf("inadimpl") >= 0 ? "Está na lista de inadimplência." : "Atrasa muitas parcelas.") : "") : p.motivo;
    return '<span class="nv-pont' + (p.ajuste > 0 ? " ok" : p.ajuste < 0 ? " ruim" : "") + '">' + (p.ajuste > 0 ? I.checkCircle : p.ajuste < 0 ? I.alert : I.clock) + "<span>" + (p.pagas ? "Pagou " + p.emDia + " de " + p.pagas + (p.pagas === 1 ? " parcela" : " parcelas") + " em dia (" + p.pct + "%). " : "") + (txt ? "<b>" + esc(txt) + "</b>" : "") + "</span></span>";
  }
  function blocoNivel(c) {
    const cf = cfgNiveis(), n = nivel(c, cf);
    let h = '<div class="nv-bloco nv-' + n.id + '">' + selo(n.id, "xl") + '<div class="nv-b-t"><span class="lbl">Cliente</span><b>' + n.nome + (n.fixo ? " <small>(fixo)</small>" : n.manual && !n.escolhido ? " <small>(ainda não escolhido)</small>" : "") + "</b><span>Comprou " + brl(n.v) + (cf.base === "12m" ? " nos últimos 12 meses" : " desde sempre") + "</span>" +
      (n.prox ? '<div class="nv-prog"><i style="width:' + n.prox.pct + '%"></i></div><span class="nv-falta">Faltam <b class="num">' + brl(n.prox.falta) + "</b> em compras para " + n.prox.nome + "</span>" : n.k === 3 && !n.fixo && !n.manual ? '<span class="nv-falta">Nível mais alto!</span>' : "") +
      (n.fixo ? "" : linhaPont(n.pont, n.manual)) +
      '</div><button class="nv-cfg" data-act="nivel-cliente" data-id="' + esc(c.id) + '">Mudar</button></div>';
    if (n.manual) {
      const calc = nivelCalc(Object.assign({}, c, { nivelFixo: "" }), cf);
      if (calc.k !== n.k) h += '<div class="nv-sg solo"><span class="nv-sg-sel">' + selo(n.id, "lg") + '<span class="nv-sg-arr ' + (calc.k > n.k ? "up" : "down") + '">' + (calc.k > n.k ? "▲" : "▼") + "</span>" + selo(calc.id, "lg") + '</span><span class="gs-t"><b>Sugestão: ' + (calc.k > n.k ? "subir" : "descer") + " para " + calc.nome + "</b><span>" + esc(motivoSug(calc)).replace(/^./, x => x.toUpperCase()) + (c.nivelIgnorado === calc.id ? " · você deixou como está" : "") + "</span></span>" +
        '<button class="btn btn-sm ' + (calc.k > n.k ? "btn-green" : "btn-dark") + '" data-act="nv-aceitar" data-id="' + esc(c.id) + '" data-volta="1">' + (calc.k > n.k ? "Subir" : "Descer") + "</button></div>";
    }
    return h;
  }

  /* ---------- inadimplência ---------- */
  const inadimplentes = () => ofTipo("inadimplente").sort((a, b) => String(a.desde || "").localeCompare(String(b.desde || "")));
  const atrasado = (c) => c ? somaC(abertas(c).filter(x => x.parcela.vence < today()).map(x => x.parcela)) : 0;
  const saldoInad = (r) => r.doApp ? atrasado(S.clientes[r.clienteId]) : Math.max(0, Math.round(((Number(r.valor) || 0) - somaC(r.pagamentos || [])) * 100) / 100);
  const inadAbertos = () => inadimplentes().filter(r => !r.quitado);
  const inadDoCliente = (id) => inadAbertos().find(r => r.clienteId === id) || null;
  const msgCobrar = (r) => "Oi, " + String(r.nome || "").split(" ")[0] + "! Tudo bem? Passando para lembrar do valor de " + brl(saldoInad(r)) + " que ficou em aberto comigo. Quando puder, me avisa como fica melhor para você. Obrigada! " + NOME;
  function vInad() {
    const ab = inadAbertos(), qt = inadimplentes().filter(r => r.quitado).sort((a, b) => String(b.quitadoEm).localeCompare(String(a.quitadoEm)));
    const tot = somaC(ab, saldoInad);
    let h = '<div class="total-card inad-tot"><div><div class="lbl">Total em atraso</div><div class="v num">' + brl(tot) + '</div></div><div style="text-align:right"><div class="lbl">Pessoas</div><div class="v num" style="font-size:1.3rem">' + ab.length + "</div></div></div>";
    h += '<button class="btn btn-primary btn-block" data-act="nova-inad">' + I.plus + "Cadastrar inadimplente</button>";
    const ligadas = new Set(ab.map(r => r.clienteId).filter(Boolean));
    const sug = clientes().filter(c => !ligadas.has(c.id)).map(c => { const at = abertas(c).filter(x => x.parcela.vence < today()); return { c, v: atrasado(c), d: at.length ? -daysUntil(at[0].parcela.vence) : 0 }; }).filter(x => x.v > 0 && x.d >= 30).sort((a, b) => b.d - a.d);
    if (sug.length) h += '<div class="card-r inad-sug"><div class="r-h"><b>' + I.clock + "Atrasadas há mais de 30 dias</b><span>no app</span></div>" + sug.slice(0, 6).map(x =>
      '<div class="inad-s">' + avatarC(x.c) + '<span class="gs-t"><b>' + codTag(x.c) + esc(x.c.nome) + "</b><span>" + brl(x.v) + " · há " + x.d + ' dias</span></span><button class="btn btn-line btn-sm" data-act="inad-do-app" data-id="' + esc(x.c.id) + '">Pôr na lista</button></div>').join("") + "</div>";
    h += '<div class="pills" role="group">' + [["abertos", "Devendo · " + ab.length], ["quitados", "Quitados · " + qt.length]].map(([k, t]) => '<button class="pill" data-act="inad-filtro" data-k="' + k + '" aria-pressed="' + (inadFiltro === k) + '">' + t + "</button>").join("") + "</div>";
    const l = inadFiltro === "quitados" ? qt : ab;
    if (!l.length) h += '<div class="empty"><div class="ill">' + I.checkCircle + "</div><b>" + (inadFiltro === "quitados" ? "Ninguém quitou ainda" : "Ninguém na lista") + "</b><p>" + (inadFiltro === "quitados" ? "Quando alguém pagar tudo, aparece aqui." : "Cadastre quem está devendo, com o número, o nome e o valor. O app ajuda a cobrar pelo WhatsApp.") + "</p></div>";
    h += '<div class="list">' + l.map(r => {
      const s = saldoInad(r), dias = r.desde ? -daysUntil(r.desde) : null, c = r.clienteId ? S.clientes[r.clienteId] : null, w = !r.quitado && s > 0 ? linkWhats(r.telefone || (c && c.telefone), msgCobrar(r)) : "";
      return '<article class="inad' + (r.quitado ? " ok" : "") + '"><button class="inad-main" data-act="editar-inad" data-id="' + esc(r.id) + '">' + (c ? avatarC(c) : avatar(r.nome)) + '<span class="inad-t"><b>' + (r.codigo ? '<span class="cod num">Nº ' + esc(r.codigo) + "</span>" : "") + esc(r.nome || "Sem nome") + "</b>" +
        (r.telefone ? '<span class="tel">' + I.phone + esc(r.telefone) + "</span>" : "") + '<span class="tags">' + (r.quitado ? '<span class="chip green">Quitado ' + fmtNice(r.quitadoEm) + "</span>" : dias !== null ? '<span class="chip ' + (dias >= 60 ? "red" : "amber") + '">Desde ' + fmtDate(r.desde) + (dias > 0 ? " · " + dias + " dias" : "") + "</span>" : "") + (r.doApp ? '<span class="chip plum">Parcelas do app</span>' : "") + (c ? chipNivel(nivel(Object.assign({ id: r.clienteId }, c))) : "") + "</span>" + (r.obs ? '<span class="inad-obs">' + esc(r.obs) + "</span>" : "") + '</span><span class="inad-v"><span>' + (r.quitado ? "Era" : "Deve") + '</span><b class="num">' + brl(r.quitado ? r.valor || 0 : s) + "</b></span></button>" +
        (r.quitado ? "" : '<div class="row inad-acts">' + (w ? '<a class="btn btn-ghost" href="' + esc(w) + '" target="_blank" rel="noopener">' + I.whats + "Cobrar</a>" : "") + (s > 0 ? '<button class="btn btn-green" data-act="recebi-inad" data-id="' + esc(r.id) + '">' + I.cash + "Recebi</button>" : '<button class="btn btn-green" data-act="quitar-inad" data-id="' + esc(r.id) + '">' + I.check + "Está em dia, tirar</button>") + "</div>") + "</article>";
    }).join("") + "</div>";
    return h;
  }
  function fInad(id, pre) {
    const r = id ? S.vendas[id] : null, v = Object.assign({ clienteId: "", codigo: "", nome: "", telefone: "", valor: 0, desde: today(), obs: "", doApp: false }, pre || {}, r || {});
    let cid = v.clienteId;
    const pags = r ? (r.pagamentos || []) : [];
    openSheet(r ? "Inadimplente" : "Cadastrar inadimplente",
      '<label class="field">Procurar cliente cadastrada<span class="hint">Escolha para preencher sozinho. Ou digite abaixo, se ela não for cadastrada.</span><span class="search in-sheet">' + I.search + '<input type="search" id="fi-busca" placeholder="Nome, Nº ou telefone" autocomplete="off"></span></label><div id="fi-sug" class="fi-sug"></div>' +
      '<div id="fi-lig" class="fi-lig" hidden></div>' +
      '<div class="row"><label class="field" style="flex:0 0 34%">Nº cadastro<input type="text" inputmode="numeric" id="fi-cod" value="' + esc(v.codigo) + '" placeholder="Nº"></label><label class="field">Nome<input type="text" id="fi-nome" value="' + esc(v.nome) + '" placeholder="Nome da pessoa"></label></div>' +
      '<label class="field">Telefone / WhatsApp<input type="tel" inputmode="tel" id="fi-tel" value="' + esc(v.telefone) + '" placeholder="(00) 00000-0000"></label>' +
      '<label class="check" id="fi-app-w" hidden><input type="checkbox" id="fi-app"' + (v.doApp ? " checked" : "") + '><span id="fi-app-t"></span></label>' +
      '<div class="row" id="fi-vw"><label class="field">Valor devido<input type="text" inputmode="decimal" id="fi-valor" value="' + moneyInput(v.valor) + '" placeholder="R$ 0,00"></label><label class="field">Devendo desde<input type="date" id="fi-desde" value="' + esc(v.desde || "") + '"></label></div>' +
      '<label class="field">Observação<input type="text" id="fi-obs" value="' + esc(v.obs) + '" placeholder="Ex: combinou pagar dia 10"></label>' +
      (pags.length ? '<div class="summary"><div class="ln"><span><b style="color:var(--ink)">Já recebido</b></span><b class="num">' + brl(somaC(pags)) + "</b></div>" + pags.map((p, k) => '<div class="ln"><span>' + fmtDate(p.data) + '</span><span class="num">' + brl(p.valor) + ' <button class="lnk" data-pg="' + k + '">desfazer</button></span></div>').join("") + "</div>" : "") +
      '<p class="err" id="fi-err" hidden></p><button class="btn btn-primary btn-block" id="fi-ok">' + I.check + "Salvar</button>" +
      (r ? '<div id="fi-del"><button class="btn btn-line btn-block">' + I.trash + "Tirar da lista</button></div>" : ""),
      sh => {
        const sugBox = $("#fi-sug", sh);
        const ligar = (c) => {
          cid = c ? c.id : ""; const lig = $("#fi-lig", sh), at = c ? atrasado(c) : 0;
          lig.hidden = !c; if (c) lig.innerHTML = avatarC(c) + '<span class="gs-t"><b>' + codTag(c) + esc(c.nome) + "</b><span>Cliente cadastrada" + (at ? " · " + brl(at) + " atrasado no app" : "") + '</span></span><button type="button" class="lnk" id="fi-solta">trocar</button>';
          if (c) $("#fi-solta", sh).onclick = () => { ligar(null); $("#fi-busca", sh).focus(); };
          $("#fi-app-w", sh).hidden = !(c && at > 0);
          if (c && at > 0) $("#fi-app-t", sh).textContent = "Usar as parcelas atrasadas do app (" + brl(at) + "). O valor se atualiza sozinho quando ela pagar.";
          if (!(c && at > 0)) $("#fi-app", sh).checked = false;
          $("#fi-vw", sh).hidden = $("#fi-app", sh).checked;
        };
        $("#fi-app", sh).onchange = () => { $("#fi-vw", sh).hidden = $("#fi-app", sh).checked; };
        $("#fi-busca", sh).oninput = (e) => {
          const t = norm(e.target.value); if (t.length < 1) { sugBox.innerHTML = ""; return; }
          const l = clientes().filter(c => norm(c.nome + " " + (c.codigo || "") + " " + (c.telefone || "")).includes(t)).slice(0, 5);
          sugBox.innerHTML = l.length ? l.map(c => '<button type="button" data-id="' + esc(c.id) + '">' + avatarC(c) + '<span class="gs-t"><b>' + codTag(c) + esc(c.nome) + "</b><span>" + esc(c.telefone || "sem telefone") + "</span></span></button>").join("") : '<p class="r-empty">Nenhuma cliente com esse nome. Preencha abaixo.</p>';
          sugBox.querySelectorAll("button").forEach(b => b.onclick = () => {
            const c = S.clientes[b.dataset.id] ? Object.assign({ id: b.dataset.id }, S.clientes[b.dataset.id]) : null; if (!c) return;
            $("#fi-cod", sh).value = c.codigo || ""; $("#fi-nome", sh).value = c.nome || ""; $("#fi-tel", sh).value = c.telefone || "";
            sugBox.innerHTML = ""; $("#fi-busca", sh).value = ""; ligar(c);
          });
        };
        ligar(cid && S.clientes[cid] ? Object.assign({ id: cid }, S.clientes[cid]) : null);
        if (v.doApp && cid) { $("#fi-app", sh).checked = true; $("#fi-vw", sh).hidden = true; }
        sh.querySelectorAll("[data-pg]").forEach(b => b.onclick = () => {
          const nr = Object.assign({}, S.vendas[id]); nr.pagamentos = (nr.pagamentos || []).filter((x, k) => k !== +b.dataset.pg); nr.quitado = false; nr.quitadoEm = "";
          put("vendas", id, nr); toast("Pagamento desfeito"); fInad(id);
        });
        $("#fi-ok", sh).onclick = () => {
          const nome = $("#fi-nome", sh).value.trim(), doApp = !!(cid && $("#fi-app", sh).checked), valor = parseMoney($("#fi-valor", sh).value);
          if (!nome) return showErr(sh, "#fi-err", "Coloque o nome da pessoa.");
          if (!doApp && !valor) return showErr(sh, "#fi-err", "Coloque o valor devido.");
          let desde = $("#fi-desde", sh).value;
          if (doApp) { const at = abertas(S.clientes[cid]).filter(x => x.parcela.vence < today()); desde = at.length ? at[0].parcela.vence : desde; }
          const novo = Object.assign({ pagamentos: [], quitado: false, quitadoEm: "", criadoEm: today() }, r || {}, { tipo: "inadimplente", clienteId: cid || "", codigo: $("#fi-cod", sh).value.trim(), nome, telefone: $("#fi-tel", sh).value.trim(), valor: doApp ? atrasado(S.clientes[cid]) : valor, desde, obs: $("#fi-obs", sh).value.trim(), doApp });
          if (!doApp && novo.quitado && saldoInad(novo) > 0) { novo.quitado = false; novo.quitadoEm = ""; }
          put("vendas", id || uid(), novo); closeSheet(); inadFiltro = "abertos"; toast(r ? "Salvo" : nome.split(" ")[0] + " entrou na lista");
          if (tab !== "clientes" || cliAba !== "inad") { tab = "clientes"; cliAba = "inad"; writeJSON("estoque-jacque:tab", tab); render(); window.scrollTo(0, 0); }
        };
        if (r) $("#fi-del button", sh).onclick = () => askConfirm($("#fi-del", sh), "Tirar " + (r.nome || "esta pessoa") + " da lista? O que ela já pagou sai do caixa.", "Tirar", () => { del("vendas", id); closeSheet(); toast("Tirado da lista"); });
      });
  }
  function fRecebiInad(id) {
    const r = S.vendas[id]; if (!r) return;
    if (r.doApp && r.clienteId && S.clientes[r.clienteId]) return fReceber(r.clienteId);
    const s = saldoInad(r);
    openSheet("Recebi de " + String(r.nome).split(" ")[0],
      '<div class="total-card inad-tot"><div><div class="lbl">' + esc(r.nome) + ' deve</div><div class="v num">' + brl(s) + "</div></div></div>" +
      '<label class="field">Quanto recebeu<input type="text" inputmode="decimal" id="ri-valor" placeholder="R$ 0,00"></label>' +
      '<div class="quick-vals"><button type="button" class="btn btn-line btn-sm" data-v="' + s + '">Tudo ' + brl(s) + "</button></div>" + dataHTML("ri-data", "Dia em que recebeu") +
      '<p class="cx-nota">' + I.checkCircle + "<span>Entra sozinho no caixa do dia.</span></p>" +
      '<p class="err" id="ri-err" hidden></p><button class="btn btn-green btn-block" id="ri-ok">' + I.check + "Salvar</button>",
      sh => {
        dataMount(sh, "ri-data"); $("#ri-valor", sh).focus();
        sh.querySelectorAll(".quick-vals button").forEach(b => b.onclick = () => { $("#ri-valor", sh).value = moneyInput(+b.dataset.v); });
        $("#ri-ok", sh).onclick = () => {
          const v = parseMoney($("#ri-valor", sh).value); if (!v) return showErr(sh, "#ri-err", "Coloque quanto recebeu.");
          if (v > s + 0.001) return showErr(sh, "#ri-err", "Ela deve só " + brl(s) + ". Confira o valor.");
          const data = $("#ri-data", sh).value || today(), nr = Object.assign({}, r); nr.pagamentos = (r.pagamentos || []).concat([{ data, valor: v }]);
          const falta = saldoInad(nr); if (falta <= 0) { nr.quitado = true; nr.quitadoEm = data; }
          put("vendas", id, nr); closeSheet(); toast(falta > 0 ? "Recebido. Ainda deve " + brl(falta) : r.nome.split(" ")[0] + " quitou tudo!");
        };
      });
  }

  /* ================= sheets ================= */
  function openSheet(title, body, onMount) {
    $("#sheetRoot").innerHTML = '<div class="sheet-wrap" id="sheetWrap"><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="handle"></div><div class="sh-h"><h2>' + esc(title) + '</h2><button class="x" data-act="fechar" aria-label="Fechar">' + I.x + "</button></div>" + body + "</div></div>";
    $("#sheetWrap").addEventListener("click", e => { if (e.target.id === "sheetWrap") closeSheet(); });
    document.body.style.overflow = "hidden";
    if (onMount) onMount($(".sheet"));
  }
  function closeSheet() {
    const eraLista = $("#sheetRoot .ls");
    $("#sheetRoot").innerHTML = ""; document.body.style.overflow = "";
    if (eraLista && tab === "estoque") render(); // mostra no botão o que ficou marcado sem salvar
  }
  let toastT;
  function toast(msg) {
    const r = $("#toastRoot"); r.innerHTML = '<div class="toast">' + I.checkCircle + "<span></span></div>"; r.querySelector("span").textContent = msg;
    clearTimeout(toastT); toastT = setTimeout(() => r.innerHTML = "", 3400);
  }
  const showErr = (sh, sel, msg) => { const e = $(sel, sh); e.textContent = msg; e.hidden = false; };
  const marcaSel = (id, val, semOutra) => '<select id="' + id + '">' + Object.entries(MARCAS).filter(([k]) => k === val || (k === "outra" ? !semOutra : MINHAS.includes(k))).map(([k, l]) => '<option value="' + k + '"' + (val === k ? " selected" : "") + ">" + l + "</option>").join("") + "</select>";
  const parcSel = (id, sel) => '<select id="' + id + '">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => '<option value="' + n + '"' + (n === sel ? " selected" : "") + ">" + n + (n === 1 ? "x (uma vez)" : "x") + "</option>").join("") + "</select>";
  function askConfirm(area, q, yesLabel, yes, back) {
    area.innerHTML = '<div class="confirm"><b></b><div class="row"><button class="btn btn-ghost" data-no>Cancelar</button><button class="btn btn-red" data-yes>' + esc(yesLabel) + "</button></div></div>";
    area.querySelector("b").textContent = q;
    area.querySelector("[data-yes]").onclick = yes;
    area.querySelector("[data-no]").onclick = back || closeSheet;
  }

  function sugestoes(q) {
    const t = norm(q).split(/\s+/).filter(Boolean); if (!t.length || norm(q).length < 2) return [];
    const seen = new Set(), out = [];
    const add = (nome, marca, extra, marcaNome) => { const k = norm(nome); if (seen.has(k)) return; const hay = k + " " + norm(extra || ""); if (t.every(w => hay.includes(w))) { seen.add(k); out.push({ nome, marca, marcaNome }); } };
    produtos().forEach(p => add(p.nome, p.marca, nomeOutra(p), nomeOutra(p)));
    (window.CATALOGO || []).filter(c => usoMarca(c.marca)).forEach(c => add(c.nome, c.marca, c.linha + " " + c.cat + " " + MARCAS[c.marca]));
    const first = norm(t[0]);
    out.sort((a, b) => (norm(b.nome).startsWith(first) - norm(a.nome).startsWith(first)));
    return out.slice(0, 8);
  }
  const fotoGoogle = (nome, marca) => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(nome + " " + (MARCAS[marcaKey(marca)] || ""));
  function redimensionar(file, maxPx) {
    return new Promise((ok, bad) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = maxPx || 480, r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => { URL.revokeObjectURL(url); bad(); };
      img.src = url;
    });
  }

  /* ===== Ler foto (OCR grátis, roda no próprio celular com Tesseract.js) ===== */
  const OCR = { lib: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", worker: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
    core: "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1", lang: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/por@1.0.0/4.0.0_best_int" };
  let ocrLoad = null;
  const carregarOCR = () => ocrLoad || (ocrLoad = new Promise((ok, bad) => {
    if (window.Tesseract) return ok(window.Tesseract);
    const sc = document.createElement("script"); sc.src = OCR.lib; sc.onload = () => ok(window.Tesseract); sc.onerror = () => { ocrLoad = null; bad(new Error("sem internet")); }; document.head.appendChild(sc);
  }));
  async function lerTexto(file, onProg) {
    const T = await carregarOCR();
    const img = await redimensionar(file, 1800);
    const w = await T.createWorker("por", 1, { workerPath: OCR.worker, corePath: OCR.core, langPath: OCR.lang, logger: m => { if (m.status === "recognizing text") onProg(Math.round(m.progress * 100)); else onProg(-1, m.status); } });
    try { const r = await w.recognize(img); return r.data.text || ""; } finally { w.terminate(); }
  }
  const RE_DIN = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/g;
  const dinheiros = (l) => (l.match(RE_DIN) || []).map(x => parseMoney(x));
  function acharProdutos(texto) {
    const cat = (window.CATALOGO || []).filter(x => usoMarca(x.marca)).map(x => ({ nome: x.nome, marca: x.marca, tk: norm(x.nome).split(/[^a-z0-9]+/).filter(t => t.length >= 3) }));
    produtos().forEach(p => cat.push({ nome: p.nome, marca: p.marca, tk: norm(p.nome).split(/[^a-z0-9]+/).filter(t => t.length >= 3), meu: true }));
    const out = [];
    texto.split(/\n+/).map(l => l.trim()).filter(l => l.replace(/[^a-zA-ZÀ-ú]/g, "").length >= 4).forEach(l => {
      const ln = norm(l), tks = new Set(ln.split(/[^a-z0-9]+/).filter(t => t.length >= 3));
      let best = null, bs = 0;
      cat.forEach(c => { if (!c.tk.length) return; const hit = c.tk.filter(t => tks.has(t)).length; const sc = hit / Math.min(c.tk.length, 5) + (c.meu ? .05 : 0); if (hit >= 2 && sc > bs) { bs = sc; best = c; } });
      const din = dinheiros(l);
      let q = 1; const mq = ln.match(/(?:^|\s)(\d{1,2})\s*(?:x|un|und|unid|unidades?)\b/) || ln.match(/\bq(?:td|tde)?\.?\s*:?\s*(\d{1,2})\b/) || ln.match(/^(\d{1,2})\s+[a-z]/);
      if (mq) q = Math.max(1, parseInt(mq[1], 10));
      if (best && bs >= .5) out.push({ ok: true, nome: best.nome, marca: best.marca, qtd: q, preco: din.length >= 2 ? din[0] : din.length ? Math.round(din[0] / q * 100) / 100 : 0, linha: l });
      else if (din.length && /[a-z]{4,}/.test(ln) && !/total|subtotal|desconto|frete|troco|pagamento|cart[aã]o|pix/.test(ln)) out.push({ ok: false, nome: l.replace(RE_DIN, "").replace(/R\$/g, "").replace(/\s\d{0,2}[l1]?\s*(?:un|und|unid)\b\.?/gi, " ").replace(/\s{2,}/g, " ").trim(), marca: "", qtd: q, preco: din.length >= 2 ? din[0] : Math.round(din[0] / q * 100) / 100, linha: l });
    });
    // junta repetidos
    const m = {}; out.forEach(x => { const k = norm(x.nome); if (m[k]) m[k].qtd += x.qtd; else m[k] = x; });
    return Object.values(m);
  }
  // Notas do grupo podem citar Natura e Avon juntas: vale a que aparece mais.
  const marcaNoTexto = (t) => { const n = norm(t), c = (re) => (n.match(re) || []).length; const na = c(/natura(?!l)/g), av = c(/\bavon\b/g);
    return /botic/.test(n) ? "boticario" : av > na ? "avon" : na ? "natura" : ""; };
  function dadosCliente(texto) {
    const linhas = texto.split(/\n+/).map(l => l.trim()).filter(Boolean), n = norm(texto);
    const tel = (texto.match(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/) || [""])[0];
    let nome = ""; const ln = linhas.find(l => /^\s*nome\s*:?/i.test(l)); if (ln) nome = ln.replace(/^\s*nome\s*:?\s*/i, "");
    if (!nome) nome = (linhas.find(l => /^[A-Za-zÀ-ú][A-Za-zÀ-ú .']{3,}$/.test(l) && l.split(" ").length <= 5) || "");
    const an = n.match(/(?:aniv|nasc)[a-z]*\.?\s*:?\s*(\d{1,2})[\/.-](\d{1,2})/);
    const cod = (n.match(/(?:n[ºo°]?|cod(?:igo)?|cadastro)\s*\.?\s*:?\s*(\d{1,5})\b/) || [])[1] || "";
    const din = dinheiros(texto);
    return { nome: nome.trim(), tel, aniv: an ? [pad(+an[1]), pad(+an[2])] : null, cod, valor: din.length ? Math.max(...din) : 0 };
  }
  function dadosGasto(texto) {
    const linhas = texto.split(/\n+/); let total = 0;
    linhas.forEach(l => { if (/total/i.test(l) && !/sub/i.test(l)) { const d = dinheiros(l); if (d.length) total = d[d.length - 1]; } });
    if (!total) { const d = dinheiros(texto); if (d.length) total = Math.max(...d); }
    const dm = texto.match(/(\d{2})[\/.-](\d{2})[\/.-](\d{2,4})/); let data = "";
    if (dm) { const a = dm[3].length === 2 ? "20" + dm[3] : dm[3]; data = a + "-" + dm[2] + "-" + dm[1]; if (isNaN(toDate(data))) data = ""; }
    const ciclo = (norm(texto).match(/ciclo\s*(\d{1,2})/) || [])[1];
    const marca = marcaNoTexto(texto) || MINHAS[0];
    return { valor: total, marca, data: data && data <= today() ? data : today(), descricao: "Pedido " + MARCAS[marca] + (ciclo ? " ciclo " + ciclo : "") };
  }
  function fLerFoto(tipoIni) {
    let tipo = tipoIni || "estoque";
    const tipos = [["estoque", "Produtos para o estoque", "Pedido, nota ou caixa"], ["cliente", "Cadastro de cliente", "Ficha ou anotação"], ["gasto", "Gasto de pedido", "Nota ou boleto do pedido"]];
    openSheet("Preencher por foto",
      '<p style="color:var(--ink-2)">O app lê o texto da foto e preenche para você conferir antes de salvar. Funciona melhor com letra impressa ou print da tela; letra de mão pode sair com erros.</p>' +
      '<div class="field">O que tem na foto?<div class="foto-tipos">' + tipos.map(([k, t, d]) => '<button type="button" class="foto-tipo" data-t="' + k + '" aria-pressed="' + (k === tipo) + '"><b>' + t + "</b><span>" + d + "</span></button>").join("") + "</div></div>" +
      '<div class="row"><label class="btn btn-primary" for="lf-cam">' + I.camera + 'Tirar foto</label><label class="btn btn-ghost" for="lf-gal">' + I.image + "Da galeria</label></div>" +
      '<input type="file" id="lf-cam" accept="image/*" capture="environment" hidden><input type="file" id="lf-gal" accept="image/*" hidden>' +
      '<div id="lf-st" class="lf-st" hidden></div><div id="lf-res"></div>',
      sh => {
        sh.querySelectorAll(".foto-tipo").forEach(b => b.onclick = () => { tipo = b.dataset.t; sh.querySelectorAll(".foto-tipo").forEach(x => x.setAttribute("aria-pressed", x === b)); });
        const st = $("#lf-st", sh), res = $("#lf-res", sh);
        const ir = async (f) => {
          if (!f) return; res.innerHTML = ""; st.hidden = false;
          const prev = URL.createObjectURL(f);
          st.innerHTML = '<img src="' + prev + '" alt=""><div><b id="lf-msg">Preparando a leitura…</b><div class="lf-bar"><i id="lf-bar"></i></div><span>Na primeira vez demora um pouco mais (baixa o leitor).</span></div>';
          try {
            const txt = await lerTexto(f, (pc) => { if (pc >= 0) { $("#lf-msg", sh).textContent = "Lendo a foto… " + pc + "%"; $("#lf-bar", sh).style.width = pc + "%"; } });
            st.hidden = true; mostrar(txt); setTimeout(() => res.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
          } catch (e) { st.innerHTML = '<div><b>Não deu para ler a foto.</b><span>' + (/internet/.test(e.message) ? "Precisa de internet na primeira vez." : "Tente outra foto, com mais luz e o papel reto.") + "</span></div>"; }
        };
        $("#lf-cam", sh).onchange = e => ir(e.target.files[0]); $("#lf-gal", sh).onchange = e => ir(e.target.files[0]);
        function mostrar(txt) {
          const limpo = txt.trim();
          let h = '<details class="lf-txt"><summary>Ver o texto que o app leu</summary><textarea id="lf-texto" rows="6">' + esc(limpo) + "</textarea></details>";
          if (!limpo) { res.innerHTML = '<div class="alt"><b>Não encontrei texto nessa foto.</b><p>Tente de novo com mais luz, o papel reto e a câmera mais perto.</p></div>'; return; }
          if (tipo === "estoque") {
            const ps = acharProdutos(limpo);
            if (!ps.length) h = '<div class="alt"><b>Não reconheci produtos.</b><p>Confira o texto abaixo. Se estiver certo, cadastre os produtos pelo Estoque.</p></div>' + h;
            else h = '<p class="lf-h"><b>' + ps.length + (ps.length === 1 ? " produto encontrado" : " produtos encontrados") + "</b>. Confira, corrija e desmarque o que não for.</p>" +
              '<div class="lf-list">' + ps.map((x, i) => '<div class="lf-it' + (x.ok ? "" : " incerto") + '" data-i="' + i + '"><label class="lf-ck"><input type="checkbox"' + (x.ok ? " checked" : "") + '></label><div class="lf-f"><input type="text" class="lf-nome" value="' + esc(x.nome) + '" aria-label="Nome do produto">' +
                '<div class="row"><label class="field">Qtd<input type="number" inputmode="numeric" min="1" class="lf-q" value="' + x.qtd + '"></label><label class="field">Custo<input type="text" inputmode="decimal" class="lf-c" placeholder="R$ 0,00"></label><label class="field">Venda<input type="text" inputmode="decimal" class="lf-p" value="' + (x.preco ? moneyInput(x.preco) : "") + '" placeholder="R$ 0,00"></label>' +
                '</div><label class="field">Marca' + marcaSel("lf-m" + i, x.marca || marcaNoTexto(limpo) || MINHAS[0]) + "</label>" + (x.ok ? "" : '<span class="lf-warn">Não achei no catálogo, confira o nome</span>') + "</div></div>").join("") + "</div>" +
              '<button class="btn btn-primary btn-block" id="lf-ok">' + I.check + "Colocar no estoque</button>" + h;
            res.innerHTML = h;
            const ok = $("#lf-ok", sh); if (!ok) return;
            ok.onclick = () => {
              let n = 0, u = 0;
              sh.querySelectorAll(".lf-it").forEach(it => {
                if (!$("input[type=checkbox]", it).checked) return;
                const nome = $(".lf-nome", it).value.trim(); if (!nome) return;
                const q = Math.max(1, parseInt($(".lf-q", it).value, 10) || 1), preco = parseMoney($(".lf-p", it).value), custo = lerCusto($(".lf-c", it).value), marca = $("select", it).value;
                const ex = todosProdutos().find(p => norm(p.nome) === norm(nome));
                if (ex) { const pp = Object.assign({}, S.produtos[ex.id], { qtd: (Number(ex.qtd) || 0) + q }); if (!pp.preco && preco) pp.preco = preco; if (custo !== null) pp.custo = custo; put("produtos", ex.id, pp); }
                else put("produtos", uid(), { nome, marca, qtd: q, preco, custo, minimo: 1, foto: "", criadoEm: today() });
                n++; u += q;
              });
              if (!n) return toast("Marque pelo menos um produto");
              closeSheet(); toast(u + (u === 1 ? " unidade entrou" : " unidades entraram") + " no estoque");
              if (tab !== "estoque") { tab = "estoque"; writeJSON("estoque-jacque:tab", tab); render(); }
            };
            return;
          }
          if (tipo === "cliente") {
            const d = dadosCliente(limpo);
            res.innerHTML = '<p class="lf-h">Achei estes dados. Toque em continuar para conferir no cadastro.</p><div class="summary">' +
              [["Nome", d.nome || "—"], ["Telefone", d.tel || "—"], ["Nº cadastro", d.cod || "—"], ["Aniversário", d.aniv ? d.aniv[0] + "/" + d.aniv[1] : "—"], ["Valor em aberto", d.valor ? brl(d.valor) : "—"]].map(([a, b]) => '<div class="ln"><span>' + a + "</span><b>" + esc(b) + "</b></div>").join("") +
              '</div><button class="btn btn-primary btn-block" id="lf-ok">' + I.check + "Continuar no cadastro</button>" + h;
            $("#lf-ok", sh).onclick = () => {
              fCliente(null); const s2 = $(".sheet");
              if (d.nome) $("#fc-nome", s2).value = d.nome;
              if (d.tel) $("#fc-tel", s2).value = d.tel;
              if (d.cod && !Object.values(S.clientes).some(x => String(x.codigo) === d.cod)) $("#fc-cod", s2).value = d.cod;
              if (d.aniv) { $("#fc-ad", s2).value = d.aniv[0]; $("#fc-am", s2).value = d.aniv[1]; }
              if (d.valor && $("#fc-aberto", s2)) { $("#fc-aberto", s2).value = moneyInput(d.valor); $("#fc-aberto", s2).dispatchEvent(new Event("input")); }
            };
            return;
          }
          const g = dadosGasto(limpo);
          res.innerHTML = '<p class="lf-h">Achei estes dados. Toque em continuar para conferir e salvar.</p><div class="summary">' +
            [["Valor", g.valor ? brl(g.valor) : "—"], ["Marca", MARCAS[g.marca]], ["Data", fmtDate(g.data)], ["Descrição", g.descricao]].map(([a, b]) => '<div class="ln"><span>' + a + "</span><b>" + esc(b) + "</b></div>").join("") +
            '</div><button class="btn btn-primary btn-block" id="lf-ok">' + I.check + "Continuar no gasto</button>" + h;
          $("#lf-ok", sh).onclick = () => fGasto(g);
        }
      });
  }
  /* ---------- cadastro em lista ----------
     O que foi marcado fica guardado no aparelho até salvar, para não se perder se a folha fechar sem querer.
     Formato: { nome sem acento: { nome, marca, n } }. O número sempre soma ao que já está no estoque. */
  const rascunhoKey = () => cacheKey() + ":lista";
  const lerRascunho = () => Object.fromEntries(Object.entries(readJSON(rascunhoKey(), {})).filter(([, x]) => x && x.n > 0 && usoMarca(x.marca)));
  const faltaPreco = (p) => !temCusto(p.custo) || !p.preco;
  const MAX_LISTA = 999;
  // Linhas do catálogo da marca. Produto que a pessoa cadastrou com outro nome entra na linha dele,
  // para ela ver que já tem e não cadastrar de novo.
  function linhasDaMarca(m) {
    const ls = [], por = {}, nomes = new Set();
    (window.CATALOGO || []).forEach(c => {
      if (c.marca !== m) return;
      if (!por[c.linha]) ls.push(por[c.linha] = { linha: c.linha, cat: c.cat, itens: [] });
      por[c.linha].itens.push({ nome: c.nome, marca: m }); nomes.add(norm(c.nome));
    });
    const palavras = (t) => " " + norm(t).replace(/[^a-z0-9]+/g, " ").trim() + " ";
    const porTamanho = ls.slice().sort((a, b) => b.linha.length - a.linha.length), outros = [];
    produtos().forEach(p => {
      if (p.marca !== m || nomes.has(norm(p.nome))) return;
      const l = porTamanho.find(x => palavras(p.nome).includes(palavras(x.linha)));
      if (l) l.itens.unshift({ nome: p.nome, marca: m }); else outros.push({ nome: p.nome, marca: m });
    });
    if (outros.length) ls.unshift({ linha: "Outros que você cadastrou", cat: "Seus produtos", itens: outros });
    return ls;
  }
  function fLista() {
    const marcados = lerRascunho(), tenho = {}, linhas = {};
    todosProdutos().forEach(p => { tenho[norm(p.nome)] = Number(p.qtd) || 0; });
    MINHAS.forEach(m => linhas[m] = linhasDaMarca(m));
    let marca = MINHAS.includes(filtro) ? filtro : MINHAS[0], aberta = "", soMarcados = false;
    const nPend = Object.keys(marcados).length;
    openSheet("Cadastrar em lista",
      '<div class="ls"><p class="ls-exp">Toque no <b>+</b> para cada unidade que você tem em casa. O número <b>soma</b> ao que já está no estoque.</p>' +
      (nPend ? '<div class="ls-pend" id="ls-pend"><span>Continuando de onde você parou: ' + nPend + (nPend === 1 ? " produto marcado." : " produtos marcados.") + '</span><button type="button" class="lnk" id="ls-limpar">Limpar</button></div>' : "") +
      '<label class="search">' + I.search + '<input type="search" id="ls-busca" placeholder="Procurar produto ou linha" autocomplete="off" aria-label="Procurar produto ou linha"></label>' +
      (MINHAS.length > 1 ? '<div class="seg" role="group" aria-label="Marca" id="ls-marcas">' + MINHAS.map(m => '<button type="button" data-m="' + m + '">' + CURTA[m] + "</button>").join("") + "</div>" : "") +
      '<div id="ls-corpo"></div></div>' +
      '<div class="ls-pe"><button type="button" class="ls-tot" id="ls-tot" aria-pressed="false"></button><button type="button" class="btn btn-primary" id="ls-ok">' + I.check + "Salvar</button></div>",
      sh => {
        const corpo = $("#ls-corpo", sh), campo = $("#ls-busca", sh), info = {};
        const qtd = (k) => marcados[k] ? marcados[k].n : 0;
        const situacao = (k) => { const n = qtd(k), t = tenho[k]; return t === undefined ? "" : n ? "Tem " + t + ", vai ficar com " + (t + n) : t ? "Você já tem " + t : "Acabou no estoque"; };
        const linhaProd = (x, comMarca) => {
          const k = norm(x.nome), n = qtd(k); info[k] = x;
          return '<div class="ls-p' + (n ? " on" : "") + '" data-k="' + esc(k) + '"><div class="ls-n"><b>' + esc(x.nome) + "</b>" + (comMarca ? chipMarca(x.marca) : "") + '<span class="ls-s">' + situacao(k) + '</span></div><div class="ls-q"><button type="button" data-d="-1" aria-label="Tirar 1 de ' + esc(x.nome) + '">' + I.minus + '</button><input type="number" inputmode="numeric" min="0" max="' + MAX_LISTA + '" value="' + (n || "") + '" aria-label="Quantidade de ' + esc(x.nome) + '"><button type="button" class="mais" data-d="1" aria-label="Colocar 1 de ' + esc(x.nome) + '">' + I.plus + "</button></div></div>";
        };
        const naLinha = (l) => l.itens.reduce((s, x) => s + (qtd(norm(x.nome)) ? 1 : 0), 0);
        const contaLinha = (l) => { const n = naLinha(l); return n ? n + (n === 1 ? " marcado" : " marcados") : l.itens.length + (l.itens.length === 1 ? " produto" : " produtos"); };
        function rodape() {
          const v = Object.values(marcados), u = v.reduce((s, x) => s + x.n, 0), t = $("#ls-tot", sh);
          t.innerHTML = v.length ? '<b class="num">' + u + (u === 1 ? " unidade" : " unidades") + "</b><span>" + (soMarcados ? "Voltar para a lista" : v.length === 1 ? "Ver o produto marcado" : "Ver os " + v.length + " marcados") + "</span>" : "<span>Nada marcado ainda</span>";
          t.disabled = !v.length; t.setAttribute("aria-pressed", soMarcados); $("#ls-ok", sh).disabled = !v.length;
        }
        function desenhar() {
          const q = norm(campo.value).split(/\s+/).filter(Boolean), segM = $("#ls-marcas", sh); let h = "";
          if (segM) { segM.hidden = soMarcados || q.length > 0; segM.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === marca)); }
          if (soMarcados) h = '<h3 class="ls-h">Marcados para entrar no estoque</h3><div class="ls-l">' + Object.values(marcados).map(x => linhaProd(x, MINHAS.length > 1)).join("") + "</div>";
          else if (q.length) {
            const achados = [];
            MINHAS.forEach(m => linhas[m].forEach(l => l.itens.forEach(x => { const t = norm(x.nome + " " + l.linha + " " + l.cat + " " + MARCAS[m]); if (q.every(w => t.includes(w))) achados.push(x); })));
            const nome = campo.value.trim().replace(/\s+/g, " "), max = 60;
            if (achados.length) h += '<div class="ls-l">' + achados.slice(0, max).map(x => linhaProd(x, MINHAS.length > 1)).join("") + "</div>";
            if (achados.length > max) h += '<p class="ls-exp">Mostrando ' + max + " de " + achados.length + ". Escreva mais um pedaço do nome.</p>";
            if (nome.length > 2 && !achados.some(x => norm(x.nome) === norm(nome))) h += '<div class="ls-novo"><span>' + (achados.length ? "Não é nenhum desses?" : "Esse não está na lista.") + ' Coloque com o nome que você escreveu:</span><b>' + esc(nome) + '</b><div class="ls-nm">' + MINHAS.map(m => '<button type="button" class="btn btn-ghost btn-sm" data-novo="' + m + '">' + I.plus + CURTA[m] + "</button>").join("") + "</div></div>";
          } else {
            const cats = [...new Set(linhas[marca].map(l => l.cat))];
            h = cats.map(c => '<h3 class="ls-h">' + esc(c) + "</h3>" + linhas[marca].filter(l => l.cat === c).map(l => {
              const ab = aberta === l.linha;
              return '<div class="ls-g' + (ab ? " aberta" : "") + '"><button type="button" class="ls-gb" data-l="' + esc(l.linha) + '" aria-expanded="' + ab + '"><b>' + esc(l.linha) + '</b><span class="ls-c' + (naLinha(l) ? " on" : "") + '">' + contaLinha(l) + "</span>" + I.down + "</button>" + (ab ? '<div class="ls-l">' + l.itens.map(x => linhaProd(x)).join("") + "</div>" : "") + "</div>";
            }).join("")).join("");
          }
          corpo.innerHTML = h; rodape();
        }
        // Muda só a linha tocada, para não perder a rolagem nem o foco
        function marcar(el, n, digitando) {
          const k = el.dataset.k; n = Math.max(0, Math.min(MAX_LISTA, n || 0));
          if (n) marcados[k] = { nome: info[k].nome, marca: info[k].marca, n }; else delete marcados[k];
          writeJSON(rascunhoKey(), marcados);
          el.classList.toggle("on", n > 0 || !!digitando); if (!digitando) $("input", el).value = n || "";
          $(".ls-s", el).textContent = situacao(k);
          const g = el.closest(".ls-g");
          if (g) { const l = linhas[marca].find(x => x.linha === aberta), c = $(".ls-c", g); c.textContent = contaLinha(l); c.classList.toggle("on", naLinha(l) > 0); }
          rodape();
        }
        corpo.onclick = (e) => {
          const b = e.target.closest("button"); if (!b) return;
          if (b.dataset.l !== undefined) {
            aberta = aberta === b.dataset.l ? "" : b.dataset.l; desenhar();
            const g = [...corpo.querySelectorAll(".ls-gb")].find(x => x.dataset.l === b.dataset.l);
            g.focus({ preventScroll: true });
            // Fechar a linha de cima empurra a tela; traz a linha tocada de volta
            if (aberta) g.scrollIntoView({ block: "start" });
          } else if (b.dataset.novo) {
            const nome = campo.value.trim().replace(/\s+/g, " "), k = norm(nome), m = b.dataset.novo;
            if (!linhas[m].some(l => l.itens.some(x => norm(x.nome) === k))) {
              let o = linhas[m].find(l => l.cat === "Seus produtos");
              if (!o) linhas[m].unshift(o = { linha: "Outros que você cadastrou", cat: "Seus produtos", itens: [] });
              o.itens.push({ nome, marca: m });
            }
            marcados[k] = { nome, marca: m, n: qtd(k) + 1 }; writeJSON(rascunhoKey(), marcados); desenhar();
          } else if (b.dataset.d) {
            const el = b.closest(".ls-p"); marcar(el, qtd(el.dataset.k) + Number(b.dataset.d));
            if (!qtd(el.dataset.k)) $(".mais", el).focus({ preventScroll: true });
          }
        };
        corpo.addEventListener("input", e => { const el = e.target.closest(".ls-p"); if (el) marcar(el, parseInt(e.target.value, 10), true); });
        corpo.addEventListener("change", e => { const el = e.target.closest(".ls-p"); if (el) marcar(el, parseInt(e.target.value, 10)); });
        campo.oninput = () => { soMarcados = false; desenhar(); };
        if ($("#ls-marcas", sh)) $("#ls-marcas", sh).onclick = (e) => { const b = e.target.closest("button"); if (b) { marca = b.dataset.m; aberta = ""; desenhar(); } };
        $("#ls-tot", sh).onclick = () => { soMarcados = !soMarcados; campo.value = ""; desenhar(); sh.scrollTop = 0; };
        if (nPend) $("#ls-limpar", sh).onclick = () => { Object.keys(marcados).forEach(k => delete marcados[k]); writeJSON(rascunhoKey(), {}); $("#ls-pend", sh).remove(); soMarcados = false; desenhar(); };
        $("#ls-ok", sh).onclick = () => {
          const v = Object.entries(marcados), por = {}; if (!v.length) return;
          todosProdutos().forEach(p => { if (!por[norm(p.nome)]) por[norm(p.nome)] = p.id; });
          let u = 0;
          const itens = v.map(([k, x]) => {
            u += x.n; const id = por[k];
            return id ? [id, Object.assign({}, S.produtos[id], { qtd: (Number(S.produtos[id].qtd) || 0) + x.n })]
              : [uid(), { nome: x.nome, marca: x.marca, qtd: x.n, preco: 0, custo: null, minimo: 1, foto: "", criadoEm: today() }];
          });
          writeJSON(rascunhoKey(), {}); putMany("produtos", itens);
          const feito = u + (u === 1 ? " unidade entrou" : " unidades entraram") + " no estoque";
          closeSheet(); if (tab !== "estoque") irPara("estoque");
          const sem = itens.map(x => x[0]).filter(id => faltaPreco(S.produtos[id]));
          // O aviso flutuante taparia o botão dos preços, então ali o texto vai dentro da folha
          if (sem.length) fPrecos(sem, feito); else toast(feito);
        };
        desenhar();
      });
  }
  // Preço de custo e de venda de vários produtos na mesma tela. Em branco = não muda nada.
  function fPrecos(ids, aposLista) {
    const l = ids.filter(id => S.produtos[id]).map(id => Object.assign({ id }, S.produtos[id])).sort((a, b) => norm(a.nome).localeCompare(norm(b.nome)));
    if (!l.length) return closeSheet();
    openSheet(aposLista ? "Quer pôr os preços agora?" : "Preencher preços",
      '<p style="color:var(--ink-2)">' + (aposLista ? '<b style="color:var(--green)">Salvo! ' + aposLista + ".</b> " : "") + "Custo é quanto você pagou por uma unidade, e é ele que faz o app calcular o seu lucro. O que não lembrar, deixe em branco.</p>" +
      '<div class="cu">' + l.map((p, i) => '<div class="ls-pr"><b>' + esc(p.nome) + '</b><div class="row"><label class="field">Custo<input type="text" inputmode="decimal" data-i="' + i + '" data-c="custo" value="' + custoInput(p.custo) + '" placeholder="R$ 0,00"></label><label class="field">Venda<input type="text" inputmode="decimal" data-i="' + i + '" data-c="preco" value="' + moneyInput(p.preco) + '" placeholder="R$ 0,00"></label></div></div>').join("") + "</div>" +
      '<div class="ls-pe col"><button type="button" class="btn btn-primary btn-block" id="pr-ok">' + I.check + "Salvar preços</button>" + (aposLista ? '<button type="button" class="btn btn-ghost btn-block" data-act="fechar">Deixar para depois</button>' : "") + "</div>",
      sh => {
        $("#pr-ok", sh).onclick = () => {
          const muda = {};
          sh.querySelectorAll(".ls-pr input").forEach(inp => {
            const p = l[+inp.dataset.i], c = inp.dataset.c, v = lerCusto(inp.value);
            if (v === null || v === p[c] || !S.produtos[p.id]) return;
            (muda[p.id] = muda[p.id] || {})[c] = v;
          });
          const itens = Object.entries(muda).map(([id, m]) => [id, Object.assign({}, S.produtos[id], m)]);
          if (!itens.length) return toast("Preencha pelo menos um preço");
          putMany("produtos", itens); closeSheet(); toast(itens.length === 1 ? "Preço salvo" : "Preços de " + itens.length + " produtos salvos");
        };
      });
  }
  // Campo "Qual marca?" com botões das marcas já usadas
  const qualHTML = (id, val) => { const l = outrasUsadas(produtos()); OUTRAS.forEach(n => { if (!l.some(x => norm(x) === norm(n))) l.push(n); });
    return '<label class="field">Qual marca?<input type="text" id="' + id + '" maxlength="30" autocomplete="off" value="' + esc(val) + '" placeholder="Ex: Eudora"></label><div class="pills qm" role="group" aria-label="Marcas">' + l.map(n => '<button type="button" class="pill" data-n="' + esc(n) + '">' + esc(n) + "</button>").join("") + "</div>"; };
  function qualMount(caixa, campo) {
    const ver = () => caixa.querySelectorAll(".qm button").forEach(b => b.setAttribute("aria-pressed", norm(b.dataset.n) === norm(campo.value.trim())));
    campo.addEventListener("input", ver); caixa.querySelectorAll(".qm button").forEach(b => b.onclick = () => { campo.value = b.dataset.n; ver(); }); ver();
    return ver;
  }
  // Diz de uma vez qual é a marca dos produtos guardados só como "Outra marca"
  function fQualMarca() {
    const l = produtos().filter(p => marcaKey(p.marca) === "outra" && !nomeOutra(p)); if (!l.length) return;
    openSheet("Qual é a marca?",
      '<p style="color:var(--ink-2)">Escolha a marca e marque os produtos dela. Ela ganha um botão no Estoque. Quantidades e preços não mudam.</p><div id="qm-w" class="qm-w">' + qualHTML("qm-nome", "") + "</div>" +
      '<div class="ls-semp"><span>' + l.length + (l.length === 1 ? " produto" : " produtos") + '</span><button type="button" class="lnk" id="qm-todos">Marcar todos</button></div>' +
      '<div class="mk">' + l.map(p => '<label class="mk-i outra"><input type="checkbox" value="' + esc(p.id) + '"><b>' + esc(p.nome) + '</b><span class="mk-c">' + I.check + "</span></label>").join("") + "</div>" +
      '<div class="ls-pe col"><p class="err" id="qm-err" hidden></p><button type="button" class="btn btn-primary btn-block" id="qm-ok">' + I.check + "Salvar marca</button></div>",
      sh => {
        const campo = $("#qm-nome", sh), cx = [...sh.querySelectorAll(".mk input")], todos = $("#qm-todos", sh);
        qualMount($("#qm-w", sh), campo);
        $("#qm-w", sh).addEventListener("click", () => { $("#qm-err", sh).hidden = true; });
        const rot = () => { $("#qm-err", sh).hidden = true; todos.textContent = cx.every(c => c.checked) ? "Desmarcar todos" : "Marcar todos"; };
        todos.onclick = () => { const v = !cx.every(c => c.checked); cx.forEach(c => c.checked = v); rot(); };
        cx.forEach(c => c.onchange = rot);
        $("#qm-ok", sh).onclick = () => {
          const nome = campo.value.trim(), ids = cx.filter(c => c.checked).map(c => c.value).filter(id => S.produtos[id]);
          if (!nome) return showErr(sh, "#qm-err", "Escolha ou escreva a marca.");
          if (!ids.length) return showErr(sh, "#qm-err", "Marque pelo menos um produto.");
          filtro = chaveOutra(nome);
          putMany("produtos", ids.map(id => [id, Object.assign({}, S.produtos[id], { marcaNome: nome })]));
          closeSheet(); toast(ids.length + (ids.length === 1 ? " produto agora é " : " produtos agora são ") + nome);
        };
      });
  }
  function fProduto(id, preNome) {
    const p = id ? S.produtos[id] : null;
    let foto = p && p.foto ? p.foto : "";
    // Aberto com o filtro de uma outra marca ligado, o produto novo já vem com ela
    const filtroOutra = filtro === "outra" || filtro.startsWith("outra:"), nomeFiltro = filtroOutra ? outrasUsadas(produtos()).find(n => chaveOutra(n) === filtro) || "" : "";
    openSheet(p ? "Editar produto" : "Novo produto",
      (p ? "" : '<div class="ls-semp"><span>Tem vários para colocar?</span><button type="button" class="lnk" data-act="lista">Cadastrar em lista</button></div>') +
      '<div class="field"><label for="fp-nome">Nome do produto</label><span class="hint">Digite um pedaço do nome e escolha na lista.</span><div class="ac"><input type="text" id="fp-nome" autocomplete="off" value="' + esc(p ? p.nome : preNome || "") + '" placeholder="Ex: kaiak, tododia, lily…"><div class="ac-list" id="fp-sug" hidden></div></div></div>' +
      '<label class="field">Marca' + marcaSel("fp-marca", p ? marcaKey(p.marca) : filtroOutra ? "outra" : (MINHAS.includes(filtro) ? filtro : MINHAS[0])) + "</label>" +
      '<div id="fp-qual-w" class="qm-w" hidden>' + qualHTML("fp-qual", p ? nomeOutra(p) : nomeFiltro) + "</div>" +
      '<div class="field">Foto<div class="photo"><div class="ph" id="fp-ph"></div><div class="ph-acts"><label class="btn btn-soft" for="fp-file">' + I.camera + 'Tirar foto</label><input type="file" id="fp-file" accept="image/*" capture="environment" hidden><label class="btn btn-ghost" for="fp-gal">' + I.image + 'Escolher da galeria</label><input type="file" id="fp-gal" accept="image/*" hidden>' +
      '<a class="btn btn-ghost" id="fp-google" target="_blank" rel="noopener">' + I.search + 'Ver fotos no Google</a><button type="button" class="btn btn-line" id="fp-rm" hidden>' + I.trash + "Tirar a foto</button></div></div></div>" +
      '<label class="field">Quantidade<input type="number" inputmode="numeric" min="0" id="fp-qtd" value="' + (p ? Number(p.qtd) || 0 : 1) + '"></label>' +
      '<div class="row"><label class="field">Preço de custo<input type="text" inputmode="decimal" id="fp-custo" value="' + (p ? custoInput(p.custo) : "") + '" placeholder="R$ 0,00"></label>' +
      '<label class="field">Preço de venda<input type="text" inputmode="decimal" id="fp-preco" value="' + esc(p ? moneyInput(p.preco) : "") + '" placeholder="R$ 0,00"></label></div>' +
      '<p class="modo-hint" id="fp-ganho"></p>' +
      '<label class="field">Avisar quando tiver<span class="hint">O app avisa quando chegar nesta quantidade ou menos.</span><input type="number" inputmode="numeric" min="0" id="fp-min" value="' + (p ? minimo(p) : 1) + '"></label>' +
      '<p class="err" id="fp-err" hidden></p><button class="btn btn-primary btn-block" id="fp-ok">' + I.check + "Salvar produto</button>" +
      (p ? '<div id="fp-del"><button class="btn btn-line btn-block">' + I.trash + "Apagar produto</button></div>" : ""),
      sh => {
        const nomeEl = $("#fp-nome", sh), sug = $("#fp-sug", sh), qual = $("#fp-qual", sh), pintaQual = qualMount($("#fp-qual-w", sh), qual);
        const verQual = () => { $("#fp-qual-w", sh).hidden = $("#fp-marca", sh).value !== "outra"; pintaQual(); };
        const drawFoto = () => {
          $("#fp-ph", sh).innerHTML = foto ? '<img alt="" src="' + esc(foto) + '">' : I.bag;
          $("#fp-rm", sh).hidden = !foto;
          $("#fp-google", sh).href = fotoGoogle(nomeEl.value || MARCAS[MINHAS[0]], $("#fp-marca", sh).value);
        };
        const drawSug = () => {
          const l = sugestoes(nomeEl.value);
          if (!l.length || document.activeElement !== nomeEl) { sug.hidden = true; return; }
          sug.innerHTML = l.map((x, i) => '<button type="button" data-i="' + i + '"><span>' + esc(x.nome) + "</span>" + chipMarca(x.marca, x.marcaNome) + "</button>").join("");
          sug.hidden = false;
          sug.querySelectorAll("button").forEach(b => b.onmousedown = b.ontouchstart = (ev) => { ev.preventDefault(); const x = l[+b.dataset.i]; nomeEl.value = x.nome; $("#fp-marca", sh).value = marcaKey(x.marca); qual.value = x.marcaNome || ""; verQual(); sug.hidden = true; drawFoto(); $("#fp-qtd", sh).focus(); });
        };
        nomeEl.addEventListener("input", () => { drawSug(); drawFoto(); });
        nomeEl.addEventListener("focus", drawSug);
        nomeEl.addEventListener("blur", () => setTimeout(() => sug.hidden = true, 150));
        $("#fp-marca", sh).onchange = () => { verQual(); drawFoto(); }; verQual();
        $("#fp-file", sh).onchange = $("#fp-gal", sh).onchange = async (e) => {
          const f = e.target.files && e.target.files[0]; if (!f) return;
          try { foto = await redimensionar(f); drawFoto(); } catch (er) { showErr(sh, "#fp-err", "Não consegui abrir essa foto. Tente outra."); }
          e.target.value = "";
        };
        $("#fp-rm", sh).onclick = () => { foto = ""; drawFoto(); };
        const ganho = () => { const c = lerCusto($("#fp-custo", sh).value), v = parseMoney($("#fp-preco", sh).value);
          $("#fp-ganho", sh).textContent = c === null ? "Custo é quanto você pagou por uma unidade. Com ele o app calcula o seu lucro." : v ? (v >= c ? "Você ganha " + brl(v - c) + " em cada um." : "Atenção: você perde " + brl(c - v) + " em cada um.") : ""; };
        $("#fp-custo", sh).oninput = $("#fp-preco", sh).oninput = ganho; ganho();
        drawFoto();
        if (!p) nomeEl.focus();
        $("#fp-ok", sh).onclick = () => {
          const nome = nomeEl.value.trim(); if (!nome) return showErr(sh, "#fp-err", "Escreva o nome do produto.");
          const marca = $("#fp-marca", sh).value;
          put("produtos", id || uid(), { nome, marca, marcaNome: marca === "outra" ? qual.value.trim() : "", qtd: Math.max(0, parseInt($("#fp-qtd", sh).value, 10) || 0), preco: parseMoney($("#fp-preco", sh).value), custo: lerCusto($("#fp-custo", sh).value), minimo: Math.max(0, parseInt($("#fp-min", sh).value, 10) || 0), foto, criadoEm: p ? p.criadoEm || today() : today() });
          closeSheet(); toast(p ? "Produto salvo" : "Produto cadastrado");
        };
        if (p) $("#fp-del button", sh).onclick = () => askConfirm($("#fp-del", sh), "Apagar " + p.nome + " do estoque?", "Apagar", () => { del("produtos", id); closeSheet(); toast("Produto apagado"); });
      });
  }

  function fVenda(prodId) {
    if (!produtos().length) { toast("Primeiro, registre seu estoque"); fLista(); return; }
    const ps = produtos().filter(p => (Number(p.qtd) || 0) > 0 || p.id === prodId);
    if (!ps.length) { toast("Todos os produtos estão zerados"); return; }
    openSheet("Registrar venda",
      '<label class="field">Produto<select id="fv-prod">' + ps.map(p => '<option value="' + esc(p.id) + '"' + (p.id === prodId ? " selected" : "") + ">" + esc(p.nome) + " (tem " + (Number(p.qtd) || 0) + ")</option>").join("") + "</select></label>" +
      '<div class="row"><label class="field">Quantidade<input type="number" inputmode="numeric" min="1" id="fv-qtd" value="1"></label><label class="field">Valor total<input type="text" inputmode="decimal" id="fv-valor" placeholder="R$ 0,00"></label></div>' +
      '<label class="field" id="fv-custo-w" hidden>Quanto você pagou por cada um?<span class="hint">Para calcular o seu lucro. Se não lembrar, deixe em branco.</span><input type="text" inputmode="decimal" id="fv-custo" placeholder="R$ 0,00"></label>' +
      '<label class="field">Para quem?<select id="fv-cli"><option value="">Venda avulsa (sem anotar cliente)</option>' + clientes().map(c => '<option value="' + esc(c.id) + '">' + esc(c.nome) + "</option>").join("") + '<option value="__nova">+ Cliente nova</option></select></label>' +
      '<label class="field" id="fv-nova-w" hidden>Nome da cliente<input type="text" id="fv-nova" placeholder="Ex: Maria da padaria"></label>' +
      '<div id="fv-pg" hidden style="display:flex;flex-direction:column;gap:14px"><span class="field-lbl">Como ela vai pagar?</span>' + modoHTML("fv", "total", 2, '<button type="button" data-modo="vista" aria-pressed="false">Pagou agora</button>') + "</div>" +
      '<div class="summary" id="fv-sum"></div><p class="err" id="fv-err" hidden></p>' +
      '<button class="btn btn-primary btn-block" id="fv-ok">' + I.check + "Confirmar venda</button>",
      sh => {
        ajuda.ajudaNaFolha(sh, "vender");
        let tocado = false, M;
        const prod = () => S.produtos[$("#fv-prod", sh).value];
        const qtd = () => Math.max(1, parseInt($("#fv-qtd", sh).value, 10) || 1);
        const auto = () => { if (tocado) return; const p = prod(); $("#fv-valor", sh).value = p && p.preco ? moneyInput(p.preco * qtd()) : ""; };
        const custo = () => { const p = prod(); return p && temCusto(p.custo) ? Number(p.custo) : lerCusto($("#fv-custo", sh).value); };
        const pedeCusto = () => { const p = prod(); $("#fv-custo", sh).value = ""; $("#fv-custo-w", sh).hidden = !p || temCusto(p.custo); };
        function upd() {
          const cli = $("#fv-cli", sh).value;
          if (!M) return;
          const pg = M.modo;
          $("#fv-nova-w", sh).hidden = cli !== "__nova"; $("#fv-pg", sh).hidden = !cli; $("#fv-parc", sh).hidden = pg === "vista"; $("#fv-hint", sh).hidden = pg === "vista";
          const p = prod(), v = parseMoney($("#fv-valor", sh).value), n = M.n(), have = Number(p && p.qtd) || 0;
          const lines = [["Estoque fica com", Math.max(0, have - qtd()) + " unidade" + (have - qtd() === 1 ? "" : "s")]];
          if (v) lines.push(["Valor", brl(v)]);
          if (v && custo() !== null) lines.push(["Seu lucro", sinal((cent(v) - cent(custo()) * qtd()) / 100)]);
          if (cli && pg === "parcelas" && v) lines.push(["Parcelas", n + "x de " + brl(v / n)], ["1º pagamento", fmtDate(M.venc())]);
          if (cli && pg === "total" && v) lines.push(["Fica devendo", brl(v)], ["Combinado para", fmtDate(M.venc())]);
          $("#fv-sum", sh).innerHTML = lines.map(([a, b]) => '<div class="ln"><span>' + esc(a) + "</span><b>" + esc(b) + "</b></div>").join("");
        }
        M = modoMount(sh, "fv", "total", () => upd());
        auto(); pedeCusto(); upd();
        $("#fv-prod", sh).onchange = () => { auto(); pedeCusto(); upd(); };
        $("#fv-custo", sh).oninput = upd;
        $("#fv-qtd", sh).oninput = () => { auto(); upd(); };
        $("#fv-valor", sh).oninput = () => { tocado = true; upd(); };
        $("#fv-cli", sh).onchange = () => { upd(); if ($("#fv-cli", sh).value === "__nova") $("#fv-nova", sh).focus(); };
        $("#fv-ok", sh).onclick = () => {
          $("#fv-err", sh).hidden = true;
          const p = prod(); if (!p) return;
          const pid = $("#fv-prod", sh).value, q = qtd(), have = Number(p.qtd) || 0;
          if (q > have) return showErr(sh, "#fv-err", "Você só tem " + have + " no estoque.");
          const valor = parseMoney($("#fv-valor", sh).value);
          let cid = $("#fv-cli", sh).value, cnome = "";
          if (cid === "__nova" && !$("#fv-nova", sh).value.trim()) return showErr(sh, "#fv-err", "Escreva o nome da cliente.");
          const pg = M.modo;
          if (cid && pg !== "vista" && !valor) return showErr(sh, "#fv-err", "Coloque o valor da venda.");
          const resto = have - q, custoUn = custo(), compraId = cid ? uid() : "";
          put("produtos", pid, Object.assign({}, p, { qtd: resto, custo: custoUn }));
          if (cid) {
            let c;
            if (cid === "__nova") { cid = uid(); c = { nome: $("#fv-nova", sh).value.trim(), codigo: String(proxCodigo()), telefone: "", compras: [] }; }
            else c = JSON.parse(JSON.stringify(S.clientes[cid]));
            cnome = c.nome; c.compras = c.compras || [];
            const vista = pg === "vista";
            c.compras.push({ id: compraId, data: today(), descricao: (q > 1 ? q + "x " : "") + p.nome, valor, modo: vista ? "vista" : pg, parcelas: dividir(valor, vista ? 1 : M.n(), vista ? today() : M.venc(), vista) });
            put("clientes", cid, c);
          }
          put("vendas", uid(), { data: today(), produtoId: pid, produtoNome: p.nome, marca: p.marca || "", qtd: q, valor, custoUn, clienteId: cid || "", clienteNome: cnome, compraId });
          closeSheet();
          toast(resto <= 0 ? "Venda anotada. Acabou o " + p.nome + "!" : resto <= minimo(p) ? "Venda anotada. Atenção: só resta " + resto + "!" : "Venda anotada. Restam " + resto + ".");
        };
      });
  }
  // Forma de cobrar: "total" (um valor só, vai abatendo) ou "parcelas"
  const modoHTML = (px, modo, nDef, extra) => '<div class="seg" role="group" id="' + px + '-modo">' + (extra || "") +
    '<button type="button" data-modo="total" aria-pressed="' + (modo === "total") + '">Deve o total</button><button type="button" data-modo="parcelas" aria-pressed="' + (modo === "parcelas") + '">Em parcelas</button></div>' +
    '<div class="row" id="' + px + '-parc"><label class="field" id="' + px + '-nf">Parcelas' + parcSel(px + "-n", nDef) + '</label><label class="field"><span id="' + px + '-vl">1º pagamento</span><input type="date" id="' + px + '-venc" value="' + addMonths(today(), 1) + '"></label></div>' +
    '<p class="modo-hint" id="' + px + '-hint"></p>';
  function modoMount(sh, px, modo, onChange) {
    const st = { modo };
    const draw = () => {
      sh.querySelectorAll("#" + px + "-modo [data-modo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.modo === st.modo));
      const tot = st.modo === "total";
      const nf = $("#" + px + "-nf", sh); if (nf) nf.hidden = tot;
      const vl = $("#" + px + "-vl", sh); if (vl) vl.textContent = tot ? "Combinado para" : "1º pagamento";
      const h = $("#" + px + "-hint", sh); if (h) h.textContent = tot ? "Fica um valor só. Cada vez que ela pagar alguma coisa, use \"Registrar pagamento\" e o app vai abatendo." : "O app divide em parcelas mensais. Se ela pagar um valor diferente, use \"Registrar pagamento\".";
      onChange && onChange();
    };
    sh.querySelectorAll("#" + px + "-modo [data-modo]").forEach(b => b.onclick = () => { st.modo = b.dataset.modo; draw(); });
    $("#" + px + "-n", sh).onchange = () => onChange && onChange(); $("#" + px + "-venc", sh).onchange = () => onChange && onChange();
    draw();
    return { get modo() { return st.modo; }, set modo(v) { st.modo = v; draw(); }, n: () => st.modo === "total" ? 1 : (parseInt($("#" + px + "-n", sh).value, 10) || 1), venc: () => $("#" + px + "-venc", sh).value || addMonths(today(), 1), draw };
  }
  function dividir(valor, n, primeiro, pago) {
    const cents = Math.round(valor * 100), base = Math.floor(cents / n), resto = cents - base * n, out = [];
    for (let i = 0; i < n; i++) out.push({ valor: (base + (i < resto ? 1 : 0)) / 100, vence: addMonths(primeiro, i), pago: !!pago, pagoEm: pago ? today() : "" });
    return out;
  }

  function fCliente(id) {
    const c = id ? S.clientes[id] : null;
    openSheet(c ? "Editar cliente" : "Nova cliente",
      '<div class="row"><label class="field" style="flex:0 0 108px">Nº cadastro<input type="text" inputmode="numeric" id="fc-cod" value="' + esc(c ? c.codigo || "" : String(proxCodigo())) + '"></label>' +
      '<label class="field">Nome<input type="text" id="fc-nome" value="' + esc(c ? c.nome : "") + '" placeholder="Ex: Maria da padaria"></label></div>' +
      '<div class="field">Foto da cliente<div class="photo"><div class="ph round" id="fc-ph"></div><div class="ph-acts"><label class="btn btn-soft" for="fc-cam">' + I.camera + 'Tirar foto</label><input type="file" id="fc-cam" accept="image/*" capture="user" hidden><label class="btn btn-ghost" for="fc-gal">' + I.image + 'Escolher da galeria</label><input type="file" id="fc-gal" accept="image/*" hidden><button type="button" class="btn btn-line" id="fc-rm" hidden>' + I.trash + "Tirar a foto</button></div></div></div>" +
      '<label class="field">Telefone<span class="hint">Se quiser anotar.</span><input type="tel" id="fc-tel" value="' + esc(c ? c.telefone : "") + '" placeholder="(00) 00000-0000"></label>' +
      (() => { const [am, ad] = (c && c.aniversario ? c.aniversario : "-").split("-");
        return '<div class="field">Aniversário<span class="hint">O app avisa na semana do aniversário.</span><div class="row"><select id="fc-ad" aria-label="Dia"><option value="">Dia</option>' + Array.from({ length: 31 }, (_, i) => { const v = pad(i + 1); return '<option value="' + v + '"' + (v === ad ? " selected" : "") + ">" + (i + 1) + "</option>"; }).join("") +
          '</select><select id="fc-am" aria-label="Mês"><option value="">Mês</option>' + MESES_LONGO.map((n, i) => { const v = pad(i + 1); return '<option value="' + v + '"' + (v === am ? " selected" : "") + ">" + n.charAt(0).toUpperCase() + n.slice(1) + "</option>"; }).join("") + "</select></div></div>"; })() +
      (!c ? '<div class="alt"><b>Ela já está te devendo?</b><p>Coloque o valor que está em aberto hoje. O app divide nas parcelas e já entra no total a receber.</p>' +
        '<label class="field">Valor em aberto<input type="text" inputmode="decimal" id="fc-aberto" placeholder="R$ 0,00"></label>' +
        modoHTML("fc", "total", 2) + '<div class="summary" id="fc-sum" hidden></div></div>' : "") +
      '<p class="err" id="fc-err" hidden></p><button class="btn btn-primary btn-block" id="fc-ok">' + I.check + "Salvar cliente</button>" +
      (c ? '<div id="fc-del"><button class="btn btn-line btn-block">' + I.trash + "Apagar cliente</button></div>" : ""),
      sh => {
        let fotoC = c && c.foto ? c.foto : "";
        const drawF = () => { $("#fc-ph", sh).innerHTML = fotoC ? '<img alt="" src="' + esc(fotoC) + '">' : I.people; $("#fc-rm", sh).hidden = !fotoC; };
        $("#fc-cam", sh).onchange = $("#fc-gal", sh).onchange = async (e) => {
          const f = e.target.files && e.target.files[0]; if (!f) return;
          try { fotoC = await redimensionar(f, 320); drawF(); } catch (er) { showErr(sh, "#fc-err", "Não consegui abrir essa foto. Tente outra."); }
          e.target.value = "";
        };
        $("#fc-rm", sh).onclick = () => { fotoC = ""; drawF(); };
        drawF();
        if (!c) {
          $("#fc-nome", sh).focus();
          let MC;
          const upd = () => { if (!MC) return; const v = parseMoney($("#fc-aberto", sh).value), n = MC.n(), el = $("#fc-sum", sh);
            el.hidden = !v; if (v) el.innerHTML = '<div class="ln"><span>Fica</span><b>' + esc(MC.modo === "total" ? brl(v) + " (vai abatendo)" : n + "x de " + brl(v / n)) + '</b></div><div class="ln"><span>' + (MC.modo === "total" ? "Combinado para" : "Primeira em") + "</span><b>" + esc(fmtDate(MC.venc())) + "</b></div>"; };
          MC = modoMount(sh, "fc", "total", upd); sh._mc = MC;
          $("#fc-aberto", sh).oninput = upd;
        }
        $("#fc-ok", sh).onclick = () => {
          const nome = $("#fc-nome", sh).value.trim(); if (!nome) return showErr(sh, "#fc-err", "Escreva o nome da cliente.");
          const cod = $("#fc-cod", sh).value.trim();
          const ad = $("#fc-ad", sh).value, am = $("#fc-am", sh).value;
          if ((ad && !am) || (!ad && am)) return showErr(sh, "#fc-err", "Escolha o dia e o mês do aniversário.");
          if (ad && am && +ad > new Date(2024, +am, 0).getDate()) return showErr(sh, "#fc-err", "Esse dia não existe nesse mês.");
          if (cod && Object.entries(S.clientes).some(([k, x]) => k !== id && String(x.codigo || "") === cod)) return showErr(sh, "#fc-err", "Já tem uma cliente com o Nº " + cod + ".");
          const nid = id || uid();
          const novo = Object.assign({ compras: [] }, c || {}, { nome, codigo: $("#fc-cod", sh).value.trim() || String(proxCodigo()), telefone: $("#fc-tel", sh).value.trim(), aniversario: ad && am ? am + "-" + ad : "", foto: fotoC });
          const aberto = !c ? parseMoney($("#fc-aberto", sh).value) : 0;
          if (aberto) novo.compras = (novo.compras || []).concat([{ id: uid(), data: today(), descricao: "Valor em aberto anterior", valor: aberto, modo: sh._mc.modo, parcelas: dividir(aberto, sh._mc.n(), sh._mc.venc(), false) }]);
          put("clientes", nid, novo);
          toast("Cliente salva"); verCliente(nid);
        };
        if (c) $("#fc-del button", sh).onclick = () => askConfirm($("#fc-del", sh), "Apagar " + c.nome + " e todas as compras dela?", "Apagar", () => { del("clientes", id); closeSheet(); toast("Cliente apagada"); });
      });
  }

  function verCliente(id) {
    const c = S.clientes[id]; if (!c) return closeSheet();
    let b = (c.codigo ? '<p class="cod-line">Cadastro <b class="num">Nº ' + esc(c.codigo) + "</b></p>" : "") + '<div class="total-card"><div><div class="lbl">Falta receber</div><div class="v num">' + brl(devido(c)) + "</div></div>" + avatarC(c, true) + "</div>";
    if (c.aniversario) { const d = diasAniv(c.aniversario), w = linkParabens(c);
      b += '<div class="bday-line' + (d === 0 ? " today" : "") + '">' + I.cake + "<span>Aniversário em <b>" + fmtAniv(c.aniversario) + "</b>" + (d === 0 ? " · é hoje!" : d <= 7 ? " · " + (d === 1 ? "amanhã" : "em " + d + " dias") : "") + "</span>" +
        (w && d <= 7 ? '<a class="btn btn-green" href="' + esc(w) + '" target="_blank" rel="noopener">' + I.whats + "Parabéns</a>" : "") + "</div>"; }
    b += blocoNivel(Object.assign({ id }, c));
    { const ind = inadDoCliente(id); if (ind) b += '<button class="inad-aviso" data-act="editar-inad" data-id="' + esc(ind.id) + '">' + I.alert + "<span><b>Está na lista de inadimplência</b><span>Deve " + brl(saldoInad(ind)) + (ind.desde ? " desde " + fmtDate(ind.desde) : "") + "</span></span>" + I.chev + "</button>"; }
    if (c.telefone) b += '<p style="color:var(--ink-2);font-weight:600">' + I.phone.replace("<svg", '<svg style="width:18px;height:18px;vertical-align:-3px;margin-right:6px"') + '<span style="user-select:all">' + esc(c.telefone) + "</span></p>";
    if (devido(c) > 0) b += '<button class="btn btn-green btn-block btn-pay" data-act="receber" data-id="' + esc(id) + '">' + I.cash + "Registrar pagamento</button>";
    b += '<div class="row"><button class="btn btn-primary" data-act="nova-compra" data-id="' + esc(id) + '">' + I.plus + 'Nova compra</button><button class="btn btn-ghost" data-act="editar-cliente" data-id="' + esc(id) + '">' + I.pencil + "Editar</button></div>";
    const pgs = (c.pagamentos || []).slice().reverse();
    if (pgs.length) {
      b += '<div class="buy pay-hist"><div class="hd"><b>Pagamentos recebidos</b><b class="num">' + brl(pgs.reduce((s, x) => s + (Number(x.valor) || 0), 0)) + "</b></div>" + pgs.slice(0, 12).map((x, k) =>
        '<div class="pay-row"><span class="pay-ico">' + I.check + '</span><span class="pay-tx"><b class="num">' + brl(x.valor) + '</b><span><button class="pay-dt" data-act="pg-data" data-id="' + esc(id) + '" data-pg="' + esc(x.id) + '" aria-label="Mudar o dia do pagamento">' + I.pencil + fmtDate(x.data) + "</button>" + (x.restante > 0 ? " · ficou faltando " + brl(x.restante) : " · ficou em dia") + "</span></span>" +
        (k === 0 && x.antes ? '<button class="btn btn-line btn-sm" data-act="desfazer-pg" data-id="' + esc(id) + '">Desfazer</button>' : "") + "</div>").join("") + "</div>";
    }
    const compras = (c.compras || []).slice().reverse();
    if (!compras.length) b += '<div class="empty"><p>Nenhuma compra anotada ainda.</p></div>';
    compras.forEach(cp => {
      const ab = (cp.parcelas || []).filter(p => !p.pago).length;
      b += '<div class="buy"><div class="hd"><div style="min-width:0"><b>' + esc(cp.descricao || "Compra") + '</b><div class="when">Lançado em ' + fmtDate(cp.data) + '</div></div><div style="text-align:right;flex:none"><b class="num">' + brl(cp.valor) + "</b><div>" + (ab ? '<span class="chip amber">' + ab + " em aberto</span>" : '<span class="chip green">Quitada</span>') + "</div></div></div>";
      (cp.parcelas || []).forEach((pa, i) => {
        const d = daysUntil(pa.vence), inteiras = cp.parcelas.filter(x => !x.parcial), n = inteiras.length, pos = inteiras.indexOf(pa);
        b += '<div class="parc' + (pa.pago ? " paid" : "") + '"><div class="l"><div class="t"><b class="num">' + (pa.parcial ? "Parte paga · " : cp.modo === "total" && !pa.pago ? "Falta pagar · " : n > 1 ? (pos + 1) + "ª de " + n + " · " : "") + brl(pa.valor) + "</b><span>" + (pa.pago ? (pa.parcial ? "Pago uma parte em " : "Paga em ") + fmtDate(pa.pagoEm) : (d < 0 ? "Atrasada desde " : cp.modo === "total" ? "Combinado para " : "Vence ") + fmtDate(pa.vence)) + "</span></div>" +
          (pa.pago ? '<span class="chip green">Paga</span>' : '<span class="chip ' + (d < 0 ? "red" : d <= 5 ? "amber" : "gray") + '">' + (d < 0 ? "Atrasada" : quando(d)) + "</span>") + "</div>" +
          (pa.parcial ? "" : pa.pago ? '<button class="btn btn-line" data-act="pagar" data-v="0" data-id="' + esc(id) + '" data-c="' + esc(cp.id) + '" data-i="' + i + '">Desfazer</button>'
                   : '<div class="row parc-acts"><button class="btn btn-green" data-act="pagar-tudo" data-id="' + esc(id) + '" data-c="' + esc(cp.id) + '" data-i="' + i + '">' + I.check + "Pagou tudo" + '</button><button class="btn btn-ghost" data-act="receber" data-id="' + esc(id) + '">' + I.cash + "Pagou parte</button></div>") + "</div>";
      });
      b += '<div><button class="btn btn-line btn-block" style="min-height:46px;font-size:.9rem" data-act="apagar-compra" data-id="' + esc(id) + '" data-c="' + esc(cp.id) + '">' + I.trash + "Apagar compra</button></div></div>";
    });
    const keep = $(".sheet") ? $(".sheet").scrollTop : 0;
    openSheet(c.nome, b);
    $(".sheet").scrollTop = keep;
  }
  // Campo de data com atalhos Hoje / Ontem / Anteontem
  const dataHTML = (idx, label, val) => '<div class="field">' + label + '<div class="quick-vals dt-chips" data-for="' + idx + '">' +
    [["Hoje", 0], ["Ontem", -1], ["Anteontem", -2]].map(([t, k]) => '<button type="button" class="btn btn-line btn-sm" data-dt="' + addDays(today(), k) + '">' + t + "</button>").join("") +
    '</div><input type="date" id="' + idx + '" value="' + (val || today()) + '" max="' + today() + '"></div>';
  function dataMount(sh, idx) {
    const inp = $("#" + idx, sh), bs = sh.querySelectorAll('.dt-chips[data-for="' + idx + '"] button');
    const draw = () => bs.forEach(b => b.setAttribute("aria-pressed", b.dataset.dt === inp.value));
    bs.forEach(b => b.onclick = () => { inp.value = b.dataset.dt; draw(); });
    inp.onchange = draw; draw();
  }
  function fPagoTudo(id, cpId, i) {
    const c = S.clientes[id]; const cp = c && (c.compras || []).find(x => x.id === cpId); if (!cp) return;
    const pa = cp.parcelas[i];
    openSheet("Ela pagou " + brl(pa.valor),
      '<p style="color:var(--ink-2)">' + esc(c.nome) + " · " + esc(cp.descricao || "Compra") + "</p>" + dataHTML("pt-data", "Dia em que ela pagou") +
      '<button class="btn btn-green btn-block" id="pt-ok">' + I.check + "Confirmar pagamento</button>",
      sh => { dataMount(sh, "pt-data"); $("#pt-ok", sh).onclick = () => pagar(id, cpId, i, true, $("#pt-data", sh).value || today()); });
  }
  function fMudarData(id, pgId) {
    const c = S.clientes[id]; const pg = c && (c.pagamentos || []).find(x => x.id === pgId); if (!pg) return;
    openSheet("Mudar o dia do pagamento",
      '<p style="color:var(--ink-2)">Pagamento de <b class="num">' + brl(pg.valor) + "</b> de " + esc(c.nome) + ".</p>" + dataHTML("md-data", "Dia em que ela pagou", pg.data) +
      '<button class="btn btn-primary btn-block" id="md-ok">' + I.check + "Salvar</button>",
      sh => { dataMount(sh, "md-data"); $("#md-ok", sh).onclick = () => {
        const d = $("#md-data", sh).value || today(), cc = JSON.parse(JSON.stringify(c));
        cc.pagamentos.forEach(x => { if (x.id === pgId) x.data = d; });
        (cc.compras || []).forEach(cp => (cp.parcelas || []).forEach(pa => { if (pa.pgId === pgId && pa.pago) pa.pagoEm = d; }));
        put("clientes", id, cc); toast("Dia do pagamento mudado"); verCliente(id);
      }; });
  }
  function pagar(id, cpId, i, v, data) {
    const c = JSON.parse(JSON.stringify(S.clientes[id])); const cp = (c.compras || []).find(x => x.id === cpId); if (!cp) return;
    const dia = data || today();
    const pa = cp.parcelas[i]; pa.pago = v; pa.pagoEm = v ? dia : "";
    semDesfazer(c);
    if (v) { pa.pgId = uid(); c.pagamentos = (c.pagamentos || []).concat([{ id: pa.pgId, data: dia, valor: Number(pa.valor) || 0, restante: devido(c) }]); }
    else if (pa.pgId) { c.pagamentos = (c.pagamentos || []).filter(x => x.id !== pa.pgId); delete pa.pgId; }
    put("clientes", id, c); verCliente(id);
    if (v) { const r = abertas(c); toast(r.length ? "Pagamento anotado. Faltam " + brl(devido(c)) : c.nome + " está em dia!"); }
  }
  const semDesfazer = (c) => (c.pagamentos || []).forEach(x => { delete x.antes; });
  const cent = (v) => Math.round((Number(v) || 0) * 100);
  function fReceber(id) {
    const c = S.clientes[id]; if (!c) return;
    const total = devido(c), prox = abertas(c)[0];
    openSheet("Registrar pagamento",
      '<div class="total-card"><div><div class="lbl">' + esc(c.nome) + ' deve</div><div class="v num">' + brl(total) + "</div></div>" + avatarC(c, true) + "</div>" +
      (prox ? '<p style="color:var(--ink-2)">Próxima parcela: <b class="num">' + brl(prox.parcela.valor) + "</b>, vence " + fmtDate(prox.parcela.vence) + ".</p>" : "") +
      '<label class="field">Quanto ela pagou<span class="hint">Pode ser qualquer valor, mesmo diferente da parcela.</span><input type="text" inputmode="decimal" id="fr-valor" placeholder="R$ 0,00"></label>' +
      '<div class="quick-vals">' + [prox ? prox.parcela.valor : 0, total].filter((v, k, a) => v > 0 && a.indexOf(v) === k).map(v => '<button type="button" class="btn btn-line btn-sm" data-v="' + v + '">' + (v === total ? "Tudo " : "Parcela ") + brl(v) + "</button>").join("") + "</div>" +
      dataHTML("fr-data", "Dia em que ela pagou") +
      '<label class="field" id="fr-resto-f" hidden>O restante fica para<span class="hint" id="fr-resto-h"></span><input type="date" id="fr-resto" value="' + (prox && prox.parcela.vence >= today() ? prox.parcela.vence : addDays(today(), 15)) + '"></label>' +
      '<div class="summary" id="fr-sum" hidden></div>' +
      '<p class="err" id="fr-err" hidden></p><button class="btn btn-green btn-block" id="fr-ok">' + I.check + "Salvar pagamento</button>",
      sh => {
        const inp = $("#fr-valor", sh); dataMount(sh, "fr-data");
        const upd = () => {
          const v = cent(parseMoney(inp.value)), sum = $("#fr-sum", sh);
          let r = v, parte = 0;
          abertas(c).some(x => { const pv = cent(x.parcela.valor); if (r >= pv) { r -= pv; return false; } parte = r > 0 ? pv - r : 0; return true; });
          $("#fr-resto-f", sh).hidden = !(v > 0 && parte > 0);
          if (parte) $("#fr-resto-h", sh).textContent = "Ficam faltando " + brl(parte / 100) + " desta parcela.";
          sum.hidden = !(v > 0);
          if (v > cent(total)) sum.innerHTML = '<div class="ln"><span>Esse valor é maior que a dívida</span><b class="num">' + brl(total) + "</b></div>";
          else if (v > 0) sum.innerHTML = '<div class="ln"><span>Depois deste pagamento, fica devendo</span><b class="num">' + brl((cent(total) - v) / 100) + "</b></div>";
        };
        inp.oninput = upd;
        sh.querySelectorAll(".quick-vals button").forEach(bt => bt.onclick = () => { inp.value = moneyInput(Number(bt.dataset.v)); upd(); });
        $("#fr-ok", sh).onclick = () => {
          let v = cent(parseMoney(inp.value));
          if (!v) return showErr(sh, "#fr-err", "Coloque quanto ela pagou.");
          if (v > cent(total)) return showErr(sh, "#fr-err", "Ela deve só " + brl(total) + ". Confira o valor.");
          const data = $("#fr-data", sh).value || today(), resto = $("#fr-resto", sh).value;
          const cc = JSON.parse(JSON.stringify(c)); semDesfazer(cc);
          const antes = JSON.parse(JSON.stringify(cc.compras || []));
          const pago = v, pgId = uid();
          abertas(cc).some(x => {
            const pa = x.parcela, pv = cent(pa.valor);
            if (v >= pv) { pa.pago = true; pa.pagoEm = data; pa.pgId = pgId; v -= pv; return v === 0; }
            const arr = x.compra.parcelas, k = arr.indexOf(pa);
            arr.splice(k, 1, { valor: v / 100, vence: pa.vence, pago: true, pagoEm: data, parcial: true, pgId }, { valor: (pv - v) / 100, vence: resto || pa.vence, pago: false, pagoEm: "" });
            v = 0; return true;
          });
          cc.pagamentos = (cc.pagamentos || []).concat([{ id: pgId, data, valor: pago / 100, restante: devido(cc), antes }]);
          put("clientes", id, cc);
          const falta = devido(cc);
          toast(falta > 0 ? "Pagamento anotado. Faltam " + brl(falta) : cc.nome + " está em dia!");
          verCliente(id);
        };
      });
  }
  function desfazerPg(id) {
    const c = JSON.parse(JSON.stringify(S.clientes[id])); const pg = (c.pagamentos || [])[c.pagamentos.length - 1];
    if (!pg || !pg.antes) return;
    c.compras = pg.antes; c.pagamentos.pop();
    put("clientes", id, c); toast("Pagamento desfeito"); verCliente(id);
  }
  function fCompra(id) {
    const c = S.clientes[id]; if (!c) return;
    openSheet("Compra ou valor em aberto",
      '<p style="color:var(--ink-2)">Para ' + esc(c.nome) + '. Isto não mexe no estoque; para tirar do estoque use "Vender".</p>' +
      '<label class="field">O que é<span class="hint">Uma compra nova ou o valor que ela já devia.</span><input type="text" id="fk-desc" placeholder="Ex: Valor em aberto anterior"></label>' +
      '<label class="field">Valor<input type="text" inputmode="decimal" id="fk-valor" placeholder="R$ 0,00"></label>' +
      '<span class="field-lbl">Como ela vai pagar?</span>' + modoHTML("fk", "total", 2) +
      '<p class="err" id="fk-err" hidden></p><button class="btn btn-primary btn-block" id="fk-ok">' + I.check + "Salvar compra</button>",
      sh => {
        const MK = modoMount(sh, "fk", "total");
        $("#fk-ok", sh).onclick = () => {
          const valor = parseMoney($("#fk-valor", sh).value); if (!valor) return showErr(sh, "#fk-err", "Coloque o valor da compra.");
          const cc = JSON.parse(JSON.stringify(c)); cc.compras = cc.compras || []; semDesfazer(cc);
          cc.compras.push({ id: uid(), data: today(), descricao: $("#fk-desc", sh).value.trim() || "Compra", valor, modo: MK.modo, parcelas: dividir(valor, MK.n(), MK.venc(), false) });
          put("clientes", id, cc); toast("Compra anotada"); verCliente(id);
        };
      });
  }

  function fCiclo(id, marca) {
    const c = id ? S.ciclos[id] : null; const m = c ? c.marca : (marca || MINHAS[0]);
    const ult = !c ? ciclos().filter(x => x.marca === m).pop() : null;
    const ini = c ? c.inicio : ult && ult.fim >= addDays(today(), -30) ? addDays(ult.fim, 1) : today();
    const fim = c ? c.fim : addDays(ini, 20);
    const sug = !c && ult && /\d+/.test(ult.nome || "") ? String(ult.nome).replace(/\d+/, n => +n + 1) : "";
    openSheet(c ? "Editar ciclo" : "Novo ciclo",
      '<label class="field">Marca' + marcaSel("fy-marca", m, true) + "</label>" +
      '<label class="field">Nome do ciclo<span class="hint">Como a marca chama. Ex: Ciclo 18</span><input type="text" id="fy-nome" value="' + esc(c ? c.nome : sug) + '" placeholder="Ciclo"></label>' +
      '<div class="row"><label class="field">Começa<input type="date" id="fy-ini" value="' + ini + '"></label><label class="field">Fecha<input type="date" id="fy-fim" value="' + fim + '"></label></div>' +
      '<p class="err" id="fy-err" hidden></p><button class="btn btn-primary btn-block" id="fy-ok">' + I.check + "Salvar ciclo</button>" +
      (c ? '<div id="fy-del"><button class="btn btn-line btn-block">' + I.trash + "Apagar ciclo</button></div>" : ""),
      sh => {
        $("#fy-ok", sh).onclick = () => {
          const i = $("#fy-ini", sh).value, f = $("#fy-fim", sh).value;
          if (!i || !f) return showErr(sh, "#fy-err", "Escolha as duas datas.");
          if (f < i) return showErr(sh, "#fy-err", "A data de fechar precisa ser depois do começo.");
          put("ciclos", id || uid(), { marca: $("#fy-marca", sh).value, nome: $("#fy-nome", sh).value.trim() || "Ciclo", inicio: i, fim: f, pedidoFeito: c ? !!c.pedidoFeito : false });
          closeSheet(); toast("Ciclo salvo");
        };
        if (c) $("#fy-del button", sh).onclick = () => askConfirm($("#fy-del", sh), "Apagar " + (c.nome || "este ciclo") + "?", "Apagar", () => { del("ciclos", id); closeSheet(); toast("Ciclo apagado"); });
      });
  }

  function fMenu() {
    openSheet("Menu",
      (user ? '<p style="color:var(--ink-2)">Entrou como <b style="color:var(--ink)"></b></p>' : "") +
      '<span class="field-lbl" id="m-tema-l">Aparência</span><div class="seg" role="group" aria-labelledby="m-tema-l" id="m-tema"><button type="button" data-t="claro" aria-pressed="' + !temaEscuro() + '">' + I.sun + 'Claro</button><button type="button" data-t="escuro" aria-pressed="' + temaEscuro() + '">' + I.moon + "Escuro</button></div>" +
      '<div class="cr" role="group" aria-label="Cor do app" id="m-cor">' + CORES.map(([k, t]) => '<button type="button" class="cr-' + k + '" data-c="' + k + '" aria-pressed="' + (corApp() === k) + '"><i>' + I.check + "</i>" + t + "</button>").join("") + "</div>" +
      '<button class="btn btn-primary btn-block" data-act="instalar">' + I.download + (ehCelular() ? "Instalar app no celular" : "Instalar app no computador") + "</button>" +
      '<button class="btn btn-ghost btn-block" data-act="go" data-tab="caixa">' + I.wallet + "Caixa do dia e fechamento</button>" +
      '<button class="btn btn-ghost btn-block" data-act="guias">' + ajuda.icone + "Como usar</button>" +
      '<button class="btn btn-ghost btn-block" data-act="go" data-tab="relatorios">' + I.chart + "Relatórios</button>" +
      '<button class="btn btn-ghost btn-block" data-act="ver-inad">' + I.alert + "Inadimplência</button>" +
      '<button class="btn btn-ghost btn-block" data-act="cfg-niveis">' + I.trophy + "Níveis das clientes</button>" +
      '<button class="btn btn-ghost btn-block" data-act="ler-foto">' + I.camera + "Preencher por foto</button>" +
      (user ? '<button class="btn btn-ghost btn-block" data-act="meu-nome">' + I.pencil + (NOME ? "Mudar meu nome" : "Colocar meu nome") + "</button>" : "") +
      (user ? '<button class="btn btn-ghost btn-block" id="m-senha">' + I.lock + "Mudar minha senha</button>" : "") +
      '<button class="btn btn-ghost btn-block" data-act="minhas-marcas">' + I.bag + "Marcas que eu vendo</button>" +
      '<button class="btn btn-ghost btn-block" id="m-backup">' + I.download + "Baixar cópia de segurança</button>" +
      (sb ? '<button class="btn btn-line btn-block" id="m-sair">' + I.logout + "Sair da conta</button>" : ""),
      sh => {
        if (user) $("p b", sh).textContent = user.email;
        const cbs = sh.querySelectorAll("#m-cor button");
        cbs.forEach(b => b.onclick = () => { mudarCor(b.dataset.c); cbs.forEach(x => x.setAttribute("aria-pressed", x === b)); });
        const bts = sh.querySelectorAll("#m-tema button");
        bts.forEach(b => b.onclick = () => { mudarTema(b.dataset.t === "escuro"); bts.forEach(x => x.setAttribute("aria-pressed", x === b)); });
        $("#m-backup", sh).onclick = () => {
          const blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
          const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "estoque-backup-" + today() + ".json"; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        };
        if (user) $("#m-senha", sh).onclick = fSenha;
        if (sb) $("#m-sair", sh).onclick = async () => { await sb.auth.signOut(); closeSheet(); };
      });
  }


  // Botões para marcar uma ou mais marcas (criar conta e ajustes)
  const escolhaMarcas = (sel) => '<div class="mk" role="group" aria-label="Marcas que você vende">' + PRINCIPAIS.map(m => '<label class="mk-i ' + m + '"><input type="checkbox" value="' + m + '"' + (sel.includes(m) ? " checked" : "") + '><span class="dot" style="background:' + COR[m] + '"></span><b>' + MARCAS[m] + '</b><span class="mk-c">' + I.check + "</span></label>").join("") + "</div>";
  const marcasMarcadas = (el) => limparMarcas([...el.querySelectorAll(".mk input:checked")].map(i => i.value));
  function fMarcas() {
    openSheet("Marcas que eu vendo",
      '<p style="color:var(--ink-2)">O app mostra só as marcas que você marcar: produtos, ciclos, sugestões e relatórios. Dá para mudar quando quiser.</p>' + escolhaMarcas(MINHAS) +
      '<p class="hint" id="mk-av" hidden></p><p class="err" id="mk-err" hidden></p><button class="btn btn-primary btn-block" id="mk-ok">' + I.check + "Salvar marcas</button>",
      sh => {
        const upd = () => {
          const sel = marcasMarcadas(sh), fora = PRINCIPAIS.filter(m => !sel.includes(m)).map(m => [m, todosProdutos().filter(p => p.marca === m).length]).filter(x => x[1]);
          const av = $("#mk-av", sh); av.hidden = !fora.length;
          av.textContent = fora.length ? "Nada é apagado: " + juntar(fora.map(([m, n]) => n + (n === 1 ? " produto " : " produtos ") + DA[m])) + (fora.length === 1 && fora[0][1] === 1 ? " fica guardado e volta" : " ficam guardados e voltam") + " quando você marcar de novo." : "";
        };
        sh.querySelectorAll(".mk input").forEach(i => i.onchange = upd); upd();
        $("#mk-ok", sh).onclick = async () => {
          const marcas = marcasMarcadas(sh), btn = $("#mk-ok", sh);
          if (!marcas.length) return showErr(sh, "#mk-err", "Marque pelo menos uma marca.");
          if (user) {
            btn.disabled = true;
            let r; try { r = await sb.auth.updateUser({ data: { marcas } }); } catch (e) { r = { error: e }; }
            btn.disabled = false;
            if (r.error) return showErr(sh, "#mk-err", "Não deu para salvar. Confira a internet e tente de novo.");
            user = r.data.user; lerNome(user);
          } else { writeJSON("estoque-jacque:demo:marcas", marcas); lerMarcas(null); }
          if (PRINCIPAIS.includes(filtro) && !MINHAS.includes(filtro)) filtro = "todas";
          if (!MINHAS.includes(anoMarca)) anoMarca = "todas";
          closeSheet(); render(); toast("Marcas salvas");
        };
      });
  }
  function fNome() {
    openSheet("Seu nome",
      '<label class="field">Como podemos te chamar?<span class="hint">Aparece no início do app e nas mensagens para as clientes.</span><input type="text" id="fn-nome" maxlength="30" autocomplete="given-name" value="' + esc(NOME) + '"></label>' +
      '<p class="err" id="fn-err" hidden></p><button class="btn btn-primary btn-block" id="fn-ok">' + I.check + "Salvar nome</button>",
      sh => {
        const btn = $("#fn-ok", sh);
        btn.onclick = async () => {
          const nome = $("#fn-nome", sh).value.trim();
          if (!nome) return showErr(sh, "#fn-err", "Escreva o seu nome.");
          btn.disabled = true;
          let r; try { r = await sb.auth.updateUser({ data: { nome } }); } catch (e) { r = { error: e }; }
          btn.disabled = false;
          if (r.error) return showErr(sh, "#fn-err", "Não deu para salvar. Confira a internet e tente de novo.");
          user = r.data.user; lerNome(user); closeSheet(); render(); toast("Nome salvo");
        };
      });
  }

  /* ================= senha ================= */
  const camposSenha = () => '<label class="field">Senha nova<input type="password" id="sn-nova" autocomplete="new-password" placeholder="Pelo menos 6 letras ou números"></label>' +
    '<label class="field">Repita a senha nova<input type="password" id="sn-rep" autocomplete="new-password" placeholder="Digite de novo"></label>' +
    '<label class="sn-ver"><input type="checkbox" id="sn-ver">Mostrar o que estou digitando</label>';
  const ligarVer = (el) => { $("#sn-ver", el).onchange = e => el.querySelectorAll("#sn-atual, #sn-nova, #sn-rep").forEach(i => i.type = e.target.checked ? "text" : "password"); };
  const conferirSenha = (el) => { const n = $("#sn-nova", el).value; return n.length < 6 ? "A senha nova precisa ter pelo menos 6 letras ou números." : n !== $("#sn-rep", el).value ? "As duas senhas novas estão diferentes. Digite de novo." : ""; };
  function erroSenha(e) {
    const t = (e.code || "") + " " + (e.message || "");
    return /same_password|different from the old/i.test(t) ? "Essa já é a sua senha. Escolha uma diferente."
      : /not_authorized|not authorized|sending .*email/i.test(t) ? "O app não conseguiu enviar o e-mail. Avise quem cuida do app."
      : /rate_limit|rate limit|security purposes/i.test(t) || e.status === 429 ? "Muitos pedidos seguidos. Espere um pouco e tente de novo."
      : /weak_password|at least|should contain/i.test(t) ? "Essa senha é fácil de descobrir. Use uma maior, com letras e números."
      : /validate_failed|invalid format|email_address_invalid/i.test(t) ? "Confira se o e-mail está escrito certo."
      : /session/i.test(t) ? "O tempo para trocar a senha acabou. Peça um link novo."
      : "Não deu certo. Confira a internet e tente de novo.";
  }
  async function chamarAuth(f) { try { return await f(); } catch (e) { return { error: e }; } }
  const pedirLink = (email) => chamarAuth(() => sb.auth.resetPasswordForEmail(email, { redirectTo: SITE }));
  function fSenha() {
    openSheet("Mudar senha",
      '<form id="sn-f" class="sn-f" novalidate><input type="email" autocomplete="username" value="' + esc(user.email) + '" hidden>' +
      '<label class="field">Senha atual<input type="password" id="sn-atual" autocomplete="current-password" placeholder="A senha que você usa hoje"></label>' + camposSenha() +
      '<p class="err" id="sn-err" role="alert" hidden></p><button class="btn btn-primary btn-block" type="submit">' + I.check + "Salvar senha nova</button>" +
      '<button class="btn btn-ghost btn-block" type="button" id="sn-esq">Esqueci a senha atual</button></form><p class="sn-ok" id="sn-ok" role="status" hidden></p>',
      sh => {
        ligarVer(sh);
        const btn = $("#sn-f [type=submit]", sh), esq = $("#sn-esq", sh);
        const ocupado = (v) => { btn.disabled = esq.disabled = v; };
        $("#sn-f", sh).onsubmit = async (e) => {
          e.preventDefault(); $("#sn-err", sh).hidden = true;
          const atual = $("#sn-atual", sh).value, nova = $("#sn-nova", sh).value;
          if (!atual) return showErr(sh, "#sn-err", "Digite a sua senha atual.");
          const m = conferirSenha(sh); if (m) return showErr(sh, "#sn-err", m);
          ocupado(true);
          // Confere a senha atual: um celular emprestado e aberto não basta para trocar a senha.
          let r = await chamarAuth(() => sb.auth.signInWithPassword({ email: user.email, password: atual }));
          if (r.error) { ocupado(false); return showErr(sh, "#sn-err", /invalid.*(login|credentials)/i.test((r.error.code || "") + " " + r.error.message) ? "A senha atual não está certa." : erroSenha(r.error)); }
          r = await chamarAuth(() => sb.auth.updateUser({ password: nova }));
          ocupado(false);
          if (r.error) return showErr(sh, "#sn-err", erroSenha(r.error));
          if (sh.isConnected) closeSheet();
          toast("Senha trocada");
        };
        esq.onclick = async () => {
          $("#sn-err", sh).hidden = true; ocupado(true);
          const r = await pedirLink(user.email); ocupado(false);
          if (r.error) return showErr(sh, "#sn-err", erroSenha(r.error));
          $("#sn-f", sh).hidden = true; const ok = $("#sn-ok", sh); ok.hidden = false;
          ok.textContent = "Enviamos um link para " + user.email + ". Abra o e-mail, toque no link e crie a senha nova. Se não achar, olhe no spam.";
        };
      });
  }

  /* ================= instalar ================= */
  let promptInstalar = null;
  const instalado = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const ehCelular = () => ehIOS() || /android|mobile/i.test(navigator.userAgent);
  const SITE = location.origin + location.pathname.replace(/index\.html$/, "");
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstalar = e; render(); const b = $("#l-inst"); if (b) b.hidden = false; });
  window.addEventListener("appinstalled", () => { promptInstalar = null; toast("App instalado! Procure o ícone Estoque."); closeSheet(); render(); });
  async function instalar() {
    if (promptInstalar) {
      const p = promptInstalar; promptInstalar = null;
      try { await p.prompt(); const r = await p.userChoice; if (r && r.outcome === "accepted") { closeSheet(); render(); return; } } catch (e) {}
      render();
    }
    fInstalar();
  }
  function baixarAtalho() {
    const txt = "[InternetShortcut]\r\nURL=" + SITE + "\r\nIconIndex=0\r\nIconFile=" + SITE + "icons/icon.ico\r\n";
    const blob = new Blob([txt], { type: "application/octet-stream" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = APP + ".url"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("Atalho baixado. Arraste da pasta Downloads para a área de trabalho.");
  }
  function fInstalar() {
    let passos;
    if (ehIOS()) passos = ["Abra este site no <b>Safari</b>.", "Toque no botão de <b>compartilhar</b> (o quadrado com a seta para cima).", "Role e toque em <b>Adicionar à Tela de Início</b>.", "Toque em <b>Adicionar</b>. O ícone aparece com os outros apps."];
    else if (ehCelular()) passos = ["Abra este site no <b>Chrome</b>.", "Toque nos três pontinhos <b>⋮</b> no canto de cima.", "Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.", "Confirme. O ícone aparece junto com os outros apps."];
    else passos = ["Abra este site no <b>Chrome</b> ou no <b>Edge</b>.", "Na barra de endereço, lá em cima à direita, clique no ícone de <b>instalar</b> (um monitor com uma setinha).", "Se não aparecer, clique nos três pontinhos <b>⋮</b> e procure <b>Instalar Estoque</b> (no Chrome fica em <b>Transmitir, salvar e compartilhar</b>).", "Clique em <b>Instalar</b>. O app ganha ícone na área de trabalho e no menu Iniciar."];
    openSheet("Instalar o app",
      '<p style="color:var(--ink-2)">Assim o Estoque abre direto por um ícone, como qualquer outro aplicativo.</p>' +
      (promptInstalar ? '<button class="btn btn-primary btn-block" id="fi-go">' + I.download + "Instalar agora</button>" : "") +
      '<div class="steps">' + passos.map((t, i) => '<div class="step"><span class="n">' + (i + 1) + "</span><p>" + t + "</p></div>").join("") + "</div>" +
      (!ehCelular() ? '<div class="alt"><b>Prefere um atalho simples?</b><p>Baixe um ícone que abre o site no navegador. Depois é só arrastar para a área de trabalho.</p><button class="btn btn-ghost btn-block" id="fi-url">' + I.download + "Baixar atalho para a área de trabalho</button></div>" : "") +
      '<div class="alt"><b>Endereço do site</b><p style="user-select:all;overflow-wrap:anywhere">' + esc(SITE) + '</p><button class="btn btn-line btn-block" id="fi-copy">Copiar endereço</button></div>',
      sh => {
        const go = $("#fi-go", sh); if (go) go.onclick = instalar;
        const u = $("#fi-url", sh); if (u) u.onclick = baixarAtalho;
        $("#fi-copy", sh).onclick = async () => { try { await navigator.clipboard.writeText(SITE); toast("Endereço copiado"); } catch (e) { toast("Segure o dedo no endereço para copiar"); } };
      });
  }
  function cardInstalar() {
    if (instalado()) return "";
    return '<div class="install"><div class="ic"><img src="icons/icon-192.png" alt=""></div><div class="tx"><b>Instale o app</b><span>' + (ehCelular() ? "Tenha um ícone na tela do celular." : "Tenha um ícone na área de trabalho.") + '</span></div><button class="btn btn-primary" data-act="instalar">Instalar</button></div>';
  }

  /* ================= events ================= */
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b || b.tagName === "INPUT") return;
    const a = b.dataset.act, id = b.dataset.id;
    if (ajuda.acao(a, b)) return;
    switch (a) {
      case "fechar": closeSheet(); break;
      case "menu": fMenu(); break;
      case "meu-nome": fNome(); break;
      case "minhas-marcas": fMarcas(); break;
      case "ler-foto": fLerFoto(); break;
      case "novo-boleto": fBoleto(null); break;
      case "ver-boleto": fBoleto(id); break;
      case "pagar-boleto": fPagarBoleto(id); break;
      case "bol-filtro": bolFiltro = b.dataset.k; render(); break;
      case "copiar-boleto": { const v = S.vendas[id]; const ok = () => toast("Código copiado. Cole no app do banco.");
        if (navigator.clipboard && v) navigator.clipboard.writeText(v.codigo.replace(/\s/g, "")).then(ok, () => toast("Não deu para copiar")); break; }
      case "cal-mes": calOff += +b.dataset.k; calDia = 0; render(); break;
      case "cal-dia": calDia = +b.dataset.d === calDia ? 0 : +b.dataset.d; render(); break;
      case "instalar": instalar(); break;
      case "go": closeSheet(); tab = b.dataset.tab; busca = ""; if (b.dataset.low) filtro = "acabando"; writeJSON("estoque-jacque:tab", tab); render(); window.scrollTo(0, 0); break;
      case "vender": fVenda(id); break;
      case "novo-produto": fProduto(); break;
      case "lista": fLista(); break;
      case "precos": fPrecos(produtos().filter(faltaPreco).map(p => p.id)); break;
      case "editar-produto": fProduto(id); break;
      case "mais": case "menos": {
        const p = S.produtos[id]; if (!p) break;
        const q = Math.max(0, (Number(p.qtd) || 0) + (a === "mais" ? 1 : -1));
        put("produtos", id, Object.assign({}, p, { qtd: q }));
        if (a === "menos" && q <= minimo(p)) toast(q <= 0 ? "Acabou o " + p.nome : "Atenção: só resta " + q + " de " + p.nome);
        break;
      }
      case "qual-marca": fQualMarca(); break;
      case "filtro": filtro = b.dataset.k; render(); break;
      case "novo-cliente": fCliente(); break;
      case "editar-cliente": fCliente(id); break;
      case "ver-cliente": verCliente(id); break;
      case "nova-compra": fCompra(id); break;
      case "receber": fReceber(id); break;
      case "pagar-tudo": fPagoTudo(id, b.dataset.c, +b.dataset.i); break;
      case "pg-data": fMudarData(id, b.dataset.pg); break;
      case "desfazer-pg": desfazerPg(id); break;
      case "pagar": pagar(id, b.dataset.c, +b.dataset.i, b.dataset.v === "1"); break;
      case "apagar-compra": askConfirm(b.parentElement, "Apagar esta compra e as parcelas dela?", "Apagar", () => {
        const c = JSON.parse(JSON.stringify(S.clientes[id])); c.compras = (c.compras || []).filter(x => x.id !== b.dataset.c); semDesfazer(c);
        put("clientes", id, c); verCliente(id); toast("Compra apagada");
      }, () => verCliente(id)); break;
      case "novo-ciclo": fCiclo(null, b.dataset.marca); break;
      case "periodo": periodo = b.dataset.k; vendasTodas = false; render(); break;
      case "vendas-todas": vendasTodas = !vendasTodas; render(); break;
      case "ver-venda": fVendaLucro(id); break;
      case "custos": fCustos(); break;
      case "rel-aba": relAba = b.dataset.k; render(); break;
      case "rel-meses": relMeses = +b.dataset.k; render(); break;
      case "ano-marca": anoMarca = b.dataset.k; render(); break;
      case "hist-ano": fHistorico(+b.dataset.k); break;
      case "novo-gasto": fGasto({}); break;
      case "editar-gasto": fGasto(Object.assign({ id }, S.vendas[id])); break;
      case "editar-ciclo": fCiclo(id); break;
      case "nova-entrada": fEntrada(null, b.dataset.d); break;
      case "editar-entrada": fEntrada(id); break;
      case "cx-mes": caixaMes = mesAdd(caixaMes, +b.dataset.k); caixaDia = ""; render(); break;
      case "cx-ir": caixaMes = b.dataset.k; caixaDia = ""; render(); window.scrollTo(0, 0); break;
      case "cx-dia": caixaDia = caixaDia === b.dataset.d ? "" : b.dataset.d; render(); break;
      case "cx-csv": baixarCsv(caixaMes); break;
      case "fechar-mes": fFecharMes(caixaMes); break;
      case "cli-aba": cliAba = b.dataset.k; busca = ""; render(); break;
      case "ver-inad": closeSheet(); tab = "clientes"; cliAba = "inad"; writeJSON("estoque-jacque:tab", tab); render(); window.scrollTo(0, 0); break;
      case "nv-filtro": nivelFiltro = nivelFiltro === b.dataset.k ? "" : b.dataset.k; render(); break;
      case "cfg-niveis": fNiveis(); break;
      case "nivel-cliente": fNivelCliente(id); break;
      case "nv-aceitar": { const c = S.clientes[id]; if (!c) break; const calc = nivelCalc(Object.assign({ id }, c, { nivelFixo: "" }), cfgNiveis()); aplicarNivel(id, calc.id); toast(String(c.nome).split(" ")[0] + " agora é " + calc.nome); if (b.dataset.volta) verCliente(id); break; }
      case "nv-ignorar": { const c = S.clientes[id]; if (!c) break; const calc = nivelCalc(Object.assign({ id }, c, { nivelFixo: "" }), cfgNiveis()); put("clientes", id, Object.assign({}, c, { nivelIgnorado: calc.id })); toast("Deixei como está"); break; }
      case "nv-sug-todas": sugTodas = true; render(); break;
      case "nv-aceitar-todas": askConfirm($("#nv-all"), "Aplicar todas as sugestões de nível?", "Aplicar", () => { const cf = cfgNiveis(); let n = 0; clientes().forEach(c => { const x = nivel(c, cf); if (x.sug) { aplicarNivel(c.id, x.sug.id); n++; } }); toast(n + (n === 1 ? " nível mudado" : " níveis mudados")); }, () => render()); break;
      case "nova-inad": fInad(null); break;
      case "editar-inad": fInad(id); break;
      case "inad-do-app": { const c = S.clientes[id]; if (c) fInad(null, { clienteId: id, codigo: c.codigo || "", nome: c.nome, telefone: c.telefone || "", doApp: true }); break; }
      case "recebi-inad": fRecebiInad(id); break;
      case "quitar-inad": { const r = S.vendas[id]; if (r) { put("vendas", id, Object.assign({}, r, { quitado: true, quitadoEm: today() })); toast("Tirado da lista. Está em dia!"); } break; }
      case "inad-filtro": inadFiltro = b.dataset.k; render(); break;
    }
  });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset && t.dataset.act === "toggle-pedido") { const c = S.ciclos[t.dataset.id]; if (c) { put("ciclos", t.dataset.id, Object.assign({}, c, { pedidoFeito: t.checked })); if (t.checked) fGasto({ marca: c.marca, descricao: "Pedido " + (MARCAS[c.marca] || "") + " · " + (c.nome || "Ciclo") }); } }
  });
  document.addEventListener("input", e => { if (e.target.id === "busca" || e.target.id === "buscaCli") { busca = e.target.value; render(); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#sheetWrap")) closeSheet(); });

  /* ================= ajuda (guias.js) ================= */
  function irPara(t) { tab = t; busca = ""; writeJSON("estoque-jacque:tab", tab); render(); window.scrollTo(0, 0); }
  const ajuda = window.criarGuias({
    I, S, esc, norm, openSheet, closeSheet, toast, render, irPara, chave: cacheKey, nome: () => NOME,
    lerConta: () => user && user.user_metadata && user.user_metadata.guia,
    salvarConta: (v) => { if (sb && user) sb.auth.updateUser({ data: { guia: v } }).catch(() => {}); },
    // Vai para a tela do guia e aciona o mesmo botão que a pessoa usaria
    ir: (d) => { closeSheet(); if (d.tab === "clientes") cliAba = "todas"; if (d.tab) irPara(d.tab); if (d.act !== "go") { const b = document.createElement("button"); b.dataset.act = d.act; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); } }
  });

  /* ================= login ================= */
  const telaLogin = (titulo, texto, form) => '<div class="login-in"><div class="logo">' + I.lock + "</div><div><h1>" + titulo + '</h1><p class="lead">' + texto + "</p></div>" + form + "</div>";
  function showEsqueci(email, aviso) {
    $("#shell").hidden = true; const L = $("#login"); L.hidden = false;
    L.innerHTML = telaLogin("Esqueci minha senha", "Escreva o e-mail da sua conta. Enviamos um link para você criar uma senha nova.",
      '<form id="ef" novalidate><label class="field">E-mail<input type="email" id="l-email" autocomplete="email" inputmode="email" placeholder="seu@email.com"></label>' +
      '<p class="err" id="l-err" role="alert" hidden></p><p class="sn-ok" id="l-ok" role="status" hidden></p><button class="btn btn-primary btn-block" type="submit">Enviar link</button>' +
      '<button type="button" class="switch" id="l-volta">Voltar para entrar</button></form>');
    const campo = $("#l-email"), btn = $("#ef [type=submit]"); campo.value = email || "";
    if (aviso) showErr(L, "#l-err", aviso);
    $("#l-volta").onclick = () => showLogin("entrar", campo.value.trim());
    $("#ef").onsubmit = async (e) => {
      e.preventDefault(); $("#l-err").hidden = $("#l-ok").hidden = true;
      const para = campo.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(para)) return showErr(L, "#l-err", "Confira se o e-mail está escrito certo.");
      btn.disabled = true; btn.textContent = "Aguarde…";
      const r = await pedirLink(para);
      if (!btn.isConnected) return;
      btn.disabled = false; btn.textContent = r.error ? "Enviar link" : "Enviar de novo";
      if (r.error) return showErr(L, "#l-err", erroSenha(r.error));
      // Não diz se o e-mail tem conta, para ninguém descobrir quem usa o app.
      const ok = $("#l-ok"); ok.hidden = false; ok.textContent = "Pronto! Se " + para + " tiver conta, o link chega em alguns minutos. Se não achar, olhe no spam.";
    };
  }
  function fimRecuperar() { recuperando = false; try { sessionStorage.removeItem(RECUP); } catch (e) {} }
  function showNovaSenha(u) {
    $("#shell").hidden = true; const L = $("#login"); L.hidden = false;
    L.innerHTML = telaLogin("Crie sua senha nova", 'Conta de <b id="l-de"></b>',
      '<form id="nf" novalidate><input type="email" autocomplete="username" value="' + esc(u.email) + '" hidden>' + camposSenha() +
      '<p class="err" id="l-err" role="alert" hidden></p><button class="btn btn-primary btn-block" type="submit">Salvar e entrar</button>' +
      '<button type="button" class="switch" id="l-volta">Cancelar</button></form>');
    $("#l-de").textContent = u.email; ligarVer(L);
    $("#l-volta").onclick = async () => { await chamarAuth(() => sb.auth.signOut({ scope: "local" })); fimRecuperar(); showLogin("entrar", u.email); };
    $("#nf").onsubmit = async (e) => {
      e.preventDefault(); $("#l-err").hidden = true;
      const m = conferirSenha(L); if (m) return showErr(L, "#l-err", m);
      const btn = $("#nf [type=submit]"); btn.disabled = true; btn.textContent = "Aguarde…";
      const r = await chamarAuth(() => sb.auth.updateUser({ password: $("#sn-nova").value }));
      btn.disabled = false; btn.textContent = "Salvar e entrar";
      if (r.error) return showErr(L, "#l-err", erroSenha(r.error));
      fimRecuperar(); toast("Senha nova salva"); enter(r.data.user);
    };
  }
  function showLogin(modo, email) {
    $("#shell").hidden = true; const L = $("#login"); L.hidden = false;
    const criar = modo === "criar";
    L.innerHTML = '<div class="login-in"><div class="logo">' + I.box + "</div><div><h1>" + esc(APP) + '</h1><p class="lead">Produtos, clientes e ciclos da Natura, do Boticário e da Avon, no seu celular.</p></div>' +
      '<form id="lf" novalidate>' + (criar ? '<label class="field">Seu nome<input type="text" id="l-nome" maxlength="30" autocomplete="given-name" placeholder="Ex: Maria"></label><div class="field">Quais marcas você vende?<span class="hint">Marque uma ou mais. Dá para mudar depois.</span>' + escolhaMarcas([]) + "</div>" : "") + '<label class="field">E-mail<input type="email" id="l-email" autocomplete="email" inputmode="email" placeholder="seu@email.com"></label>' +
      '<label class="field">Senha<input type="password" id="l-senha" autocomplete="' + (criar ? "new-password" : "current-password") + '" placeholder="' + (criar ? "Pelo menos 6 letras ou números" : "Sua senha") + '"></label>' +
      '<p class="err" id="l-err" hidden></p><button class="btn btn-primary btn-block" type="submit">' + (criar ? "Criar minha conta" : "Entrar") + "</button>" +
      (criar ? "" : '<button type="button" class="switch" id="l-esq">Esqueci minha senha</button>') +
      '<button type="button" class="switch" id="l-sw">' + (criar ? "Já tenho conta. Entrar" : "Primeira vez? Criar conta") + "</button></form>" +
      '<p class="note">Você só precisa entrar uma vez. O aparelho lembra.</p></div>';
    if (email) $("#l-email").value = email;
    $("#l-sw").onclick = () => showLogin(criar ? "entrar" : "criar", $("#l-email").value.trim());
    if (!criar) $("#l-esq").onclick = () => showEsqueci($("#l-email").value.trim());
    $("#lf").onsubmit = async (e) => {
      e.preventDefault();
      const email = $("#l-email").value.trim(), senha = $("#l-senha").value, err = $("#l-err"); err.hidden = true;
      if (!email || !senha) { err.textContent = "Preencha o e-mail e a senha."; err.hidden = false; return; }
      const nome = criar ? $("#l-nome").value.trim() : "";
      if (criar && !nome) { err.textContent = "Escreva o seu nome."; err.hidden = false; return; }
      const marcas = criar ? marcasMarcadas(L) : [];
      if (criar && !marcas.length) { err.textContent = "Marque pelo menos uma marca."; err.hidden = false; return; }
      const btn = $("#lf button[type=submit]"); btn.disabled = true; btn.textContent = "Aguarde…";
      const r = criar ? await sb.auth.signUp({ email, password: senha, options: { data: { nome, marcas }, emailRedirectTo: location.origin + location.pathname } }) : await sb.auth.signInWithPassword({ email, password: senha });
      btn.disabled = false; btn.textContent = criar ? "Criar minha conta" : "Entrar";
      if (r.error) {
        const m = r.error.message || "";
        err.textContent = /invalid login/i.test(m) ? "E-mail ou senha errados. Confira e tente de novo." : /already registered/i.test(m) ? "Esse e-mail já tem conta. Toque em Entrar." : /password/i.test(m) ? "A senha precisa ter pelo menos 6 letras ou números." : /confirm/i.test(m) ? "Falta confirmar o e-mail. Abra o e-mail que chegou e toque no link." : "Não deu certo. Confira a internet e tente de novo.";
        err.hidden = false; return;
      }
      if (criar && !r.data.session) { err.textContent = "Conta criada! Abra o e-mail que enviamos e toque no link para confirmar. Depois volte aqui e entre."; err.style.color = "var(--green)"; err.hidden = false; }
    };
  }

  async function enter(u) {
    user = u; lerNome(u); $("#login").hidden = true; $("#shell").hidden = false;
    loadCache(); render();
    let carregou = false;
    try { await flush(); await fetchAll(); setOnline(true); carregou = true; } catch (e) { setOnline(false); }
    garantirCodigos(); render();
    // Pega o nome mais novo, caso tenha sido trocado em outro aparelho.
    try { const { data } = await sb.auth.getUser(); if (data.user && user && data.user.id === user.id) { user = data.user; lerNome(user); render(); } } catch (e) {}
    // Só depois de carregar tudo dá para saber se a conta é nova
    if (carregou && user && user.id === u.id) ajuda.aoEntrar();
  }

  async function boot() {
    if (!sb) { lerMarcas(null); $("#shell").hidden = false; loadCache(); garantirCodigos(); render(); ajuda.aoEntrar(); return; }
    const { data } = await sb.auth.getSession();
    if (linkVencido) history.replaceState(null, "", location.pathname + location.search);
    if (recuperando && data.session) showNovaSenha(data.session.user);
    else if (data.session) { fimRecuperar(); enter(data.session.user); }
    else if (linkVencido || recuperando) { fimRecuperar(); showEsqueci("", "Esse link venceu ou já foi usado. Peça um novo aqui."); }
    else showLogin("entrar");
    sb.auth.onAuthStateChange((ev, session) => {
      if (recuperando) return; // só entra depois de criar a senha nova
      if (session && (!user || user.id !== session.user.id)) enter(session.user);
      if (!session && user) { user = null; NOME = ""; ajuda.fechar(); COLS.forEach(k => S[k] = {}); showLogin("entrar"); }
    });
  }
  spriteNiveis(); pintarBarra();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  boot();
})();
