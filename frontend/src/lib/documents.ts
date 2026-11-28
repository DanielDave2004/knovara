import {client} from '@/lib/supabase';
export type LibraryDocument={id:string;filename:string;extension:'pdf'|'docx'|'pptx';size_bytes:number;object_path:string;status:'pending'|'ready'|'deleting';created_at:string};
const api=(import.meta.env.VITE_API_URL||'http://localhost:8000').replace(/\/$/,'');
export async function libraryRequest(path:string,token:string,body?:FormData){
 const r=await fetch(`${api}/api/library/${path}`,{method:'POST',headers:{Authorization:`Bearer ${token}`},body,signal:AbortSignal.timeout(120000)});
 const data=await r.json();if(!r.ok)throw new Error(typeof data.detail==='string'?data.detail:'Document operation failed.');return data;
}
export async function downloadDocument(doc:LibraryDocument){const {data,error}=await client().storage.from('knovara-documents').download(doc.object_path);if(error)throw error;if(!data)throw new Error('Document is unavailable.');return data;}
export async function getDocument(id:string){const {data,error}=await client().from('documents').select('*').eq('id',id).single();if(error)throw error;return data as LibraryDocument;}
