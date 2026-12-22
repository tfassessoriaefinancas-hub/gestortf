import test from 'node:test';
import assert from 'node:assert/strict';
import { descrever, lerResposta, montarHistorico } from '../lib/robo-texto.ts';
import { REGRAS_PADRAO } from '../lib/robo-base.ts';

test('marcações internas nunca vão para o cliente', () => {
  const r = lerResposta('Oi, Maria!\n\nVocê já desbloqueou?\n[[BOTOES: Já desbloqueei | Ainda não]]\n[[ENCAMINHAR: Maria; pensionista]]\n[[VIDEO_DESBLOQUEIO]]');
  assert.deepEqual(r, { partes: ['Oi, Maria!', 'Você já desbloqueou?'], botoes: ['Já desbloqueei', 'Ainda não'], encaminhar: 'Maria; pensionista', video: true });
  assert.deepEqual(lerResposta('Certo!\n[[ENCAMINHAR: cortado no meio').partes, ['Certo!']);
});
test('resposta longa vira no máximo três mensagens', () => assert.equal(lerResposta('a\n\nb\n\nc\n\nd').partes.length, 3));
test('histórico alterna papéis e começa pelo cliente', () => {
  assert.deepEqual(montarHistorico([{ papel: 'assistant', texto: 'x' }, { papel: 'user', texto: 'a' }, { papel: 'user', texto: 'b' }, { papel: 'assistant', texto: 'c' }]),
    [{ role: 'user', content: 'a\nb' }, { role: 'assistant', content: 'c' }]);
});
test('tipos de mensagem do WhatsApp', () => {
  assert.equal(descrever({ type: 'interactive', interactive: { button_reply: { title: 'Pensionista' } } }), 'Pensionista');
  assert.equal(descrever({ type: 'reaction' }), null);
  assert.match(descrever({ type: 'image', image: { caption: 'meu RG' } })!, /foto.*meu RG/);
});
test('regras: BPC não entra, sem cobrança e honesto sobre ser automático', () => {
  assert.match(REGRAS_PADRAO, /BPC\/LOAS, ou quem já fez/); assert.match(REGRAS_PADRAO, /não minta/); assert.match(REGRAS_PADRAO, /Nunca peça depósito/);
});
