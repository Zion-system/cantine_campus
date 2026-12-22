import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminController } from '../src/controllers/admin-controller.js';

function response() { return { code:200, body:null, status(code){this.code=code;return this;}, json(value){this.body=value;return this;} }; }

test('admin matricule verification only accepts student records and records the decision', async () => {
  const calls=[];
  const db={ $transaction: async work => work({
    user:{findUnique:async()=>({id:'stu-1',role:'STUDENT',matriculeNormalized:'2027N1198'}),update:async ({data})=>({id:'stu-1',...data})},
    adminAuditLog:{create:async ({data})=>calls.push(data)}
  }) };
  const controller=createAdminController(db);
  const res=response();
  await controller.verifyStudent({params:{id:'stu-1'},body:{decision:'VERIFIED'},auth:{sub:'admin-1'}},res,err=>{throw err;});
  assert.equal(res.code,200);
  assert.deepEqual(res.body,{id:'stu-1',studentVerificationStatus:'VERIFIED'});
  assert.equal(calls[0].actorId,'admin-1');
  assert.equal(calls[0].action,'MATRICULE_CONFIRMED');
});

test('admin cannot assign roles outside manager/staff when creating team accounts', async () => {
  const controller=createAdminController({}, { isValidEmail: value=>value.includes('@') });
  const res=response();
  await controller.createTeamUser({body:{name:'Attacker',email:'a@example.cg',role:'ADMIN'}},res,()=>{});
  assert.equal(res.code,400);
  assert.match(res.body.error,/Gérant ou Staff/);
});

test('admin users endpoint returns paginated safe account fields', async () => {
  const db={user:{count:async()=>1,findMany:async()=>[{id:'stu-1',name:'Étudiant',email:'s@example.cg',role:'STUDENT',isActive:true,matricule:'2027N1198',studentVerificationStatus:'PENDING',createdAt:new Date('2026-12-22T10:00:00Z'),orders:[{paidAt:new Date('2026-12-22T11:00:00Z')}],passwordHash:'must-not-leak'}]}};
  const controller=createAdminController(db);
  const res=response();
  await controller.listUsers({query:{page:'1'}},res,err=>{throw err;});
  assert.equal(res.body.total,1);
  assert.equal(res.body.users[0].matricule,'2027N1198');
  assert.equal(res.body.users[0].lastOrderAt.toISOString(),'2026-12-22T11:00:00.000Z');
  assert.equal('passwordHash' in res.body.users[0],false);
});
