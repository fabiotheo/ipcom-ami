import assert from 'node:assert/strict';
import test from 'node:test';
import { eAmi } from '../dist/esm/index.js';

/**
 * Regressão do zero perdido nos ids de canal.
 *
 * Antes: `getData()` convertia todo valor com cara de número em `Number`, então
 * `Uniqueid: 1789678349.73730` chegava como `1789678349.7373`. Qualquer busca
 * pelo id certo (CDR, AGI) falhava para as chamadas com id terminado em zero.
 */

const makeAmi = () =>
  new eAmi({
    host: '127.0.0.1',
    port: 5038,
    userName: 'test',
    password: 'test',
    additionalOptions: { reconnect: false, debug: false },
  });

/** Entrega uma mensagem AMI ao parser, como se viesse do socket. */
const parse = (lines) => makeAmi().getData(Buffer.from(lines.join('\r\n') + '\r\n\r\n'));

test('Uniqueid e Linkedid terminados em zero chegam como texto, sem perder o zero', () => {
  const evt = parse([
    'Event: Newchannel',
    'Channel: PJSIP/1000-0000002a',
    'Uniqueid: 1789678349.73730',
    'Linkedid: 1789678349.73730',
  ]);

  assert.equal(evt.Uniqueid, '1789678349.73730');
  assert.equal(evt.Linkedid, '1789678349.73730');
});

test('ids de destino, Cdr, CEL e transferência também ficam como texto', () => {
  const dial = parse([
    'Event: DialBegin',
    'Uniqueid: 1789678349.73730',
    'DestUniqueid: 1789678350.73740',
    'DestLinkedid: 1789678349.73730',
  ]);
  assert.equal(dial.DestUniqueid, '1789678350.73740');
  assert.equal(dial.DestLinkedid, '1789678349.73730');

  const cdr = parse(['Event: Cdr', 'UniqueID: 1789678349.73730']);
  assert.equal(cdr.UniqueID, '1789678349.73730');

  const cel = parse(['Event: CEL', 'UniqueID: 1789678349.73730', 'LinkedID: 1789678349.73730']);
  assert.equal(cel.UniqueID, '1789678349.73730');
  assert.equal(cel.LinkedID, '1789678349.73730');

  const transfer = parse([
    'Event: BlindTransfer',
    'TransfererUniqueid: 1789678349.73730',
    'TransfereeLinkedid: 1789678349.73730',
  ]);
  assert.equal(transfer.TransfererUniqueid, '1789678349.73730');
  assert.equal(transfer.TransfereeLinkedid, '1789678349.73730');
});

test('id sem valor continua virando undefined', () => {
  const evt = parse(['Event: Newchannel', 'Uniqueid: <unknown>', 'Linkedid: ']);

  assert.equal(evt.Uniqueid, undefined);
  assert.equal(evt.Linkedid, undefined);
});

test('campos numéricos de verdade continuam número', () => {
  const evt = parse([
    'Event: QueueCallerAbandon',
    'Priority: 1',
    'Position: 3',
    'HoldTime: 42',
    'ActionID: 1789678349',
  ]);

  assert.equal(evt.Priority, 1);
  assert.equal(evt.Position, 3);
  assert.equal(evt.HoldTime, 42);
  assert.equal(evt.ActionID, 1789678349);
});

test('regra do zero à esquerda continua valendo', () => {
  const evt = parse(['Event: Newchannel', 'CallerIDNum: 0800123456', 'Value: 0.5']);

  assert.equal(evt.CallerIDNum, '0800123456');
  assert.equal(evt.Value, 0.5);
});
