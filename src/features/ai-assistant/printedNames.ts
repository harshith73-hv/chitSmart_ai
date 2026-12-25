import {reviewedPrintedRows} from './memberList';
import { createWorker, OEM, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';

// Unverified text only. Never infer a missing phone or submit an OCR result.
export async function printedNames(file:File,language:string,rotation=0){
  if(![0,90,180,270].includes(rotation))throw Error('Choose a quarter turn.');
  if(!['image/png','image/jpeg'].includes(file.type)||file.size>4_000_000)throw Error('Use a PNG or JPEG under 4 MB.');
  const bitmap=await createImageBitmap(file);
  const pixels=bitmap.width*bitmap.height;
  let source: File | HTMLCanvasElement=file;
  try{
    if(pixels>8000000)throw Error('Use a smaller list image.');
    if(file.type==='image/jpeg'||rotation){
      // Estimate paper brightness around each glyph to compensate for shadows.
      const canvas=document.createElement('canvas');
      canvas.width=rotation%180?bitmap.height:bitmap.width;
      canvas.height=rotation%180?bitmap.width:bitmap.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(!ctx)throw Error('Cannot read the photo.');
      ctx.translate(canvas.width/2,canvas.height/2);
      ctx.rotate(rotation*Math.PI/180);
      ctx.drawImage(bitmap,-bitmap.width/2,-bitmap.height/2);
      const ink=ctx.getImageData(0,0,canvas.width,canvas.height);
      ctx.filter='blur('+Math.max(8,Math.round(canvas.width/60))+'px)';
      ctx.drawImage(bitmap,-bitmap.width/2,-bitmap.height/2);
      const paper=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      for(let i=0;i<ink.data.length;i+=4){
        for(let j=i;j<i+3;j++){
          const level=255*ink.data[j]/Math.max(32,paper[j]);
          ink.data[j]=rotation?128+(level-128)*1.6:level;
        }
      }
      ctx.putImageData(ink,0,0);
      source=canvas;
    }
  }finally{bitmap.close();}
  const code=language==='te'?'tel':language==='mixed'?'eng+tel':'eng';
  const worker=await createWorker(code,OEM.LSTM_ONLY,
    {workerPath,corePath,langPath:location.origin+'/ocr',cacheMethod:'none'});
  try{
    await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK});
    const names=(await worker.recognize(source)).data.text.trim().split(/\r?\n/).map(n=>n.trim());
    return reviewedPrintedRows(names);
  }finally{await worker.terminate();}
}
