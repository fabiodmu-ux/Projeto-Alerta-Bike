// ALERTA BIKE - navegação completa
function irPara(tela){
  // esconde todas
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  // mostra a certa - aceita home, minnas, denuncia, conta, etc
  let nome = tela.replace('/','').replace('#','') || 'home';
  if(nome === 'minhas') nome = 'minnas';
  if(nome === 'inicio') nome = 'home';
  if(nome === 'acessar-conta' || nome === 'minha-conta') nome = 'login';

  let alvo = document.querySelector(`[data-view="${nome}"]`);
  if(alvo) alvo.classList.add('active');
  window.scrollTo(0,0);
}

function aviso(msg){
  let t = document.getElementById('toast');
  if(!t){ t=document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 2500);
}

// CLIQUE EM QUALQUER BOTÃO COM data-navlink
document.addEventListener('click', (e) => {
  let btn = e.target.closest('[data-navlink]');
  if(btn){
    e.preventDefault();
    irPara(btn.dataset.navlink);
    return;
  }
  // Botão voltar do topo
  if(e.target.closest('.icon-btn')){
    e.preventDefault();
    irPara('home');
  }
});

// CONSULTAR CHASSI
let fConsulta = document.getElementById('form-consulta');
if(fConsulta){
  fConsulta.addEventListener('submit', async (e) => {
    e.preventDefault();
    let chassi = document.getElementById('chassi-input').value.trim().toUpperCase();
    let err = document.getElementById('consulta-erro');
    let res = document.getElementById('consulta-resultado');
    if(!chassi){ err.textContent = 'Digite o chassi para consultar.'; return; }
    err.textContent = 'Consultando...';
    res.innerHTML = '';
    try{
      let r = await fetch('/api/consultar?chassi=' + encodeURIComponent(chassi));
      let d = await r.json();
      err.textContent = '';
      if(d.roubada){
        res.innerHTML = `<div class="result"><div class="result-top"><span class="result-badge">⚠ ROUBADA</span></div><h2>${d.modelo||'Bicicleta'}</h2><p>${d.descricao||'Consta como roubada. Não compre.'}</p></div>`;
      } else {
        res.innerHTML = `<div class="result"><div class="result-top"><span class="result-badge" style="background:#e8f5e9;color:#2e7d32">✓ SEM REGISTRO</span></div><h2>Sem registro de furto</h2><p>Chassi <b>${chassi}</b> sem denúncia.</p></div>`;
      }
    }catch{ err.textContent = 'Backend desligado. Rode uvicorn main:app --reload'; }
  });
}

// CADASTRAR BIKE -> vai para Minhas
let fBike = document.getElementById('form-bike');
if(fBike) fBike.addEventListener('submit', (e) => {
  e.preventDefault(); aviso('Bike cadastrada!'); fBike.reset(); irPara('minnas');
});

// DENÚNCIA -> volta para Início
let fDen = document.getElementById('form-denuncia');
if(fDen) fDen.addEventListener('submit', (e) => {
  e.preventDefault(); aviso('Denúncia registrada!'); fDen.reset(); irPara('home');
});

// LOGIN -> vai para Minhas
let fLogin = document.getElementById('form-login');
if(fLogin) fLogin.addEventListener('submit', (e) => {
  e.preventDefault(); aviso('Bem-vindo!'); irPara('minnas');
});

// CADASTRO -> vai para Minhas
let fCad = document.getElementById('form-cadastro');
if(fCad) fCad.addEventListener('submit', (e) => {
  e.preventDefault(); aviso('Conta criada!'); irPara('minnas');
});

// Começa no início
irPara('home');