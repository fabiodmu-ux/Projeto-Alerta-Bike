// Testes das funções puras de ../js/glorious.js (node:test + assert).
// Rodar a partir de frontend/:  node --test tests/glorious.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  QUIZ,
  computeQuizScore,
  escapeHtml,
  normalizeChassi,
  buildConsultaUrl,
  generateTexts,
  whatsappLink,
  nextSteps,
  qrMatrix,
  qrSvg,
} = require('../js/glorious.js');

test('quiz tem 8 perguntas com pesos e dicas', () => {
  assert.equal(QUIZ.length, 8);
  for (const item of QUIZ) {
    assert.ok(item.q.length > 0);
    assert.equal(item.tip.length, item.o.length);
    assert.equal(item.max, Math.max(...item.o.map((o) => o[1])));
  }
});

test('score do quiz: melhores respostas = 0, risco baixo, sem recomendações', () => {
  const r = computeQuizScore([0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(r.score, 0);
  assert.equal(r.level, 'baixo');
  assert.equal(r.complete, true);
  assert.deepEqual(r.recommendations, []);
});

test('score do quiz: piores respostas = 10, risco alto', () => {
  // Última opção de cada pergunta é a de maior peso.
  const worst = QUIZ.map((item) => item.o.length - 1);
  const r = computeQuizScore(worst);
  assert.equal(r.sum, r.max);
  assert.equal(r.score, 10);
  assert.equal(r.level, 'alto');
  assert.ok(r.recommendations.length > 0);
});

test('score do quiz: nível médio e recomendações só dos itens pontuados', () => {
  // Sem trava (3) + resto ideal: soma 3 de 16 -> round(3/16*10) = 2 (baixo),
  // e só a dica da trava aparece.
  const soTrava = computeQuizScore([2, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(soTrava.score, 2);
  assert.equal(soTrava.level, 'baixo');
  assert.equal(soTrava.recommendations.length, 1);
  assert.match(soTrava.recommendations[0], /trava/i);

  // Pontos sem dica (bicicletário vigiado = 1) não geram recomendação.
  const semDica = computeQuizScore([0, 0, 1, 0, 0, 0, 0, 0]);
  assert.equal(semDica.sum, 1);
  assert.deepEqual(semDica.recommendations, []);

  // Respostas intermediárias caem no nível médio (4 a 6).
  const medio = computeQuizScore([1, 1, 1, 1, 1, 1, 1, 1]);
  assert.ok(medio.score >= 4 && medio.score <= 6, `score ${medio.score}`);
  assert.equal(medio.level, 'médio');
});

test('score do quiz: incompleto não é complete', () => {
  const r = computeQuizScore([0, 1, null, null, null, null, null, null]);
  assert.equal(r.answered, 2);
  assert.equal(r.complete, false);
  assert.equal(computeQuizScore([]).answered, 0);
});

const CASO = {
  tipo: 'furto',
  data: '2026-12-26',
  hora: '14:30',
  cidade: 'Itajaí',
  uf: 'SC',
  endereco: 'Av. Beira Rio, 1000',
  referencia: 'em frente ao mercado',
  localTipo: 'Rua ou calçada',
  marca: 'Caloi',
  modelo: 'Explorer',
  cor: 'azul',
  chassi: 'ABC123456',
  detalhes: 'adesivo amarelo no quadro',
  relato: 'Deixei trancada por 20 minutos.',
  cameras: 'sim',
  testemunhas: '',
  contatoNome: 'Maria',
  contatoTel: '(47) 99999-0000',
  contatoEmail: '',
  mostrarTelefone: false,
};

test('textos: B.O. e WhatsApp contêm chassi e local', () => {
  const texts = generateTexts(CASO);
  assert.deepEqual(
    texts.map((t) => t.id),
    ['bo', 'whatsapp', 'social', 'cameras', 'lojas'],
  );
  const byId = Object.fromEntries(texts.map((t) => [t.id, t.body]));

  assert.match(byId.bo, /ABC123456/);
  assert.match(byId.bo, /Av\. Beira Rio, 1000/);
  assert.match(byId.bo, /Itajaí\/SC/);
  assert.match(byId.bo, /26\/12\/2026/);
  assert.match(byId.bo, /RELATO DE FURTO/);

  assert.match(byId.whatsapp, /ABC123456/);
  assert.match(byId.whatsapp, /Av\. Beira Rio, 1000/);
  assert.match(byId.whatsapp, /Caloi Explorer/);

  assert.match(byId.social, /ABC123456/);
  assert.match(byId.cameras, /Av\. Beira Rio, 1000/);
  assert.match(byId.cameras, /14:00 e 15:30/); // janela -30min/+60min
  assert.match(byId.lojas, /ABC123456/);
});

test('textos: roubo muda o verbo e telefone só aparece se autorizado', () => {
  const roubo = generateTexts({ ...CASO, tipo: 'roubo' });
  assert.match(roubo[0].body, /RELATO DE ROUBO/);
  assert.match(roubo[1].body, /ROUBADA/);

  // mostrarTelefone=false: telefone fora dos textos públicos.
  const privado = generateTexts(CASO);
  assert.ok(!privado[1].body.includes('99999-0000'));
  assert.ok(!privado[2].body.includes('99999-0000'));

  const publico = generateTexts({ ...CASO, mostrarTelefone: true });
  assert.ok(publico[1].body.includes('99999-0000'));
});

test('whatsappLink monta wa.me com texto codificado', () => {
  const link = whatsappLink('Bike furtada em Itajaí');
  assert.ok(link.startsWith('https://wa.me/?text='));
  assert.equal(decodeURIComponent(link.split('?text=')[1]), 'Bike furtada em Itajaí');
});

test('checklist de próximos passos menciona B.O. e alerta oficial', () => {
  const steps = nextSteps(CASO);
  assert.ok(steps.length >= 5);
  assert.ok(steps.some((s) => /boletim de ocorrência/i.test(s)));
  assert.ok(steps.some((s) => /alerta oficial/i.test(s)));
  // Sem chassi, entra o passo de procurar o número de série.
  assert.ok(nextSteps({ ...CASO, chassi: '' }).some((s) => /nota fiscal/i.test(s)));
});

test('normalizeChassi e buildConsultaUrl', () => {
  assert.equal(normalizeChassi(' abc-123.456 '), 'ABC123456');
  assert.equal(
    buildConsultaUrl('https://exemplo.com.br/app/glorious.html', 'abc-123'),
    'https://exemplo.com.br/app/index.html#/consulta/ABC123',
  );
  assert.equal(
    buildConsultaUrl('https://exemplo.com.br/app/', 'XYZ9'),
    'https://exemplo.com.br/app/index.html#/consulta/XYZ9',
  );
});

test('escapeHtml neutraliza HTML do usuário', () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script> & \'y\''),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;',
  );
  assert.equal(escapeHtml(null), '');
});

test('QR: matriz gerada com tamanho esperado por versão', () => {
  // Texto curto cabe na versão 1 (21×21).
  const q1 = qrMatrix('ABC123');
  assert.equal(q1.version, 1);
  assert.equal(q1.n, 21);
  assert.equal(q1.m.length, 21);
  assert.ok(q1.m.every((row) => row.length === 21 && row.every((c) => typeof c === 'boolean')));

  // URL típica de consulta: versão maior, n = 17 + 4*versão.
  const url = buildConsultaUrl('https://alertabike.exemplo.com/glorious.html', 'ABC123456');
  const q = qrMatrix(url);
  assert.ok(q, 'URL de consulta deve caber nas versões 1-6');
  assert.equal(q.n, 17 + 4 * q.version);
  assert.equal(q.m.length, q.n);

  // Padrões de localização (finders) nos três cantos.
  assert.equal(q.m[0][0], true);
  assert.equal(q.m[0][q.n - 1], true);
  assert.equal(q.m[q.n - 1][0], true);

  // Determinístico: mesmo texto, mesma matriz.
  assert.deepEqual(qrMatrix(url).m, q.m);
});

test('QR: texto longo demais retorna null e qrSvg gera SVG', () => {
  assert.equal(qrMatrix('x'.repeat(200)), null);
  const svg = qrSvg(qrMatrix('ABC123'), 196);
  assert.match(svg, /^<svg /);
  assert.match(svg, /viewBox="-4 -4 29 29"/); // 21 + margem de 8
});
