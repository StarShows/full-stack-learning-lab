// Verify actual Docker state rather than interpreting "docker compose port"
// output, which differs for image-exposed but unbound ports across Compose versions.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
export function assertPrivateInference(container,network){
 assert.equal(container.State?.Running,true,'Inference container must be running');
 const host=container.HostConfig;
 assert(host&&host.PublishAllPorts===false,'PublishAllPorts must be disabled');
 assert.notEqual(host.NetworkMode,'host','Host networking exposes the inference service');
 for(const [port,bindings] of Object.entries(host.PortBindings||{})){
  assert(!bindings?.length,'Unexpected requested host binding: '+port);
 }
 const settings=container.NetworkSettings;
 assert(settings&&settings.Ports,'NetworkSettings.Ports missing');
 for(const [port,bindings] of Object.entries(settings.Ports)){
  assert(!bindings?.length,'Unexpected live host binding: '+port);
 }
 const names=Object.keys(settings.Networks||{});
 assert.equal(names.length,1,'Inference container must have exactly one network');
 assert.equal(network.Name,names[0],'Inspected network must match the container network');
 assert.equal(network.Internal,true,'Inference network must be internal');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const run=(args)=>execFileSync('docker',args,{encoding:'utf8'}).trim();
 const ids=run(['compose','ps','-q','ollama']).split(/\s+/).filter(Boolean);
 assert.equal(ids.length,1,'Expected one running Ollama container');
 const [container]=JSON.parse(run(['inspect',ids[0]]));
 const names=Object.keys(container.NetworkSettings?.Networks||{});
 assert.equal(names.length,1,'Ollama must have exactly one network');
 const [network]=JSON.parse(run(['network','inspect',names[0]]));
 assertPrivateInference(container,network);
 console.log('Private inference verified: no host port bindings, no host networking, internal-only network.');
}
