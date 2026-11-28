from pathlib import Path
from uuid import uuid4
from fastapi import HTTPException
from .extract import MAX_BYTES, extract, ExtractionError

BUCKET = 'knovara-documents'
MIME = {'pdf':'application/pdf','docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation'}

def prepare_document(user_id, filename, data):
    filename = Path((filename or '').replace('\\','/')).name[:255]
    ext = Path(filename).suffix.lower().lstrip('.')
    if ext not in MIME or not data or len(data)>MAX_BYTES:
        raise ExtractionError('Choose a PDF, DOCX or PPTX file up to 10 MB.')
    extract(data, '.'+ext)
    ident = str(uuid4())
    return {'id':ident,'user_id':user_id,'filename':filename,'extension':ext,'size_bytes':len(data),'object_path':f'{user_id}/{ident}.{ext}','status':'pending'}

async def remove_object(client, storage, headers, path):
    r = await client.request('DELETE',f'{storage}/object/{BUCKET}',headers=headers,json={'prefixes':[path]})
    if not r.is_success: raise HTTPException(503,'Unable to remove the stored file. Retry deletion.')

async def save_document(client, rest, storage, headers, row, data):
    filters={'id':f"eq.{row['id']}",'user_id':f"eq.{row['user_id']}"}
    reserved=await client.post(rest+'/documents',headers=headers,json=row)
    if not reserved.is_success:
        if reserved.status_code==400 and 'P0001' in reserved.text: raise HTTPException(409,'Library limit reached. Delete a document and try again.')
        raise HTTPException(503,'Document library unavailable. Apply migration 005.')
    uploaded=await client.post(f"{storage}/object/{BUCKET}/{row['object_path']}",headers={**headers,'Content-Type':MIME[row['extension']],'x-upsert':'false'},content=data)
    if not uploaded.is_success:
        # Leave reservation visible for explicit cleanup, including ambiguous network failures.
        raise HTTPException(503,'Storage upload failed. Remove the incomplete item in Documents and retry.')
    ready=await client.patch(rest+'/documents',headers={**headers,'Prefer':'return=representation'},params=filters,json={'status':'ready'})
    if not ready.is_success or not ready.json(): raise HTTPException(503,'Upload could not be finalized. Remove the incomplete item and retry.')
    return ready.json()[0]
