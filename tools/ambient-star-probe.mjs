// Browser-only readback diagnostics. Never imported into either Garden build.
export function instrument(){
 const state=window.__starProbe={renderers:[],scenes:[],stars:[],focus:false,draws:[]}
 const shaders=new WeakMap(),pipelines=new WeakMap(),active=new WeakMap()
 if(globalThis.GPUDevice){
  const shader=GPUDevice.prototype.createShaderModule
  GPUDevice.prototype.createShaderModule=function(d){const m=shader.call(this,d);shaders.set(m,d.code);return m}
  for(const name of ['createRenderPipeline','createRenderPipelineAsync']){
   const fn=GPUDevice.prototype[name]
   GPUDevice.prototype[name]=function(d){
    const detail={label:d.label,primitive:d.primitive,targets:d.fragment?.targets,
     multisample:d.multisample,vertex:shaders.get(d.vertex.module),fragment:shaders.get(d.fragment?.module)}
    const p=fn.call(this,d)
    if(p instanceof Promise)return p.then(result=>{pipelines.set(result,detail);return result})
    pipelines.set(p,detail);return p
   }
  }
  const set=GPURenderPassEncoder.prototype.setPipeline
  GPURenderPassEncoder.prototype.setPipeline=function(p){active.set(this,p);return set.call(this,p)}
  for(const name of ['draw','drawIndexed']){
   const fn=GPURenderPassEncoder.prototype[name]
   GPURenderPassEncoder.prototype[name]=function(...a){if(state.focus)state.draws.push({backend:'WebGPU',method:name,args:a,pipeline:pipelines.get(active.get(this))});return fn.apply(this,a)}
  }
 }
 for(const name of ['drawArraysInstanced','drawElementsInstanced']){
  const fn=WebGL2RenderingContext.prototype[name]
  WebGL2RenderingContext.prototype[name]=function(...a){
   if(state.focus){const gl=this,p=gl.getParameter(gl.CURRENT_PROGRAM)
    state.draws.push({backend:'WebGL2',method:name,args:a,
     pointSizeRange:Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)),
     uniforms:Array.from({length:gl.getProgramParameter(p,gl.ACTIVE_UNIFORM_BLOCKS)},(_,block)=>{
      const binding=gl.getActiveUniformBlockParameter(p,block,gl.UNIFORM_BLOCK_BINDING)
      const buffer=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,binding)
      const start=gl.getIndexedParameter(gl.UNIFORM_BUFFER_START,binding)
      const size=gl.getActiveUniformBlockParameter(p,block,gl.UNIFORM_BLOCK_DATA_SIZE)
      const values=new Float32Array(size/4),old=gl.getParameter(gl.COPY_READ_BUFFER_BINDING)
      gl.bindBuffer(gl.COPY_READ_BUFFER,buffer);gl.getBufferSubData(gl.COPY_READ_BUFFER,start,values);gl.bindBuffer(gl.COPY_READ_BUFFER,old)
      return{name:gl.getActiveUniformBlockName(p,block),values:Array.from(values)}
     }),
     blend:{enabled:gl.isEnabled(gl.BLEND),srcRGB:gl.getParameter(gl.BLEND_SRC_RGB),dstRGB:gl.getParameter(gl.BLEND_DST_RGB),
      srcAlpha:gl.getParameter(gl.BLEND_SRC_ALPHA),dstAlpha:gl.getParameter(gl.BLEND_DST_ALPHA),equation:gl.getParameter(gl.BLEND_EQUATION_RGB)},
     shaders:gl.getAttachedShaders(p).map(s=>({type:gl.getShaderParameter(s,gl.SHADER_TYPE),source:gl.getShaderSource(s)}))})
   }
   return fn.apply(this,a)
  }
 }
 const observe=new EventTarget();window.__THREE_DEVTOOLS__=observe
 observe.addEventListener('observe',e=>{
  const o=e.detail
  if(o.isWebGPURenderer)state.renderers.push(o)
  if(o.isScene){state.scenes.push(o);const add=o.add
   o.add=function(...objects){for(const star of objects)if(star.name==='substance:sky'){
    state.stars.push(star)
    const before=star.onBeforeRender,after=star.onAfterRender
    star.onBeforeRender=function(...a){state.focus=true;return before.apply(this,a)}
    star.onAfterRender=function(...a){state.focus=false;return after.apply(this,a)}
   }return add.apply(this,objects)}
  }
 })
}
export async function diagnostics(page){return page.evaluate(async()=>{
 const s=window.__starProbe,r=s.renderers[0],star=s.stars[0],gl=r.backend.gl
 const hash=async array=>{
  if(!array)return null
  const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength)
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(n=>n.toString(16).padStart(2,'0')).join('')
 }
 const sizes=star.material.sizeNode.value.array
 const m=star.material
 return {backend:r.backend.isWebGPUBackend?'WebGPU':'WebGL2',renderer:{dpr:r.getPixelRatio(),toneMapping:r.toneMapping,
  outputColorSpace:r.outputColorSpace,alpha:r.alpha,samples:r.samples,outputBufferType:r.outputBufferType},
  star:{type:star.type,count:star.count,name:star.name,material:m.type,sizeAttenuation:m.sizeAttenuation,
   sizeMin:Math.min(...sizes),sizeMax:Math.max(...sizes),sizesSha256:await hash(sizes),
   positionsSha256:await hash(m.positionNode.value.array),blending:m.blending,transparent:m.transparent,
   premultipliedAlpha:m.premultipliedAlpha,toneMapped:m.toneMapped,depthWrite:m.depthWrite},
  gl:gl?{range:Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)),context:gl.getContextAttributes()}:null,
  draws:s.draws}
})}
