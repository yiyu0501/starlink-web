// 把 meshopt 壓縮的模型解開（網頁就不需要 WebAssembly 解碼器）
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const n of ['falcon9-stage1', 'falcon9-upper', 'starlink-v1']) {
  const doc = await io.read(`src/assets/models/${n}.glb`);
  doc.getRoot().listExtensionsUsed().filter(e => e.extensionName === 'EXT_meshopt_compression').forEach(e => e.dispose());
  await io.write(`src/assets/models/${n}.plain.glb`, doc);
  console.log(n, 'ok');
}
