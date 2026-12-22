// Páginas simples do Robô TF: configuração e regras.
const pagina = (titulo: string, corpo: string) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titulo} · Robô TF</title><style>
*{box-sizing:border-box}body{margin:0;background:#f2f4f6;color:#1f2a35;font:16px/1.5 "Segoe UI",Helvetica,Arial,sans-serif}main{max-width:760px;margin:0 auto;padding:24px 16px 60px}
h1{font-size:24px;margin:8px 0 4px}h2{font-size:18px;margin:0 0 4px}p{margin:4px 0 12px;color:#54656f}a{color:#2b8a5c}section{background:#fff;border-radius:22px;padding:22px;margin:16px 0}
label{display:block;font-weight:600;margin:14px 0 4px}label small{font-weight:400;color:#667781}input,select,textarea{width:100%;padding:12px;border:1px solid #ccd3d6;border-radius:12px;font:inherit;background:#fff}
textarea{height:62vh;font:14px/1.5 ui-monospace,Consolas,monospace}button{background:#2b8a5c;color:#fff;border:0;border-radius:24px;padding:12px 22px;font:inherit;font-weight:600;cursor:pointer;margin:14px 8px 0 0}button.claro{background:#e7f3ec;color:#2b8a5c}button:disabled{opacity:.5}
.ok{color:#2b8a5c}.ruim{color:#b3261e}#msg{font-weight:600;white-space:pre-wrap;margin-top:12px}</style></head><body><main><a href="/robo">‹ Conversas</a>${corpo}</main></body></html>`;

export const CONFIGURAR = pagina('Configurar', `<h1>Configurar o robô</h1><p>WhatsApp (88) 98139-9459. As chaves ficam guardadas cifradas e não aparecem de novo na tela.</p>
<section><h2>Situação</h2><div id="sit">Carregando…</div></section>
<section><h2>Chaves</h2><p>Campo em branco mantém o que já está salvo.</p><form id="f" autocomplete="off">
<label>Chave da Anthropic <small data-s="ANTHROPIC_API_KEY"></small><input name="ANTHROPIC_API_KEY" type="password" autocomplete="new-password"></label>
<label>Token do WhatsApp (Meta) <small data-s="WHATSAPP_TOKEN"></small><input name="WHATSAPP_TOKEN" type="password" autocomplete="new-password"></label>
<label>Chave secreta do app do Meta <small data-s="META_APP_SECRET"></small><input name="META_APP_SECRET" type="password" autocomplete="new-password"></label>
<label>Chave da Groq, para entender áudios (opcional) <small data-s="GROQ_API_KEY"></small><input name="GROQ_API_KEY" type="password" autocomplete="new-password"></label>
<label>Link do vídeo de desbloqueio (opcional)<input name="VIDEO_DESBLOQUEIO" type="url" placeholder="https://"></label>
<label>Link do vídeo da anuência, a confirmação do contrato no Meu INSS (opcional)<input name="VIDEO_ANUENCIA" type="url" placeholder="https://"></label>
<label>Seu número, para usar o robô como seu assistente (opcional) <small>quem escrever deste número comanda o Gestão TF: use só o seu celular</small><input name="MEU_NUMERO" inputmode="tel" placeholder="88 9 0000-0000"></label>
<label>Token do bot do Telegram, para avisos (opcional) <small data-s="TELEGRAM_BOT_TOKEN"></small><input name="TELEGRAM_BOT_TOKEN" type="password" autocomplete="new-password"></label>
<label>ID do chat do Telegram (opcional)<input name="TELEGRAM_CHAT_ID"></label>
<label>Inteligência<select name="MODELO"><option value="claude-haiku-5-5">Econômica (Haiku)</option><option value="claude-sonnet-5-6">Mais inteligente, cerca de 20 vezes mais cara (Sonnet)</option></select></label>
<label>Limite de gasto por mês, em reais <small>ao chegar perto, o robô para de responder e as mensagens ficam nas conversas</small><input name="LIMITE_REAIS" type="number" min="1" max="1000" step="1" required></label>
<button>Salvar e testar</button></form><div id="msg"></div></section>
<section><h2>Ligar no 9459</h2><p>Aponta o número para este robô e começa a responder. As mensagens deixam de ir para o sistema anterior.</p><button id="ligar">Ligar o robô</button><button id="desligar" class="claro">Desligar</button></section>
<script>
const q=s=>document.querySelector(s),chamar=(c)=>fetch('/api/robo/config',{method:c?'POST':'GET',headers:{'content-type':'application/json'},body:c?JSON.stringify(c):undefined}).then(async r=>{if(r.status===401){top.location.href='/';}const d=await r.json();if(!r.ok)throw new Error(d.erro||'Falhou');return d});
function pintar(d){q('#sit').innerHTML='';[['Robô',d.ligado,d.ligado?'ligado':'desligado'],['Inteligência (Anthropic)',d.ia.ok,d.ia.texto],['WhatsApp 9459',d.whatsapp.ok,d.whatsapp.texto],['Chave secreta do app',d.salvas.META_APP_SECRET,d.salvas.META_APP_SECRET?'salva':'falta'],['Gasto do mês (estimado)',!d.gasto.parado,'R$ '+d.gasto.gasto.toFixed(2).replace('.',',')+' de R$ '+d.gasto.limite+(d.gasto.parado?' (limite atingido, robô parado)':'')],['Áudios (Groq)',d.salvas.GROQ_API_KEY,d.salvas.GROQ_API_KEY?'salva':'sem chave: o robô pede para escrever']].forEach(([n,ok,t])=>{const p=document.createElement('div');p.className=ok?'ok':'ruim';p.textContent=(ok?'✓ ':'• ')+n+': '+t;q('#sit').append(p)});
document.querySelectorAll('[data-s]').forEach(e=>e.textContent=d.salvas[e.dataset.s]?'salva ✓':'vazia');q('[name=MODELO]').value=d.modelo;q('[name=MEU_NUMERO]').value=d.meuNumero;q('[name=LIMITE_REAIS]').value=d.gasto.limite;q('[name=VIDEO_DESBLOQUEIO]').value=d.video;q('[name=VIDEO_ANUENCIA]').value=d.anuencia;q('[name=TELEGRAM_CHAT_ID]').value=d.chat}
async function acao(c,b,ok){b.disabled=true;q('#msg').textContent='Aguarde…';try{pintar(await chamar(c));q('#msg').textContent=ok}catch(e){q('#msg').textContent='Não deu certo: '+e.message}b.disabled=false}
q('#f').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));const f=e.target;acao({salvar:v},f.querySelector('button'),'Salvo. Veja a situação no alto da página.').then(()=>f.querySelectorAll('[type=password]').forEach(i=>i.value=''))};
q('#ligar').onclick=e=>acao({ligar:true},e.target,'Robô ligado no 9459.');q('#desligar').onclick=e=>acao({ligar:false},e.target,'Robô desligado. As mensagens continuam chegando nas conversas.');
chamar().then(pintar).catch(e=>q('#sit').textContent='Não consegui carregar: '+e.message);
</script>`);

export const REGRAS = pagina('Regras', `<h1>Regras e conhecimento do robô</h1><p>Escreva como se explicasse para um funcionário novo. Mantenha as linhas com [[BOTOES]], [[ENCAMINHAR]], [[VIDEO_DESBLOQUEIO]] e [[VIDEO_ANUENCIA]], se houver. O robô usa o texto novo já na próxima mensagem.</p>
<section><textarea id="t" spellcheck="false">Carregando…</textarea><button id="s">Salvar regras</button><button id="p" class="claro">Voltar ao texto original</button><div id="msg"></div></section>
<script>
const q=s=>document.querySelector(s),chamar=c=>fetch('/api/robo/regras',{method:c?'POST':'GET',headers:{'content-type':'application/json'},body:c?JSON.stringify(c):undefined}).then(async r=>{if(r.status===401)top.location.href='/';const d=await r.json();if(!r.ok)throw new Error(d.erro);return d});
chamar().then(d=>q('#t').value=d.texto).catch(e=>q('#msg').textContent=e.message);
q('#s').onclick=()=>chamar({texto:q('#t').value}).then(()=>q('#msg').textContent='Salvo!').catch(e=>q('#msg').textContent='Não salvei: '+e.message);
let certeza=false;q('#p').onclick=()=>{if(!certeza){certeza=true;q('#p').textContent='Toque de novo para confirmar';return}certeza=false;q('#p').textContent='Voltar ao texto original';chamar({original:true}).then(d=>{q('#t').value=d.texto;q('#msg').textContent='Texto original de volta.'})};
</script>`);
