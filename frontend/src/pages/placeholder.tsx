import {Construction,ArrowLeft} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
export function Placeholder({title,description}:{title:string;description:string}){return <div className="max-w-5xl mx-auto"><h1 className="text-3xl font-bold tracking-tight">{title}</h1><p className="text-muted-foreground mt-2 text-sm">{description}</p><Card className="mt-6 p-10 text-center flex flex-col items-center gap-3"><Construction className="text-primary" size={32}/><h2 className="font-semibold">Coming in a later phase</h2><p className="text-sm text-muted-foreground max-w-sm">This route is part of the Phase 2 workspace. Its functionality is not implemented yet.</p><Button asChild variant="outline" className="mt-2"><Link to="/dashboard"><ArrowLeft size={16}/> Back to overview</Link></Button></Card></div>}
