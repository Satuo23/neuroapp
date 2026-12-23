import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {ownerAccess} from '../admin.mjs';

test('the managed site owner needs both the original ID and name, with a private kill switch',()=>{
  const digest=value=>createHash('sha256').update(value).digest('hex');
  const original=randomUUID(),replacement=randomUUID(),name='operator.test';
  const config={cpanel:'1',origin:'https://cereora.com'};
  const pin=digest('Cereora admin v1|'+original+'|'+name);
  const check=extra=>ownerAccess(digest,{...config,...extra},pin);
  assert.equal(check()(original,name),true);
  assert.equal(check()(original,'other'),false);
  assert.equal(check()(replacement,name),false);
  assert.equal(check()(undefined,name),false);
  assert.equal(check({cpanel:undefined})(original,name),false);
  assert.equal(check({origin:'https://www.cereora.com'})(original,name),false);
  assert.equal(check({adminId:'off'})(original,name),false);
  assert.equal(check({adminId:''})(original,name),false);
  assert.equal(check({adminId:replacement})(original,name),false);
  assert.equal(check({adminId:replacement})(replacement,'other'),true);
  assert.equal(ownerAccess(digest,config)(original,name),false);
});
