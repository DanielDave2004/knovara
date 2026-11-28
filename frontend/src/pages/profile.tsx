import {useEffect,useState,type FormEvent} from 'react';
import {useAuth} from '@/contexts/auth';
import {client} from '@/lib/supabase';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
export function Profile(){const {session}=useAuth();const id=session?.user.id;const [name,setName]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(true);
 useEffect(()=>{let active=true;if(!id)return;setBusy(true);client().from('profiles').select('full_name').eq('id',id).single().then(({data,error})=>{if(!active)return;if(error)setStatus(error.message);else setName(data.full_name??'');setBusy(false);});return()=>{active=false;};},[id]);
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!id)return;setBusy(true);setStatus('');try{const {error}=await client().from('profiles').update({full_name:name.trim()}).eq('id',id);if(error)throw error;setStatus('Profile saved.');}catch(err){setStatus(err instanceof Error?err.message:'Unable to save profile.');}finally{setBusy(false);}}
 return <div className="max-w-xl space-y-5"><h1 className="text-3xl font-bold">Your profile</h1><Card className="p-6"><form onSubmit={save} className="grid gap-4"><label className="grid gap-2 text-sm">Full name<input className="field" value={name} onChange={e=>setName(e.target.value)} maxLength={100} required/></label><label className="grid gap-2 text-sm">Email<input className="field" value={session?.user.email??''} readOnly/></label><Button disabled={busy} type="submit">Save profile</Button></form>{status&&<p role="status" className="mt-4 text-sm">{status}</p>}</Card></div>;
}
