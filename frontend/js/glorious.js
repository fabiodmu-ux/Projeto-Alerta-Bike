/*
 * Alerta Bike — funcionalidades portadas do protótipo "glorious"
 * (~/workspace/proactivity/projeto-alerta-bike/alerta-bike-glorious.html):
 * questionário de risco, certificado com QR Code e registro guiado
 * com textos prontos.
 *
 * Sem dependências externas. As funções puras de cálculo/texto/QR são
 * exportadas no fim do arquivo (guard `typeof module`) para teste em Node;
 * a parte de DOM só roda no navegador.
 */
(function () {
  'use strict';

  /* ================= utilidades puras ================= */

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Chassi/série normalizado: só letras e números, em maiúsculas.
  function normalizeChassi(s) {
    return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  /*
   * URL absoluta da consulta pública, derivada da URL atual da página:
   * troca "glorious.html" por "index.html" e usa a rota hash da main
   * (#/consulta/<chassi normalizado>).
   */
  function buildConsultaUrl(currentHref, chassi) {
    var norm = normalizeChassi(chassi);
    var hash = '#/consulta/' + encodeURIComponent(norm);
    try {
      var url = new URL(String(currentHref));
      if (/\/[^/]*$/.test(url.pathname) && !/\/$/.test(url.pathname)) {
        url.pathname = url.pathname.replace(/[^/]*$/, 'index.html');
      } else {
        url.pathname = url.pathname.replace(/\/?$/, '/') + 'index.html';
      }
      url.search = '';
      url.hash = hash;
      return url.toString();
    } catch (e) {
      return 'index.html' + hash;
    }
  }

  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]/g, '');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // '2026-12-26' -> '26/12/2026'; outros formatos passam como estão.
  function formatDateBR(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '').trim();
  }

  /* ================= questionário de risco =================
   * As 8 perguntas, pesos e dicas do protótipo glorious
   * (dica da pergunta 5 ajustada: não há mais "aba Garagem").
   * Cada opção é [rótulo, pontos]; `tip[i]` é a recomendação da opção i. */
  var QUIZ = [
    { q: 'Que trava você usa?', max: 3,
      o: [['Trava em U ou corrente grossa', 0], ['Cabo fino ou cadeado simples', 2], ['Não uso trava', 3]],
      tip: ['', 'Troque o cabo por uma trava em U ou corrente grossa. Cabos finos são cortados em segundos.', 'Nunca deixe a bike sem trava, nem por pouco tempo.'] },
    { q: 'Você prende o quadro e uma roda a algo fixo?', max: 2,
      o: [['Sempre', 0], ['Às vezes', 1], ['Nunca', 2]],
      tip: ['', 'Prenda sempre: quadro e uma roda a um poste ou grade firme.', 'Prenda sempre: quadro e uma roda a um poste ou grade firme.'] },
    { q: 'Onde você costuma deixá-la?', max: 2,
      o: [['Dentro de casa ou local fechado', 0], ['Bicicletário vigiado', 1], ['Na rua ou bicicletário aberto', 2]],
      tip: ['', '', 'Prefira locais com movimento, boa iluminação e câmeras. Evite lugares isolados.'] },
    { q: 'Quanto tempo ela fica parada na rua?', max: 3,
      o: [['Quase nunca fica', 0], ['Até 1 hora', 1], ['Várias horas', 2], ['A noite toda', 3]],
      tip: ['', '', 'Quanto mais tempo parada, maior o risco. Para períodos longos, procure local fechado.', 'Evite deixar a bike na rua à noite.'] },
    { q: 'Você tem fotos e o número de série guardados?', max: 2,
      o: [['Sim, os dois', 0], ['Só fotos', 1], ['Nenhum', 2]],
      tip: ['', 'Anote também o número de série (fica no quadro, geralmente embaixo, perto do pedal).', 'Tire fotos de todos os lados e anote o número de série. Guarde tudo junto do certificado com QR Code, aqui nesta página.'] },
    { q: 'Tem rastreador na bike?', max: 1,
      o: [['Sim', 0], ['Não', 1]],
      tip: ['', 'Um rastreador pequeno escondido no quadro ou no canote pode ajudar a localizar a bike.'] },
    { q: 'Quanto ela vale, aproximadamente?', max: 2,
      o: [['Até R$ 1.500', 0], ['De R$ 1.500 a R$ 5.000', 1], ['Mais de R$ 5.000', 2]],
      tip: ['', '', 'Bikes mais caras atraem mais atenção. Use trava reforçada e evite deixá-la sozinha.'] },
    { q: 'Ela tem seguro?', max: 1,
      o: [['Sim', 0], ['Não', 1]],
      tip: ['', 'Se a bike vale muito para você, pergunte a uma seguradora sobre cobertura para bicicletas.'] }
  ];

  /*
   * answers: array (ou objeto) com o índice da opção escolhida por pergunta.
   * Retorna score 0-10 (mesma fórmula do protótipo: round(soma/máx*10)),
   * nível baixo (<=3) / médio (<=6) / alto, e recomendações apenas dos
   * itens que pontuaram (pontos > 0) e têm dica.
   */
  function computeQuizScore(answers) {
    var sum = 0, max = 0, recommendations = [], answered = 0;
    QUIZ.forEach(function (item, qi) {
      max += item.max;
      var idx = answers ? answers[qi] : undefined;
      if (idx == null || idx === '' || !item.o[idx]) return;
      answered++;
      var points = item.o[idx][1];
      sum += points;
      if (points > 0 && item.tip[idx]) recommendations.push(item.tip[idx]);
    });
    var score = max ? Math.round((sum / max) * 10) : 0;
    var level = score <= 3 ? 'baixo' : score <= 6 ? 'médio' : 'alto';
    return {
      score: score,
      level: level,
      label: 'Risco ' + level,
      sum: sum,
      max: max,
      answered: answered,
      total: QUIZ.length,
      complete: answered === QUIZ.length,
      recommendations: recommendations
    };
  }

  /* ================= geradores de texto =================
   * Adaptados dos geradores do protótipo glorious (relato, posts,
   * câmeras e lojas), para o modelo de dados plano do fluxo guiado:
   * { tipo:'furto'|'roubo', data:'AAAA-MM-DD', hora:'HH:MM', cidade, uf,
   *   endereco, referencia, localTipo, marca, modelo, cor, chassi,
   *   detalhes, relato, cameras:'sim'|'nao'|'', testemunhas,
   *   contatoNome, contatoTel, contatoEmail, mostrarTelefone:bool }
   */
  function verb(d) { return d.tipo === 'roubo' ? 'roubada' : 'furtada'; }
  function noun(d) { return d.tipo === 'roubo' ? 'roubo' : 'furto'; }

  function bikeDesc(d) {
    var nome = [d.marca, d.modelo].filter(Boolean).join(' ');
    var s = nome ? 'bicicleta ' + nome : 'bicicleta';
    if (d.cor) s += ', cor ' + d.cor;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function localStr(d) {
    var a = [];
    if (d.endereco) a.push(d.endereco);
    if (d.referencia) a.push('perto de ' + d.referencia);
    var cu = [d.cidade, d.uf].filter(Boolean).join('/');
    if (cu) a.push(cu);
    return a.join(', ') || 'local não informado';
  }

  function contactLine(d) {
    return (d.mostrarTelefone && d.contatoTel)
      ? 'Contato: ' + d.contatoTel
      : 'Se souber de algo, me chame por mensagem privada.';
  }

  function tags(d) {
    var a = ['#AlertaBike', '#BikeFurtada', '#Ciclismo'];
    if (d.cidade) a.push('#' + slug(d.cidade));
    return a.join(' ');
  }

  function line(label, value) { return value ? label + ': ' + value + '\n' : ''; }

  function relatoBO(d) {
    var data = formatDateBR(d.data);
    var t = 'RELATO DE ' + noun(d).toUpperCase() + ' DE BICICLETA\n\n';
    t += 'RESUMO\n';
    t += (data ? 'No dia ' + data + (d.hora ? ', por volta das ' + d.hora : '') + ', uma' : 'Uma') +
      ' bicicleta (' + bikeDesc(d) + ') foi ' + verb(d) + ' em ' + localStr(d) + '.';
    if (d.localTipo) t += ' Local: ' + String(d.localTipo).toLowerCase() + '.';
    if (d.tipo === 'roubo') t += ' O fato ocorreu mediante ameaça, força ou violência contra a vítima.';
    t += '\n\n';
    if (d.relato) t += 'NARRATIVA DA VÍTIMA\n' + d.relato + '\n\n';
    var contato = line('Nome', d.contatoNome) + line('Telefone', d.contatoTel) + line('E-mail', d.contatoEmail);
    if (contato) t += 'DADOS DE QUEM COMUNICA\n' + contato + '\n';
    t += 'DESCRIÇÃO DA BICICLETA\n' +
      line('Marca', d.marca) + line('Modelo', d.modelo) + line('Cor', d.cor) +
      line('Chassi / número de série', d.chassi) +
      line('Características únicas', d.detalhes) + '\n';
    var outras = line('Testemunhas', d.testemunhas) +
      line('Câmeras no local', d.cameras === 'sim' ? 'sim' : d.cameras === 'nao' ? 'não que eu saiba' : '');
    if (outras) t += 'OUTRAS INFORMAÇÕES\n' + outras + '\n';
    t += 'Solicito o registro da ocorrência e as providências cabíveis.';
    return t.replace(/\n{3,}/g, '\n\n').trim();
  }

  function whatsappText(d) {
    var when = [formatDateBR(d.data), d.hora ? 'às ' + d.hora : ''].filter(Boolean).join(' ');
    return '🚨 *ALERTA DE BIKE ' + verb(d).toUpperCase() + '*\n\n' +
      '📍 ' + localStr(d) + '\n' +
      (when ? '🕒 ' + when + '\n' : '') +
      '🚲 *' + bikeDesc(d) + '*' +
      (d.chassi ? '\nChassi/série: ' + d.chassi : '') +
      (d.detalhes ? '\n' + String(d.detalhes).replace(/\n+/g, ' ') : '') +
      '\n\nViu algo? ' + contactLine(d) + '\nEncaminhe para seus grupos. 🙏';
  }

  function socialText(d) {
    var when = [formatDateBR(d.data), d.hora ? 'às ' + d.hora : ''].filter(Boolean).join(' ');
    return '🚨 ALERTA: BIKE ' + verb(d).toUpperCase() + '\n\n' +
      '📍 ' + localStr(d) + '\n' +
      (when ? '🕒 ' + when + '\n' : '') +
      '\n🚲 ' + bikeDesc(d) +
      (d.chassi ? '\n• Chassi/série: ' + d.chassi : '') +
      (d.detalhes ? '\n• ' + String(d.detalhes).replace(/\n+/g, ' ') : '') +
      '\n\nViu algo ou sabe de algo? ' + contactLine(d) +
      '\n🙏 Compartilhe: pode ajudar a bike a voltar para casa.\n\n' + tags(d);
  }

  function camerasText(d) {
    var janela = '';
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(d.hora || '').trim());
    if (m) {
      var base = Number(m[1]) * 60 + Number(m[2]);
      var fmt = function (min) {
        min = ((min % 1440) + 1440) % 1440;
        return pad2(Math.floor(min / 60)) + ':' + pad2(min % 60);
      };
      janela = ' entre ' + fmt(base - 30) + ' e ' + fmt(base + 60);
    }
    var data = formatDateBR(d.data);
    return 'Olá, tudo bem? Meu nome é ' + (d.contatoNome || '[seu nome]') + '.\n\n' +
      (data ? 'No dia ' + data + (d.hora ? ', por volta das ' + d.hora : '') + ', minha' : 'Minha') +
      ' bicicleta foi ' + verb(d) + ' em ' + localStr(d) + '.\n\n' +
      'Seu estabelecimento tem alguma câmera que pega a rua ou a calçada? Se tiver, peço por gentileza que guarde as imagens' + janela +
      ' daquele dia, porque muitos sistemas apagam as gravações em poucos dias.\n\n' +
      'Se preferir, a polícia pode pedir as imagens oficialmente. Posso passar aí para ver com você?\n\n' +
      'Muito obrigado(a) pela ajuda!';
  }

  function lojasText(d) {
    var data = formatDateBR(d.data);
    return 'Olá! Minha bicicleta foi ' + verb(d) + ' em ' + (d.cidade || 'nossa cidade') +
      (data ? ' no dia ' + data : '') + '.\n\n' +
      bikeDesc(d) +
      (d.chassi ? '\nChassi/número de série: ' + d.chassi : '') +
      (d.detalhes ? '\n' + String(d.detalhes).replace(/\n+/g, ' ') : '') +
      '\n\nSe alguém aparecer tentando vender, trocar ou consertar uma bike assim, vocês podem me avisar ou avisar a polícia? ' +
      contactLine(d) + '\n\nObrigado(a) pela ajuda!';
  }

  function whatsappLink(text) {
    return 'https://wa.me/?text=' + encodeURIComponent(text);
  }

  function nextSteps(d) {
    var steps = [];
    if (d.tipo === 'roubo') {
      steps.push('Cuide de você primeiro: se estiver ferido(a) ou em risco, ligue 190 ou 192; se estiver muito abalado(a), o CVV atende 24 h pelo 188.');
    }
    steps.push('Registrar o boletim de ocorrência (delegacia ou delegacia virtual do seu estado) usando o relato pronto — sem o B.O., polícia e seguradora não têm como agir.');
    steps.push('Registrar o alerta oficial no Alerta Bike (botão nesta página) para quem consultar o chassi ver o alerta antes de comprar.');
    steps.push('Descobrir quem tem câmera por perto (lojas, condomínios, bancos, portarias num raio de uns 200 m) e pedir para guardarem as imagens do horário.');
    steps.push('Avisar lojas de bike e ferros-velhos da região, com descrição e fotos.');
    steps.push('Postar em grupos de ciclistas e de bairro (WhatsApp, Instagram/Facebook) com foto e pedir para compartilharem.');
    steps.push('Procurar a bike à venda na internet (OLX, Facebook Marketplace, Mercado Livre, Instagram) por marca, modelo, cor e chassi — e repetir a busca todo dia.');
    steps.push('Se achar um anúncio suspeito, não vá sozinho(a) nem confronte o vendedor: guarde o link, tire prints e avise a polícia (190).');
    if (!d.chassi) {
      steps.push('Procurar o chassi/número de série na nota fiscal, no e-mail da loja, na caixa ou no manual, e atualizar o registro.');
    }
    steps.push('Acompanhar o B.O. a cada poucos dias e informar a delegacia se surgir testemunha, câmera ou anúncio suspeito.');
    steps.push('Renovar os avisos a cada 3 dias: posts antigos somem do alcance.');
    return steps;
  }

  // Todos os textos prontos do fluxo guiado, na ordem de exibição.
  function generateTexts(data) {
    var d = data || {};
    return [
      { id: 'bo', title: 'Relato para o B.O.', body: relatoBO(d) },
      { id: 'whatsapp', title: 'WhatsApp', body: whatsappText(d) },
      { id: 'social', title: 'Instagram / Facebook', body: socialText(d) },
      { id: 'cameras', title: 'Pedido de imagens de câmeras', body: camerasText(d) },
      { id: 'lojas', title: 'Aviso a lojas de bike e ferros-velhos', body: lojasText(d) }
    ];
  }

  /* ================= QR Code =================
   * Gerador de QR Code reaproveitado/adaptado do protótipo glorious do
   * Projeto-Alerta-Bike (alerta-bike-glorious.html): correção de erro M,
   * versões 1 a 6, modo byte (UTF-8). Retorna null se o texto não couber
   * (máx. 106 bytes na versão 6-M). Único ajuste: os bytes UTF-8 são
   * obtidos sem o `unescape` depreciado do original. */
  var QR_V = [null, { d: 16, e: 10, b: 1 }, { d: 28, e: 16, b: 1 }, { d: 44, e: 26, b: 1 },
    { d: 64, e: 18, b: 2 }, { d: 86, e: 24, b: 2 }, { d: 108, e: 16, b: 4 }];
  var QR_ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
  var QR_EXP = null, QR_LOG = null;

  function qrGf() {
    if (QR_EXP) return;
    QR_EXP = new Array(512); QR_LOG = new Array(256);
    var x = 1, i;
    for (i = 0; i < 255; i++) { QR_EXP[i] = x; QR_LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
    for (i = 255; i < 512; i++) QR_EXP[i] = QR_EXP[i - 255];
  }
  function qrMul(a, b) { return (!a || !b) ? 0 : QR_EXP[QR_LOG[a] + QR_LOG[b]]; }
  function qrEcc(data, deg) {
    var g = [1], i, j, k;
    for (i = 0; i < deg; i++) {
      var ng = new Array(g.length + 1).fill(0);
      for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= qrMul(g[j], QR_EXP[i]); }
      g = ng;
    }
    var res = new Array(deg).fill(0);
    for (i = 0; i < data.length; i++) {
      var f = data[i] ^ res[0];
      res.shift(); res.push(0);
      for (k = 0; k < deg; k++) res[k] ^= qrMul(g[k + 1], f);
    }
    return res;
  }
  function qrCount(str, pat) { var c = 0, i = -1; while ((i = str.indexOf(pat, i + 1)) >= 0) c++; return c; }
  function qrPenalty(m, n) {
    var s = 0, x, y, run, dark = 0, line;
    for (y = 0; y < n; y++) {
      run = 1; line = '';
      for (x = 0; x < n; x++) {
        line += m[y][x] ? '1' : '0'; if (m[y][x]) dark++;
        if (x > 0) { if (m[y][x] === m[y][x - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
      }
      s += 40 * (qrCount(line, '10111010000') + qrCount(line, '00001011101'));
    }
    for (x = 0; x < n; x++) {
      run = 1; line = '';
      for (y = 0; y < n; y++) {
        line += m[y][x] ? '1' : '0';
        if (y > 0) { if (m[y][x] === m[y - 1][x]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
      }
      s += 40 * (qrCount(line, '10111010000') + qrCount(line, '00001011101'));
    }
    for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) {
      var c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) s += 3;
    }
    var k = Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1;
    if (k > 0) s += k * 10;
    return s;
  }

  function utf8Bytes(text) {
    var encoded = encodeURIComponent(String(text));
    var bytes = [];
    for (var i = 0; i < encoded.length; i++) {
      if (encoded[i] === '%') { bytes.push(parseInt(encoded.substr(i + 1, 2), 16)); i += 2; }
      else bytes.push(encoded.charCodeAt(i));
    }
    return bytes;
  }

  // Retorna { n, m, version } (m = matriz n×n de booleanos) ou null.
  function qrMatrix(text) {
    qrGf();
    var bytes = utf8Bytes(text), i, j, k;
    var v = 0;
    for (k = 1; k <= 6; k++) { if (bytes.length <= QR_V[k].d - 2) { v = k; break; } }
    if (!v) return null;
    var P = QR_V[v], bits = [];
    function put(val, len) { for (var q = len - 1; q >= 0; q--) bits.push((val >>> q) & 1); }
    put(4, 4); put(bytes.length, 8);
    for (i = 0; i < bytes.length; i++) put(bytes[i], 8);
    put(0, Math.min(4, P.d * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (i = 0; i < bits.length; i += 8) {
      var byt = 0;
      for (j = 0; j < 8; j++) byt = (byt << 1) | bits[i + j];
      cw.push(byt);
    }
    for (var pad = 0xEC; cw.length < P.d; pad ^= (0xEC ^ 0x11)) cw.push(pad);
    var per = P.d / P.b, blocks = [], eccs = [];
    for (i = 0; i < P.b; i++) {
      var blk = cw.slice(i * per, (i + 1) * per);
      blocks.push(blk); eccs.push(qrEcc(blk, P.e));
    }
    var all = [];
    for (i = 0; i < per; i++) for (j = 0; j < P.b; j++) all.push(blocks[j][i]);
    for (i = 0; i < P.e; i++) for (j = 0; j < P.b; j++) all.push(eccs[j][i]);

    var n = 17 + 4 * v, m = [], fn = [];
    for (i = 0; i < n; i++) { m.push(new Array(n).fill(false)); fn.push(new Array(n).fill(false)); }
    function setF(x, y, val) { m[y][x] = !!val; fn[y][x] = true; }
    for (i = 0; i < n; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = cx + dx, yy = cy + dy;
        if (xx >= 0 && xx < n && yy >= 0 && yy < n) setF(xx, yy, d !== 2 && d !== 4);
      }
    }
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    var al = QR_ALIGN[v];
    for (i = 0; i < al.length; i++) for (j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) {
        setF(al[i] + ax, al[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
      }
    }
    function drawFormat(mask) {
      var data = (0 << 3) | mask, rem = data << 10, q;
      for (q = 4; q >= 0; q--) { if ((rem >>> (q + 10)) & 1) rem ^= 0x537 << q; }
      var fb = ((data << 10) | rem) ^ 0x5412;
      function gb(t) { return ((fb >>> t) & 1) !== 0; }
      for (q = 0; q <= 5; q++) setF(8, q, gb(q));
      setF(8, 7, gb(6)); setF(8, 8, gb(7)); setF(7, 8, gb(8));
      for (q = 9; q < 15; q++) setF(14 - q, 8, gb(q));
      for (q = 0; q < 8; q++) setF(n - 1 - q, 8, gb(q));
      for (q = 8; q < 15; q++) setF(8, n - 15 + q, gb(q));
      setF(8, n - 8, true);
    }
    drawFormat(0);
    var bi = 0, right, vert, jj, x, y;
    for (right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (vert = 0; vert < n; vert++) {
        for (jj = 0; jj < 2; jj++) {
          x = right - jj;
          y = (((right + 1) & 2) === 0) ? n - 1 - vert : vert;
          if (!fn[y][x] && bi < all.length * 8) {
            m[y][x] = ((all[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0;
            bi++;
          }
        }
      }
    }
    function mk(mask, x2, y2) {
      switch (mask) {
        case 0: return (x2 + y2) % 2 === 0;
        case 1: return y2 % 2 === 0;
        case 2: return x2 % 3 === 0;
        case 3: return (x2 + y2) % 3 === 0;
        case 4: return (Math.floor(x2 / 3) + Math.floor(y2 / 2)) % 2 === 0;
        case 5: return x2 * y2 % 2 + x2 * y2 % 3 === 0;
        case 6: return (x2 * y2 % 2 + x2 * y2 % 3) % 2 === 0;
        default: return ((x2 + y2) % 2 + x2 * y2 % 3) % 2 === 0;
      }
    }
    function applyMask(mask) {
      for (var yy = 0; yy < n; yy++) for (var xx = 0; xx < n; xx++) {
        if (!fn[yy][xx] && mk(mask, xx, yy)) m[yy][xx] = !m[yy][xx];
      }
    }
    var best = 0, bestP = 1e9, mask;
    for (mask = 0; mask < 8; mask++) {
      applyMask(mask); drawFormat(mask);
      var pe = qrPenalty(m, n);
      if (pe < bestP) { bestP = pe; best = mask; }
      applyMask(mask);
    }
    applyMask(best); drawFormat(best);
    return { n: n, m: m, version: v };
  }

  function qrSvg(q, px) {
    var d = '', x, y, N = q.n + 8;
    for (y = 0; y < q.n; y++) for (x = 0; x < q.n; x++) {
      if (q.m[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    }
    return '<svg viewBox="-4 -4 ' + N + ' ' + N + '" width="' + px + '" height="' + px +
      '" shape-rendering="crispEdges" role="img" aria-label="QR Code para consultar o registro desta bicicleta">' +
      '<rect x="-4" y="-4" width="' + N + '" height="' + N + '" fill="#fff"/>' +
      '<path d="' + d + '" fill="#000"/></svg>';
  }

  /* ================= navegador (DOM) ================= */

  var STORAGE_KEY = 'alertabike.glorious.registro.v1';
  var STEP_TITLES = [
    'Segurança e tipo de ocorrência',
    'Quando e onde foi',
    'A bicicleta',
    'Detalhes e contato',
    'Textos prontos e próximos passos'
  ];

  function init() {
    initQuiz();
    initCertificate();
    initGuided();
  }

  /* ----- questionário ----- */
  function initQuiz() {
    var container = document.getElementById('quiz-perguntas');
    if (!container) return;
    var result = document.getElementById('quiz-resultado');
    var missing = document.getElementById('quiz-faltam');
    var redo = document.getElementById('quiz-refazer');

    QUIZ.forEach(function (item, qi) {
      var fs = document.createElement('fieldset');
      fs.className = 'quiz-q';
      var legend = document.createElement('legend');
      legend.textContent = (qi + 1) + '. ' + item.q;
      fs.appendChild(legend);
      var opts = document.createElement('div');
      opts.className = 'options';
      item.o.forEach(function (opt, oi) {
        var label = document.createElement('label');
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'quiz-' + qi;
        input.value = String(oi);
        label.appendChild(input);
        label.appendChild(document.createTextNode(opt[0]));
        opts.appendChild(label);
      });
      fs.appendChild(opts);
      container.appendChild(fs);
    });

    function update() {
      var answers = QUIZ.map(function (_, qi) {
        var checked = container.querySelector('input[name="quiz-' + qi + '"]:checked');
        return checked ? Number(checked.value) : null;
      });
      var r = computeQuizScore(answers);
      if (!r.complete) {
        result.hidden = true;
        redo.hidden = r.answered === 0;
        missing.textContent = r.answered === 0
          ? 'Responda às 8 perguntas para ver o resultado.'
          : 'Faltam ' + (r.total - r.answered) + ' resposta(s).';
        return;
      }
      missing.textContent = '';
      redo.hidden = false;
      var pillClass = r.level === 'baixo' ? 'pill-ok' : r.level === 'médio' ? 'pill-warn' : 'pill-bad';
      var html = '<p>Seu nível de risco</p>' +
        '<p><span class="quiz-score">' + r.score + '<small>/10</small></span>' +
        '<span class="pill ' + pillClass + '">' + escapeHtml(r.label) + '</span></p>';
      if (r.recommendations.length) {
        html += '<h3>O que fazer</h3><ul>' +
          r.recommendations.map(function (tip) { return '<li>' + escapeHtml(tip) + '</li>'; }).join('') +
          '</ul>';
      } else {
        html += '<p>Você já faz o essencial. Mantenha os hábitos.</p>';
      }
      html += '<p class="muted">Estimativa baseada só nas suas respostas, não em estatísticas do seu bairro.</p>';
      result.innerHTML = html;
      result.hidden = false;
    }

    container.addEventListener('change', update);
    redo.addEventListener('click', function () {
      container.querySelectorAll('input[type="radio"]').forEach(function (i) { i.checked = false; });
      update();
      document.getElementById('prevencao').scrollIntoView();
    });
    update();
  }

  /* ----- certificado ----- */
  function initCertificate() {
    var form = document.getElementById('cert-form');
    if (!form) return;
    var cert = document.getElementById('certificado-imprimivel');
    var error = document.getElementById('cert-erro');
    var printBtn = document.getElementById('cert-imprimir');

    function field(name) { return form.elements[name].value.trim(); }
    function setText(id, value) { document.getElementById(id).textContent = value || '—'; }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var chassi = field('chassi');
      var norm = normalizeChassi(chassi);
      if (!norm) {
        error.textContent = 'Informe o chassi / número de série: ele é necessário para gerar o QR Code da consulta pública.';
        error.hidden = false;
        form.elements.chassi.focus();
        return;
      }
      var url = buildConsultaUrl(window.location.href, norm);
      var qr = qrMatrix(url);
      if (!qr) {
        error.textContent = 'O endereço de consulta ficou longo demais para o QR Code (limite da versão 6). Confira o chassi ou acesse a página por um endereço mais curto. Endereço gerado: ' + url;
        error.hidden = false;
        return;
      }
      error.hidden = true;
      var nome = [field('marca'), field('modelo')].filter(Boolean).join(' ') || 'Bicicleta';
      setText('cert-nome', nome);
      setText('cert-out-chassi', chassi);
      setText('cert-out-cor', field('cor'));
      setText('cert-out-detalhes', field('detalhes'));
      var hoje = new Date();
      setText('cert-out-data', pad2(hoje.getDate()) + '/' + pad2(hoje.getMonth() + 1) + '/' + hoje.getFullYear());
      // qrSvg só contém dados gerados internamente (sem entrada do usuário).
      document.getElementById('cert-qr').innerHTML = qrSvg(qr, 196);
      setText('cert-url', url);
      cert.hidden = false;
      printBtn.disabled = false;
      cert.scrollIntoView({ block: 'nearest' });
    });

    printBtn.addEventListener('click', function () { window.print(); });
  }

  /* ----- registro guiado ----- */
  function initGuided() {
    var form = document.getElementById('registro-form');
    if (!form) return;
    var steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
    var total = steps.length;
    var current = 1;
    var backBtn = document.getElementById('registro-voltar');
    var nextBtn = document.getElementById('registro-avancar');
    var clearBtn = document.getElementById('registro-apagar');
    var status = document.getElementById('registro-status');
    var progress = document.getElementById('registro-progresso');
    var progressBar = document.getElementById('registro-progresso-barra');
    var progressText = document.getElementById('registro-progresso-texto');

    function collect() {
      var data = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name) return;
        if (el.type === 'radio') { if (el.checked) data[el.name] = el.value; }
        else if (el.type === 'checkbox') { data[el.name] = el.checked; }
        else data[el.name] = el.value.trim ? el.value.trim() : el.value;
      });
      data.mostrarTelefone = !!data.mostrarTelefone;
      if (data.uf) data.uf = data.uf.toUpperCase();
      return data;
    }

    function save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ step: current, data: collect() }));
        status.textContent = 'Salvo neste aparelho.';
      } catch (e) {
        status.textContent = 'Não consegui salvar neste aparelho (armazenamento bloqueado). Copie os textos antes de sair.';
      }
    }

    function restore() {
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
      if (!saved || !saved.data) return;
      Object.keys(saved.data).forEach(function (name) {
        var els = form.querySelectorAll('[name="' + name + '"]');
        Array.prototype.forEach.call(els, function (el) {
          if (el.type === 'radio') el.checked = el.value === saved.data[name];
          else if (el.type === 'checkbox') el.checked = !!saved.data[name];
          else el.value = saved.data[name];
        });
      });
      if (saved.step >= 1 && saved.step <= total) current = saved.step;
      status.textContent = 'Dados recuperados deste aparelho.';
    }

    function updateAlerts() {
      var data = collect();
      document.getElementById('alerta-emergencia').hidden = data.seguranca !== 'risco';
      document.getElementById('alerta-roubo').hidden = data.tipo !== 'roubo';
    }

    function renderResults() {
      var data = collect();
      var container = document.getElementById('registro-textos');
      container.innerHTML = '';
      generateTexts(data).forEach(function (item) {
        var block = document.createElement('div');
        block.className = 'text-block';
        var h = document.createElement('h4');
        h.textContent = item.title;
        var ta = document.createElement('textarea');
        ta.readOnly = true;
        ta.value = item.body;
        ta.setAttribute('aria-label', item.title);
        var actions = document.createElement('div');
        actions.className = 'actions';
        var copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'btn btn-secondary';
        copy.textContent = 'Copiar';
        copy.addEventListener('click', function () { copyText(ta, copy); });
        actions.appendChild(copy);
        block.appendChild(h);
        block.appendChild(ta);
        block.appendChild(actions);
        container.appendChild(block);
      });

      var checklist = document.getElementById('registro-checklist');
      checklist.innerHTML = '';
      nextSteps(data).forEach(function (step) {
        var li = document.createElement('li');
        var label = document.createElement('label');
        var box = document.createElement('input');
        box.type = 'checkbox';
        label.appendChild(box);
        label.appendChild(document.createTextNode(step));
        li.appendChild(label);
        checklist.appendChild(li);
      });

      document.getElementById('registro-whatsapp').href = whatsappLink(whatsappText(data));
    }

    function copyText(textarea, button) {
      function done() {
        var original = button.textContent;
        button.textContent = 'Copiado!';
        setTimeout(function () { button.textContent = original; }, 2000);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textarea.value).then(done, function () {
          textarea.select();
          document.execCommand('copy');
          done();
        });
      } else {
        textarea.select();
        document.execCommand('copy');
        done();
      }
    }

    function show(step, focus) {
      current = Math.min(Math.max(step, 1), total);
      steps.forEach(function (fs) { fs.hidden = Number(fs.dataset.step) !== current; });
      backBtn.hidden = current === 1;
      nextBtn.hidden = current === total;
      nextBtn.textContent = current === total - 1 ? 'Ver textos prontos' : 'Avançar';
      progress.setAttribute('aria-valuenow', String(current));
      progressBar.style.width = Math.round((current / total) * 100) + '%';
      progressText.textContent = 'Etapa ' + current + ' de ' + total + ' — ' + STEP_TITLES[current - 1];
      updateAlerts();
      if (current === total) renderResults();
      if (focus) {
        var legend = steps[current - 1].querySelector('legend');
        legend.setAttribute('tabindex', '-1');
        legend.focus();
      }
    }

    backBtn.addEventListener('click', function () { show(current - 1, true); save(); });
    nextBtn.addEventListener('click', function () { show(current + 1, true); save(); });
    clearBtn.addEventListener('click', function () {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* sem armazenamento */ }
      form.reset();
      show(1, true);
      status.textContent = 'Dados salvos apagados deste aparelho.';
    });
    form.addEventListener('input', function () { updateAlerts(); save(); });
    form.addEventListener('change', function () { updateAlerts(); save(); });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); });

    restore();
    show(current, false);
  }

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  /* Exportação para testes em Node (sem efeito no navegador). */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      QUIZ: QUIZ,
      computeQuizScore: computeQuizScore,
      escapeHtml: escapeHtml,
      normalizeChassi: normalizeChassi,
      buildConsultaUrl: buildConsultaUrl,
      formatDateBR: formatDateBR,
      generateTexts: generateTexts,
      relatoBO: relatoBO,
      whatsappText: whatsappText,
      socialText: socialText,
      camerasText: camerasText,
      lojasText: lojasText,
      whatsappLink: whatsappLink,
      nextSteps: nextSteps,
      qrMatrix: qrMatrix,
      qrSvg: qrSvg
    };
  }
})();
