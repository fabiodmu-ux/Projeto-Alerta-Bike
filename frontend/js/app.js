/* Alerta Bike — camada de apresentação (JS ES6+, sem frameworks).
   Segurança (XSS): todo texto vindo da API entra no DOM por textContent; nunca como HTML. */
(() => {
  "use strict";

  // ---------- Utilidades de DOM ----------
  const SVGNS = "http://www.w3.org/2000/svg";
  const $ = (sel, root = document) => root.querySelector(sel);

  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false) continue;
      n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return n;
  }

  function icon(id, cls = "ico") {
    const s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("class", cls);
    s.setAttribute("aria-hidden", "true");
    const u = document.createElementNS(SVGNS, "use");
    u.setAttribute("href", "#" + id);
    s.append(u);
    return s;
  }

  const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); return n; };

  // ---------- Sessão ----------
  const session = {
    token: null, nome: null,
    load() {
      try { this.token = sessionStorage.getItem("ab_token"); this.nome = sessionStorage.getItem("ab_nome"); } catch (_) { /* sem storage */ }
    },
    save(token, nome) {
      this.token = token; this.nome = nome;
      try { sessionStorage.setItem("ab_token", token); sessionStorage.setItem("ab_nome", nome); } catch (_) { /* ok */ }
    },
    end() {
      this.token = this.nome = null;
      try { sessionStorage.removeItem("ab_token"); sessionStorage.removeItem("ab_nome"); } catch (_) { /* ok */ }
    },
  };
  session.load();

  // ---------- API ----------
  class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

  // Hospedagem estática (GitHub Pages) não tem backend: chama a API no Render.
  // No Netlify, o netlify.toml faz proxy de /api para o Render (mesma origem).
  // Servido pelo próprio FastAPI/localhost, usa caminho relativo.
  const API_BASE = location.hostname.endsWith(".github.io")
    ? "https://alerta-bike-api.onrender.com" : "";
  const urlFoto = (u) => (u && u.startsWith("/") ? API_BASE + u : u);

  async function api(path, { method = "GET", json, form, auth = false } = {}) {
    const headers = {};
    let body;
    if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
    if (form) body = form;
    if (auth) headers["Authorization"] = "Bearer " + session.token;
    let resp;
    try { resp = await fetch(API_BASE + path, { method, headers, body }); }
    catch (_) { throw new ApiError("Sem conexão. Verifique sua internet e tente novamente.", 0); }
    let data = null;
    try { data = await resp.json(); } catch (_) { /* sem corpo */ }
    if (!resp.ok) {
      if (resp.status === 401 && auth) {
        session.end();
        go("#/login");
        throw new ApiError("Sessão expirada. Entre novamente.", 401);
      }
      let msg = data && data.detail;
      if (Array.isArray(msg)) msg = msg[0] && msg[0].msg;
      throw new ApiError(typeof msg === "string" ? msg : "Não foi possível concluir. Tente novamente.", resp.status);
    }
    return data;
  }

  // ---------- Formatação ----------
  const TZ = "America/Sao_Paulo";
  function dataHora(iso) {
    const d = new Date(iso);
    const data = d.toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
    const hora = d.toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
    return `${data} às ${hora}`;
  }
  const normalizarChassi = (v) => (v || "").replace(/\s+/g, "").toUpperCase();
  const CHASSI_OK = /^[A-Z0-9]{4,30}$/;
  const MSG_CHASSI = "Chassi inválido: informe apenas letras e números sem espaços";

  const CORES = { preta: "#1f2937", preto: "#1f2937", azul: "#2563eb", vermelha: "#dc2626", vermelho: "#dc2626",
    verde: "#16a34a", amarela: "#ca8a04", amarelo: "#ca8a04", branca: "#64748b", branco: "#64748b",
    cinza: "#64748b", prata: "#64748b", laranja: "#ea580c", rosa: "#db2777", roxa: "#7c3aed", roxo: "#7c3aed" };
  function corDaBike(cor) {
    const c = (cor || "").toLowerCase();
    for (const k of Object.keys(CORES)) if (c.includes(k)) return CORES[k];
    return "#475569";
  }

  function miniatura(bike) {
    const box = el("div", { class: "bike-thumb" });
    if (bike.foto_url) {
      box.append(el("img", { src: urlFoto(bike.foto_url), alt: `Foto da bicicleta ${bike.marca} ${bike.modelo}`, loading: "lazy" }));
    } else {
      const s = icon("i-bike", "");
      s.style.color = corDaBike(bike.cor);   // CSSOM: permitido pelo CSP
      s.setAttribute("role", "img");
      s.setAttribute("aria-label", `Bicicleta ${bike.cor || ""}`.trim());
      s.removeAttribute("aria-hidden");
      box.append(s);
    }
    return box;
  }

  function pill(ativo) {
    return ativo
      ? el("span", { class: "pill pill-alert" }, icon("i-alert"), "ALERTA ATIVO")
      : el("span", { class: "pill pill-ok" }, icon("i-shield"), "REGULAR");
  }

  // ---------- Feedback ----------
  let toastTimer;
  function toast(msg, erro = false) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.toggle("err", erro);
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3800);
  }
  function mostrarErro(form, msg) {
    const p = $(".error", form);
    if (!p) return toast(msg, true);
    p.textContent = msg || "";
    p.hidden = !msg;
  }
  async function comEspera(btn, fn) {
    btn.disabled = true;
    try { return await fn(); } finally { btn.disabled = false; }
  }

  // ---------- Diálogo (bottom sheet acessível) ----------
  function sheet({ titulo, intro, orientacao, campos = [], confirmar, perigo = false, cancelar = "Cancelar", geolocalizacao = false }) {
    return new Promise((resolve) => {
      const dlg = $("#dlg");
      const form = clear($("#dlg-form"));
      dlg.setAttribute("aria-labelledby", "dlg-title");
      form.append(el("h2", { id: "dlg-title", text: titulo }));
      if (intro) form.append(el("p", { class: "muted", text: intro }));
      if (orientacao) form.append(orientacao);
      campos.forEach((c) => {
        form.append(el("label", { for: "dlg-" + c.id }, c.rotulo, c.opcional ? el("span", { class: "opt" }, " (opcional)") : null));
        form.append(c.longo
          ? el("textarea", { id: "dlg-" + c.id, rows: 2, maxlength: c.max || 300, placeholder: c.dica || "" })
          : el("input", { id: "dlg-" + c.id, type: "text", maxlength: c.max || 120, placeholder: c.dica || "", autocomplete: "off" }));
      });
      const erro = el("p", { class: "error", role: "alert", hidden: true });
      let coords = null;
      if (geolocalizacao) {
        const estado = el("p", { class: "hint", role: "status", "aria-live": "polite", text: "Opcional: anexe sua localização atual ao alerta. Ela fica visível só para você." });
        const btnGeo = el("button", { class: "btn btn-outline", type: "button" }, icon("i-pin"), "Usar minha localização");
        btnGeo.addEventListener("click", () => {
          if (!navigator.geolocation) { estado.textContent = "Seu navegador não oferece localização. Informe o bairro manualmente."; return; }
          estado.textContent = "Obtendo localização…";
          navigator.geolocation.getCurrentPosition(
            (p) => { coords = { latitude: +p.coords.latitude.toFixed(5), longitude: +p.coords.longitude.toFixed(5) }; estado.textContent = "Localização anexada ao alerta."; },
            () => { coords = null; estado.textContent = "Não foi possível obter a localização. Permita o acesso ou informe o bairro manualmente."; },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
        });
        form.append(btnGeo, estado);
      }
      form.append(erro);
      if (confirmar) form.append(el("button", { class: "btn " + (perigo ? "btn-danger" : "btn-primary"), type: "submit" }, confirmar));
      form.append(el("button", { class: "btn btn-outline", type: "button", onclick: () => dlg.close("cancel") }, cancelar));

      let resultado = null;
      form.onsubmit = (ev) => {
        ev.preventDefault();
        const valores = {};
        for (const c of campos) {
          const v = $("#dlg-" + c.id, form).value.trim();
          if (c.obrigatorio && v.length < (c.min || 1)) {
            erro.textContent = `Preencha: ${c.rotulo}.`; erro.hidden = false; $("#dlg-" + c.id, form).focus(); return;
          }
          if (/[<>]/.test(v)) { erro.textContent = "Não use os caracteres < ou >."; erro.hidden = false; return; }
          valores[c.id] = v;
        }
        if (coords) Object.assign(valores, coords);
        resultado = valores;
        dlg.close("ok");
      };
      dlg.onclose = () => { dlg.onclose = null; resolve(dlg.returnValue === "ok" ? resultado : null); };
      dlg.returnValue = "cancel";
      dlg.showModal();
      const primeiro = $("input,textarea", form) || $("button", form);
      primeiro && primeiro.focus();
    });
  }

  // ---------- Roteamento por hash ----------
  const views = [...document.querySelectorAll(".view")];
  const nav = $("#bottom-nav");
  let proximaRota = null;

  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

  function exibir(nome, aba) {
    views.forEach((v) => { v.hidden = v.dataset.view !== nome; });
    nav.hidden = !aba;
    nav.querySelectorAll("a").forEach((a) => {
      if (a.dataset.tab === aba) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    const h = $(`[data-view="${nome}"] h1`);
    document.title = nome === "home" ? "Alerta Bike" : `${h ? h.textContent : "Alerta Bike"} — Alerta Bike`;
  }

  function exigirLogin() {
    if (session.token) return true;
    proximaRota = location.hash;
    go("#/login");
    return false;
  }

  function route() {
    const hash = location.hash || "#/";
    const [, rota = "", arg = ""] = hash.split("/");
    switch (rota) {
      case "": return telaHome();
      case "login": return telaLogin();
      case "area": return exigirLogin() && telaArea();
      case "cadastrar": return exigirLogin() && telaCadastrar();
      case "historico": return exigirLogin() && telaHistorico();
      case "consulta": return telaResultado(decodeURIComponent(arg));
      case "denuncia": return telaDenuncia();
      default: return go("#/");
    }
  }

  // ---------- Tela 1 ----------
  function telaHome() {
    exibir("home", null);
    $("#chassi-erro").hidden = true;
  }

  $("#form-consulta").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const chassi = normalizarChassi($("#chassi").value);
    const erro = $("#chassi-erro");
    if (!CHASSI_OK.test(chassi)) { erro.textContent = MSG_CHASSI; erro.hidden = false; $("#chassi").focus(); return; }
    erro.hidden = true;
    go("#/consulta/" + encodeURIComponent(chassi));
  });
  $("#btn-area").addEventListener("click", () => go(session.token ? "#/area" : "#/login"));
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-nav]");
    if (b) go(b.dataset.nav);
  });

  // ---------- Autenticação ----------
  function selecionarAba(entrar) {
    $("#tab-entrar").setAttribute("aria-selected", String(entrar));
    $("#tab-criar").setAttribute("aria-selected", String(!entrar));
    $("#tab-entrar").tabIndex = entrar ? 0 : -1;
    $("#tab-criar").tabIndex = entrar ? -1 : 0;
    $("#form-login").hidden = !entrar;
    $("#form-registro").hidden = entrar;
  }
  $("#tab-entrar").addEventListener("click", () => selecionarAba(true));
  $("#tab-criar").addEventListener("click", () => selecionarAba(false));

  function telaLogin() {
    if (session.token) return go("#/area");
    exibir("login", null);
    selecionarAba(true);
  }

  function aposAutenticar(data) {
    session.save(data.access_token, data.nome);
    const destino = proximaRota && proximaRota !== "#/login" ? proximaRota : "#/area";
    proximaRota = null;
    $("#form-login").reset(); $("#form-registro").reset();
    go(destino);
  }

  $("#form-login").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const email = $("#login-email").value.trim(), senha = $("#login-senha").value;
    if (!email || !senha) return mostrarErro(f, "Informe e-mail e senha.");
    mostrarErro(f, "");
    await comEspera($("button[type=submit]", f), async () => {
      try { aposAutenticar(await api("/api/auth/login", { method: "POST", json: { email, senha } })); }
      catch (e) { mostrarErro(f, e.status === 422 ? "Informe um e-mail válido." : e.message); }
    });
  });

  $("#form-registro").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const nome = $("#reg-nome").value.trim(), email = $("#reg-email").value.trim(), senha = $("#reg-senha").value;
    if (nome.length < 2) return mostrarErro(f, "Informe seu nome completo.");
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha))
      return mostrarErro(f, "A senha deve ter no mínimo 8 caracteres, combinando letras e números.");
    mostrarErro(f, "");
    await comEspera($("button[type=submit]", f), async () => {
      try { aposAutenticar(await api("/api/auth/registro", { method: "POST", json: { nome, email, senha } })); }
      catch (e) { mostrarErro(f, e.message); }
    });
  });

  // ---------- Tela 2: Minha Área ----------
  async function telaArea() {
    exibir("area", "area");
    const lista = clear($("#lista-bikes"));
    lista.append(el("p", { class: "loading", text: "Carregando suas bicicletas…" }));
    try {
      const bikes = await api("/api/me/bicicletas", { auth: true });
      clear(lista);
      if (!bikes.length) {
        lista.append(el("div", { class: "banner banner-neutral" }, icon("i-info"),
          el("span", { text: "Você ainda não cadastrou nenhuma bicicleta. Cadastre agora para poder acionar um alerta em caso de furto." })));
      }
      bikes.forEach((b) => lista.append(cartaoBike(b)));
    } catch (e) { clear(lista); if (e.status !== 401) lista.append(el("p", { class: "error", role: "alert", text: e.message })); }
  }

  function cartaoBike(b) {
    const ativo = b.status === "ALERTA_ATIVO";
    const extra = ativo && b.alerta_ativo
      ? el("p", { class: "bike-meta" }, `Desde ${dataHora(b.alerta_ativo.criado_em)} · ${b.alerta_ativo.total_avistamentos} avistamento(s)`)
      : el("p", { class: "bike-meta", text: `${b.marca} ${b.modelo} · ${b.cor}` });
    const acao = ativo
      ? el("button", { class: "btn btn-danger", type: "button", onclick: () => encerrarAlerta(b) }, icon("i-stop"), "Encerrar Alerta")
      : el("button", { class: "btn btn-primary", type: "button", onclick: () => acionarAlerta(b) }, icon("i-bell"), "Acionar Alerta");
    return el("article", { class: "bike-card", "aria-label": `Bicicleta ${b.numero_quadro}` },
      el("div", { class: "bike-row" }, miniatura(b),
        el("div", { class: "bike-info" }, el("span", { class: "chassi", text: `Chassi: ${b.numero_quadro}` }), pill(ativo), extra)),
      acao);
  }

  async function acionarAlerta(b) {
    const orientacaoBO = el("p", { class: "hint" },
      "Este alerta não substitui o Boletim de Ocorrência. Registre o BO pela ",
      el("a", {
        href: "https://delegaciavirtual.sc.gov.br/",
        target: "_blank",
        rel: "noopener noreferrer",
      }, "Delegacia Virtual de SC"),
      " ou em uma delegacia.");
    const v = await sheet({
      titulo: "Acionar alerta de furto",
      intro: "O alerta aparece na consulta pública na mesma hora e ajuda a comunidade a localizar sua bicicleta.",
      orientacao: orientacaoBO,
      geolocalizacao: true,
      campos: [
        { id: "bairro", rotulo: "Bairro da Ocorrência", obrigatorio: true, min: 2, max: 80, dica: "Ex.: Fazenda" },
        { id: "local_referencia", rotulo: "Local de Referência", opcional: true, max: 120, dica: "Ex.: em frente ao mercado" },
        { id: "relato_curto", rotulo: "Relato breve", opcional: true, longo: true, max: 300, dica: "O que aconteceu?" },
      ],
      confirmar: "Confirmar Alerta", perigo: true,
    });
    if (!v) return;
    try {
      await api(`/api/me/bicicletas/${b.id}/alerta`, { method: "POST", auth: true, json: {
        bairro: v.bairro, local_referencia: v.local_referencia || null, relato_curto: v.relato_curto || null,
        latitude: v.latitude ?? null, longitude: v.longitude ?? null } });
      toast("Alerta ativado. Ele já aparece na consulta pública.");
    } catch (e) { toast(e.message, true); }
    telaArea();
  }

  async function encerrarAlerta(b) {
    const v = await sheet({
      titulo: "Encerrar alerta?",
      intro: `Confirme que a bicicleta ${b.numero_quadro} foi recuperada ou que o alerta foi aberto por engano. O histórico é mantido.`,
      confirmar: "Encerrar Alerta", perigo: true,
    });
    if (!v) return;
    try { await api(`/api/me/bicicletas/${b.id}/alerta/encerrar`, { method: "POST", auth: true }); toast("Alerta encerrado."); }
    catch (e) { toast(e.message, true); }
    telaArea();
  }

  $("#btn-nova-bike").addEventListener("click", () => go("#/cadastrar"));
  $("#btn-conta").addEventListener("click", async () => {
    const v = await sheet({ titulo: `Olá, ${session.nome || "ciclista"}`, intro: "Você está na Área do Proprietário.", confirmar: "Sair da conta", cancelar: "Fechar" });
    if (v) { session.end(); toast("Você saiu da conta."); go("#/"); }
  });

  // ---------- Cadastro de bicicleta ----------
  function telaCadastrar() {
    exibir("cadastrar", "area");
    $("#form-bike").reset();
    $("#b-foto-nome").textContent = "Adicionar foto (opcional)";
    mostrarErro($("#form-bike"), "");
  }
  $("#b-foto").addEventListener("change", (ev) => {
    const f = ev.target.files[0];
    $("#b-foto-nome").textContent = f ? f.name : "Adicionar foto (opcional)";
  });
  $("#form-bike").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const chassi = normalizarChassi($("#b-chassi").value);
    if (!CHASSI_OK.test(chassi)) return mostrarErro(f, MSG_CHASSI);
    const dados = { numero_quadro: chassi, marca: $("#b-marca").value.trim(), modelo: $("#b-modelo").value.trim(),
      cor: $("#b-cor").value.trim(), detalhes_visuais: $("#b-detalhes").value.trim() || null };
    if (!dados.marca || !dados.modelo || !dados.cor) return mostrarErro(f, "Informe marca, modelo e cor.");
    const foto = $("#b-foto").files[0];
    if (foto && foto.size > 2 * 1024 * 1024) return mostrarErro(f, "A foto deve ter no máximo 2 MB.");
    mostrarErro(f, "");
    await comEspera($("button[type=submit]", f), async () => {
      try {
        const bike = await api("/api/me/bicicletas", { method: "POST", auth: true, json: dados });
        if (foto) {
          const fd = new FormData(); fd.append("foto", foto);
          try { await api(`/api/me/bicicletas/${bike.id}/foto`, { method: "POST", auth: true, form: fd }); }
          catch (e) { toast("Bicicleta salva, mas a foto não foi enviada: " + e.message, true); go("#/area"); return; }
        }
        toast("Bicicleta cadastrada com sucesso.");
        go("#/area");
      } catch (e) { if (e.status !== 401) mostrarErro(f, e.message); }
    });
  });

  // ---------- Tela 3: Resultado ----------
  async function telaResultado(bruto) {
    exibir("resultado", "area");
    const chassi = normalizarChassi(bruto);
    const alvo = clear($("#resultado"));
    if (!CHASSI_OK.test(chassi)) {
      alvo.append(el("p", { class: "error", role: "alert", text: MSG_CHASSI }), novaConsulta());
      return;
    }
    alvo.append(el("p", { class: "loading", text: "Consultando…" }));
    let bike;
    try { bike = await api(`/api/consulta/${encodeURIComponent(chassi)}`); }
    catch (e) {
      clear(alvo);
      if (e.status === 404) {
        alvo.append(
          el("div", { class: "result-head" }, el("div", { class: "bike-info" },
            el("span", { class: "chassi", text: `Chassi: ${chassi}` }),
            el("span", { class: "pill pill-neutral" }, icon("i-info"), "Sem registro"))),
          el("div", { class: "banner banner-neutral" }, icon("i-info"),
            el("span", { text: "Nenhum registro encontrado para este chassi no Alerta Bike. A ausência de registro não prova irregularidade: confira a nota fiscal ou o documento de compra." })),
          novaConsulta());
      } else {
        alvo.append(el("p", { class: "error", role: "alert", text: e.message }), novaConsulta());
      }
      return;
    }
    clear(alvo);
    const ativo = bike.status === "ALERTA_ATIVO";
    alvo.append(
      el("div", { class: "result-head" }, miniatura(bike),
        el("div", { class: "bike-info" }, el("span", { class: "chassi", text: `Chassi: ${bike.numero_quadro}` }), pill(ativo))),
      el("dl", { class: "facts card" },
        el("dt", { text: "Marca" }), el("dd", { text: bike.marca }),
        el("dt", { text: "Modelo" }), el("dd", { text: bike.modelo }),
        el("dt", { text: "Cor" }), el("dd", { text: bike.cor }),
        bike.detalhes_visuais ? el("dt", { text: "Detalhes" }) : null,
        bike.detalhes_visuais ? el("dd", { text: bike.detalhes_visuais }) : null),
      ativo
        ? el("div", { class: "banner banner-alert" }, icon("i-alert"),
            el("span", { text: `Esta bicicleta está com alerta ativo desde ${dataHora(bike.alerta_desde)}.` + (bike.alerta_bairro ? ` Bairro informado: ${bike.alerta_bairro}.` : "") }))
        : el("div", { class: "banner banner-ok" }, icon("i-shield"), el("span", { text: "Esta bicicleta não possui alertas ativos no momento." })),
      ...(ativo ? [formAvistamento(bike)] : []),
      novaConsulta());
  }

  const novaConsulta = () => el("button", { class: "btn btn-outline", type: "button", onclick: () => go("#/") }, icon("i-search"), "Nova Consulta");

  function formAvistamento(bike) {
    const nomeFoto = el("span", { text: "Adicionar foto (opcional)" });
    const arq = el("input", { id: "v-foto", class: "sr-only", type: "file", accept: "image/jpeg,image/png,image/webp" });
    arq.addEventListener("change", () => { nomeFoto.textContent = arq.files[0] ? arq.files[0].name : "Adicionar foto (opcional)"; });
    const erro = el("p", { class: "error", role: "alert", hidden: true });
    const envio = el("button", { class: "btn btn-yellow", type: "submit" }, icon("i-send"), "Enviar Avistamento");
    const form = el("form", { novalidate: true },
      el("p", { class: "muted", text: "Se você avistar esta bicicleta, informe aqui para ajudar na recuperação. O envio é anônimo." }),
      el("label", { for: "v-obs" }, "O que você viu?", el("span", { class: "opt" }, " (opcional)")),
      el("textarea", { id: "v-obs", rows: 2, maxlength: 300, placeholder: "Ex.: ciclista passando de bicicleta igual" }),
      el("label", { for: "v-local" }, "Local de Referência", el("span", { class: "opt" }, " (opcional)")),
      el("input", { id: "v-local", type: "text", maxlength: 120, placeholder: "Ex.: Praça Vidal Ramos", autocomplete: "off" }),
      el("label", { class: "file-btn", for: "v-foto" }, icon("i-camera"), nomeFoto), arq,
      erro, envio);
    const caixa = el("section", { class: "sight", "aria-labelledby": "sight-t" }, el("h2", { id: "sight-t", text: "Registrar Avistamento (Opcional)" }), form);

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const obs = $("#v-obs", form).value.trim(), local = $("#v-local", form).value.trim();
      if (/[<>]/.test(obs + local)) { erro.textContent = "Não use os caracteres < ou >."; erro.hidden = false; return; }
      if (arq.files[0] && arq.files[0].size > 2 * 1024 * 1024) { erro.textContent = "A foto deve ter no máximo 2 MB."; erro.hidden = false; return; }
      erro.hidden = true;
      const fd = new FormData();
      if (obs) fd.append("observacao", obs);
      if (local) fd.append("local_referencia", local);
      if (arq.files[0]) fd.append("foto", arq.files[0]);
      await comEspera(envio, async () => {
        try {
          const r = await api(`/api/consulta/${encodeURIComponent(bike.numero_quadro)}/avistamentos`, { method: "POST", form: fd });
          clear(caixa);
          caixa.append(el("div", { class: "banner banner-ok", role: "status" }, icon("i-check"),
            el("span", { text: `${r.mensagem}. Obrigado por ajudar a comunidade!` })));
        } catch (e) { erro.textContent = e.message; erro.hidden = false; }
      });
    });
    return caixa;
  }

  $("#btn-compartilhar").addEventListener("click", async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: "Alerta Bike — consulta de bicicleta", url });
      else { await navigator.clipboard.writeText(url); toast("Link da consulta copiado."); }
    } catch (_) { /* usuário cancelou */ }
  });

  // ---------- Histórico ----------
  async function telaHistorico() {
    exibir("historico", "historico");
    const lista = clear($("#lista-historico"));
    lista.append(el("p", { class: "loading", text: "Carregando histórico…" }));
    try {
      const itens = await api("/api/me/historico", { auth: true });
      clear(lista);
      if (!itens.length) {
        lista.append(el("div", { class: "banner banner-neutral" }, icon("i-info"), el("span", { text: "Nenhum alerta registrado ainda." })));
        return;
      }
      itens.forEach((i) => {
        const avs = i.avistamentos.length
          ? el("ul", {}, i.avistamentos.map((a) => el("li", {},
              `${dataHora(a.criado_em)}${a.local_referencia ? " · " + a.local_referencia : ""}${a.observacao ? " — " + a.observacao : ""}`,
              a.foto_url ? el("img", { src: urlFoto(a.foto_url), alt: "Foto enviada no avistamento", loading: "lazy" }) : null)))
          : el("p", { class: "bike-meta", text: "Nenhum avistamento recebido." });
        lista.append(el("article", { class: "hist" },
          el("span", { class: "chassi", text: `${i.marca} ${i.modelo} · ${i.numero_quadro}` }),
          i.ativo ? pill(true) : el("span", { class: "pill pill-neutral" }, icon("i-check"), "Encerrado"),
          el("p", { class: "bike-meta", text: `Aberto em ${dataHora(i.criado_em)} · Bairro ${i.bairro}` + (i.encerrado_em ? ` · Encerrado em ${dataHora(i.encerrado_em)}` : "") }),
          el("h3", { class: "bike-meta", text: `Avistamentos (${i.avistamentos.length})` }), avs));
      });
    } catch (e) { clear(lista); if (e.status !== 401) lista.append(el("p", { class: "error", role: "alert", text: e.message })); }
  }

  // ---------- Denúncia rápida sem conta ----------
  function telaDenuncia() {
    exibir("denuncia", null);
    const f = $("#form-denuncia");
    if (!f) return;
    f.reset();
    $("#d-foto-nome").textContent = "Adicionar foto (opcional)";
    mostrarErro(f, "");
  }
  const dFoto = $("#d-foto");
  if (dFoto) {
    dFoto.addEventListener("change", (ev) => {
      const arq = ev.target.files[0];
      $("#d-foto-nome").textContent = arq ? arq.name : "Adicionar foto (opcional)";
    });
  }
  const fDenuncia = $("#form-denuncia");
  if (fDenuncia) {
    fDenuncia.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const chassi = normalizarChassi($("#d-chassi").value);
      if (!CHASSI_OK.test(chassi)) return mostrarErro(fDenuncia, MSG_CHASSI);
      const tipo = $("#d-tipo").value;
      const bairro = $("#d-bairro").value.trim();
      if (bairro.length < 2) return mostrarErro(fDenuncia, "Informe o bairro da ocorrência.");
      const marca = $("#d-marca").value.trim();
      const modelo = $("#d-modelo").value.trim();
      const cor = $("#d-cor").value.trim();
      const detalhes = $("#d-detalhes").value.trim();
      const contato = $("#d-contato").value.trim();
      if (/[<>]/.test(bairro + marca + modelo + cor + detalhes + contato))
        return mostrarErro(fDenuncia, "Não use os caracteres < ou >.");
      const foto = dFoto && dFoto.files[0];
      if (foto && foto.size > 2 * 1024 * 1024) return mostrarErro(fDenuncia, "A foto deve ter no máximo 2 MB.");
      mostrarErro(fDenuncia, "");
      const fd = new FormData();
      fd.append("numero_quadro", chassi);
      fd.append("tipo", tipo);
      fd.append("bairro", bairro);
      if (marca) fd.append("marca", marca);
      if (modelo) fd.append("modelo", modelo);
      if (cor) fd.append("cor", cor);
      if (detalhes) fd.append("detalhes_visuais", detalhes);
      if (contato) fd.append("contato", contato);
      if (foto) fd.append("foto", foto);
      await comEspera($("button[type=submit]", fDenuncia), async () => {
        try {
          const r = await api("/api/denuncia", { method: "POST", form: fd });
          toast(r.mensagem || "Alerta registrado com sucesso.");
          go("#/consulta/" + encodeURIComponent(chassi));
        } catch (e) { mostrarErro(fDenuncia, e.message); }
      });
    });
  }

  window.addEventListener("hashchange", route);
  route();
})();
