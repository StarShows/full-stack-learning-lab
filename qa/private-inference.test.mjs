import test from 'node:test';
import assert from 'node:assert/strict';
import {assertPrivateInference} from '../scripts/check-private-inference.mjs';
const state=()=>({State:{Running:true},HostConfig:{PublishAllPorts:false,NetworkMode:'lab_inference',PortBindings:{}},NetworkSettings:{Ports:{'11434/tcp':null},Networks:{lab_inference:{}}}});
const network={Name:'lab_inference',Internal:true};
test('accepts image-exposed but unpublished ports on internal network',()=>assert.doesNotThrow(()=>assertPrivateInference(state(),network)));
test('rejects actual and requested port mappings, host networking, publication and external attachments',()=>{
 const mutations=[
  c=>c.HostConfig.PortBindings={'11434/tcp':[{HostIp:'0.0.0.0',HostPort:'11434'}]},
  c=>c.NetworkSettings.Ports={'11434/tcp':[{HostIp:'127.0.0.1',HostPort:'11434'}]},
  c=>c.HostConfig.PublishAllPorts=true,c=>c.HostConfig.NetworkMode='host',
  c=>c.NetworkSettings.Networks.edge={},c=>c.State.Running=false
 ];
 for(const change of mutations){const c=state();change(c);assert.throws(()=>assertPrivateInference(c,network));}
 assert.throws(()=>assertPrivateInference(state(),{...network,Internal:false}));
});
